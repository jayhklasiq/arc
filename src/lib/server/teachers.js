import { randomUUID } from "node:crypto";
import { canonicalClass, classAliases } from "@/lib/classes";
import { toIsoDate } from "@/lib/validation/dates";
import { validateTeacherPayload } from "@/lib/validation/teacher";
import { requestSignIn } from "./auth";
import { isMailConfigured, sendSignInEmail } from "./mail";
import { ensureIndexes, getDb } from "./store";

const DUPLICATE_KEY = 11000;

/** A teacher in charge of a class is a classroom teacher, not just a subject teacher. */
const isClassroomTeacher = (user) => Boolean(user?.classroomTeacher ?? user?.assignedClass);

/** The teacher shape the API returns. Account storage fields stay in MongoDB. */
export function teacherView(user) {
	const classroomTeacher = isClassroomTeacher(user);

	return {
		id: user.id,
		firstName: user.firstName || "",
		middleName: user.middleName || "",
		lastName: user.lastName || "",
		name: user.name || "",
		age: user.age ?? null,
		phoneNumber: user.phoneNumber || "",
		workEmail: user.email || "",
		personalEmail: user.personalEmail || "",
		qualifications: user.qualifications || "",
		hireDate: toIsoDate(user.hireDate) || "",
		assignedClass: classroomTeacher ? user.assignedClass || "" : "",
		classroomTeacher,
		subjectsTaught: user.subjectsTaught || [],
		employmentStatus: user.employmentStatus || "active",
		endDate: toIsoDate(user.endDate) || "",
		createdAt: user.createdAt || null,
	};
}

/** Every teacher on a school's staff, newest term first by name. */
export async function listTeachers(institutionId) {
	const db = await getDb();

	const teachers = await db
		.collection("users")
		.find({ institutionId, role: "teacher" }, { projection: { _id: 0 } })
		.sort({ lastName: 1, firstName: 1 })
		.toArray();

	return teachers.map(teacherView);
}

/** One teacher on a school's staff, or null. */
export async function getTeacher(institutionId, id) {
	const db = await getDb();

	const teacher = await db
		.collection("users")
		.findOne({ id, institutionId, role: "teacher" }, { projection: { _id: 0 } });

	return teacher ? teacherView(teacher) : null;
}

/**
 * Creates a teacher account for a school. The work email is the account's
 * `email`, so the passwordless sign-in lookup finds it; the personal email is
 * stored alongside and can sign in as well.
 */
export async function createTeacher(institutionId, input) {
	await ensureIndexes();

	const { errors, values } = validateTeacherPayload(input);

	if (Object.keys(errors).length > 0) {
		return { ok: false, status: 422, message: "Please fix the highlighted fields.", errors };
	}

	const db = await getDb();
	const users = db.collection("users");
	const conflict = await findAddressConflict(users, values);

	if (conflict) {
		return { ok: false, status: 409, message: conflict };
	}

	const now = new Date().toISOString();
	const teacher = {
		id: randomUUID(),
		institutionId,
		role: "teacher",
		firstName: values.firstName,
		middleName: values.middleName,
		lastName: values.lastName,
		name: [values.firstName, values.middleName, values.lastName].filter(Boolean).join(" "),
		age: values.age,
		phoneNumber: values.phoneNumber || null,
		email: values.workEmail,
		personalEmail: values.personalEmail || null,
		qualifications: values.qualifications,
		hireDate: values.hireDate,
		classroomTeacher: Boolean(values.assignedClass),
		assignedClass: values.assignedClass,
		subjectsTaught: values.subjectsTaught,
		employmentStatus: values.employmentStatus,
		endDate: values.endDate,
		createdAt: now,
	};

	try {
		await users.insertOne({ ...teacher });
	} catch (error) {
		// The unique index on email catches a second account for the same address.
		if (error?.code === DUPLICATE_KEY) {
			return { ok: false, status: 409, message: `An account already uses ${values.workEmail}.` };
		}

		throw error;
	}

	return { ok: true, teacher };
}

/** Updates a teacher's profile. Their email can change, but not to another account's. */
export async function updateTeacher(institutionId, id, input) {
	await ensureIndexes();

	const { errors, values } = validateTeacherPayload(input);

	if (Object.keys(errors).length > 0) {
		return { ok: false, status: 422, message: "Please fix the highlighted fields.", errors };
	}

	const db = await getDb();
	const users = db.collection("users");
	const existing = await users.findOne({ id, institutionId, role: "teacher" });

	if (!existing) {
		return { ok: false, status: 404, message: "That teacher is not on this school's staff." };
	}

	const conflict = await findAddressConflict(users, values, id);

	if (conflict) {
		return { ok: false, status: 409, message: conflict };
	}

	await users.updateOne(
		{ id, institutionId },
		{
			$set: {
				firstName: values.firstName,
				middleName: values.middleName,
				lastName: values.lastName,
				name: [values.firstName, values.middleName, values.lastName].filter(Boolean).join(" "),
				age: values.age,
				phoneNumber: values.phoneNumber || null,
				email: values.workEmail,
				personalEmail: values.personalEmail || null,
				qualifications: values.qualifications,
				hireDate: values.hireDate,
				subjectsTaught: values.subjectsTaught,
				employmentStatus: values.employmentStatus,
				endDate: values.endDate,
				updatedAt: new Date().toISOString(),
			},
		}
	);

	if (values.employmentStatus !== "active") {
		// A teacher who is no longer active cannot be in charge of a class.
		await users.updateOne(
			{ id, institutionId },
			{ $set: { classroomTeacher: false, assignedClass: "" } }
		);
	}

	return { ok: true, teacher: await getTeacher(institutionId, id) };
}

/**
 * Makes an active teacher the classroom teacher of one class. Each class has one
 * classroom teacher, so a class that already has one is refused. They keep the
 * subjects they teach; this only adds the class they are in charge of.
 */
export async function appointClassroomTeacher(institutionId, id, className) {
	await ensureIndexes();

	const db = await getDb();
	const users = db.collection("users");
	const teacher = await users.findOne({ id, institutionId, role: "teacher" });

	if (!teacher) {
		return { ok: false, status: 404, message: "That teacher is not on this school's staff." };
	}

	if ((teacher.employmentStatus || "active") !== "active") {
		return { ok: false, status: 422, message: "Only an active teacher can be a classroom teacher." };
	}

	const assignedClass = canonicalClass(className);

	if (!assignedClass) {
		return { ok: false, status: 422, message: "Choose the class they will be in charge of." };
	}

	if (!(teacher.subjectsTaught || []).length) {
		return {
			ok: false,
			status: 422,
			message: "Add the subjects this teacher teaches before making them a classroom teacher.",
		};
	}

	const taken = await users.findOne(
		{
			institutionId,
			role: "teacher",
			employmentStatus: "active",
			id: { $ne: id },
			assignedClass: { $in: classAliases(assignedClass) },
			classroomTeacher: { $ne: false },
		},
		{ projection: { _id: 0, name: 1 } }
	);

	if (taken) {
		return {
			ok: false,
			status: 409,
			message: `${taken.name} is already the classroom teacher for ${assignedClass}.`,
		};
	}

	await users.updateOne(
		{ id, institutionId },
		{ $set: { classroomTeacher: true, assignedClass, updatedAt: new Date().toISOString() } }
	);

	return { ok: true, teacher: await getTeacher(institutionId, id) };
}

/** Takes the class away. They stay on staff as a subject teacher. */
export async function relieveClassroomTeacher(institutionId, id) {
	await ensureIndexes();

	const db = await getDb();
	const users = db.collection("users");
	const teacher = await users.findOne({ id, institutionId, role: "teacher" });

	if (!teacher) {
		return { ok: false, status: 404, message: "That teacher is not on this school's staff." };
	}

	if (!isClassroomTeacher(teacher)) {
		return { ok: false, status: 409, message: "That teacher is not a classroom teacher." };
	}

	await users.updateOne(
		{ id, institutionId },
		{ $set: { classroomTeacher: false, assignedClass: "", updatedAt: new Date().toISOString() } }
	);

	return { ok: true, teacher: await getTeacher(institutionId, id) };
}

/** Removes a teacher's account and ends any session or pending sign-in they have. */
export async function deleteTeacher(institutionId, id) {
	await ensureIndexes();

	const db = await getDb();
	const result = await db
		.collection("users")
		.deleteOne({ id, institutionId, role: "teacher" });

	if (result.deletedCount === 0) {
		return { ok: false, status: 404, message: "That teacher is not on this school's staff." };
	}

	await Promise.all([
		db.collection("sessions").deleteMany({ userId: id }),
		db.collection("signInTokens").deleteMany({ userId: id }),
	]);

	return { ok: true };
}

/**
 * Emails a new teacher a sign-in link and code. One challenge is created, then
 * the same link and code go to both addresses, so either grants access.
 * Never throws: the teacher exists either way, and the API reports delivery.
 */
export async function inviteTeacher(teacher, origin) {
	const recipients = [...new Set([teacher.email, teacher.personalEmail].filter(Boolean))].map(
		(email) => ({ email, delivered: false })
	);

	const access = {
		recipients,
		delivered: false,
		configured: isMailConfigured(),
	};

	if (recipients.length === 0) {
		return access;
	}

	try {
		const challenge = await requestSignIn(teacher.email);

		if (!challenge.prepared) {
			return access;
		}

		const link = `${origin}/api/auth/verify?token=${challenge.linkToken}`;

		for (const recipient of recipients) {
			const sent = await sendSignInEmail({
				to: recipient.email,
				name: teacher.name,
				link,
				code: challenge.code,
			});
			recipient.delivered = sent.delivered;
		}

		access.delivered = recipients.every((recipient) => recipient.delivered);
	} catch (error) {
		console.error(`Could not email ${teacher.email}:`, error);
	}

	return access;
}

/**
 * A sign-in address may belong to only one account, or signing in would pick an
 * arbitrary one. Checks the work and the personal address, ignoring `selfId`.
 */
async function findAddressConflict(users, values, selfId = null) {
	const addresses = [values.workEmail, values.personalEmail].filter(Boolean);
	const filter = { $or: [{ email: { $in: addresses } }, { personalEmail: { $in: addresses } }] };

	if (selfId) {
		filter.id = { $ne: selfId };
	}

	const taken = await users.findOne(filter, { projection: { _id: 0, email: 1, personalEmail: 1 } });

	if (!taken) {
		return null;
	}

	const clashing = addresses.find(
		(address) => taken.email === address || taken.personalEmail === address
	);

	return `An account already uses ${clashing}.`;
}
