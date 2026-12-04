import { randomUUID } from "node:crypto";
import { canonicalClass, classAliases } from "@/lib/classes";
import { validateLessonPlanPayload } from "@/lib/validation/lessonPlan";
import { ensureIndexes, getDb } from "./store";

const collection = (db) => db.collection("lessonPlans");

/** The lesson-note shape the API returns. */
export function lessonPlanView(doc) {
	return {
		id: doc.id,
		title: doc.title,
		subject: doc.subject,
		class: doc.class || "",
		week: doc.week ?? null,
		topic: doc.topic || "",
		duration: doc.duration,
		objectives: doc.objectives || [],
		materials: doc.materials || [],
		status: doc.status || "draft",
		syllabusId: doc.syllabusId || "",
		teacherId: doc.teacherId || "",
		teacher: doc.teacher || "",
		createdBy: doc.createdBy || "",
		createdByRole: doc.createdByRole || "",
		dateCreated: doc.dateCreated || "",
		lastModified: doc.lastModified || "",
		submittedDate: doc.submittedDate || "",
		approvedDate: doc.approvedDate || "",
		approvedBy: doc.approvedBy || "",
		rejectedDate: doc.rejectedDate || "",
		rejectionReason: doc.rejectionReason || "",
	};
}

/** Every lesson note for one school, newest first. */
export async function listLessonPlans(institutionId) {
	const db = await getDb();

	const plans = await collection(db)
		.find({ institutionId }, { projection: { _id: 0 } })
		.sort({ createdAt: -1 })
		.toArray();

	return plans.map(lessonPlanView);
}

export async function getLessonPlan(institutionId, id) {
	const db = await getDb();
	const plan = await collection(db).findOne({ id, institutionId }, { projection: { _id: 0 } });

	return plan ? lessonPlanView(plan) : null;
}

/**
 * The active teacher whose class is `className`, or null. Staff records may spell
 * the class "JHS 2" where the form says "Junior high school (JHS) 2".
 */
async function findClassTeacher(db, institutionId, className) {
	return db.collection("users").findOne(
		{
			institutionId,
			role: "teacher",
			employmentStatus: "active",
			assignedClass: { $in: classAliases(className) },
			classroomTeacher: { $ne: false },
		},
		{ projection: { _id: 0, id: 1, name: 1 } }
	);
}

/**
 * Checks the syllabus a lesson note points at, and fills in the topic for the
 * week when the author left it blank. Returns the syllabus, or null.
 */
async function checkSyllabus(db, institutionId, values, errors) {
	if (!values.syllabusId) {
		return null;
	}

	const syllabus = await db
		.collection("syllabi")
		.findOne({ id: values.syllabusId, institutionId }, { projection: { _id: 0 } });

	if (!syllabus) {
		errors.syllabusId = "That syllabus is not in this school.";
		return null;
	}

	if (syllabus.class && canonicalClass(syllabus.class) !== canonicalClass(values.class)) {
		errors.class = `The syllabus you chose is for ${syllabus.class}.`;
	}

	if (syllabus.subject && syllabus.subject !== values.subject) {
		errors.subject = `The syllabus you chose is for ${syllabus.subject}.`;
	}

	if (values.week && (values.week < 1 || values.week > syllabus.weeks)) {
		errors.week = `That syllabus covers ${syllabus.weeks} weeks.`;
	} else if (!values.topic) {
		values.topic = (syllabus.weekTopics || [])[values.week - 1] || "";
	}

	return syllabus;
}

/**
 * Adds a lesson note. A teacher's note starts as a draft of their own. An
 * administrator's note is approved at once and assigned to the teacher in
 * charge of the class it is written for.
 */
export async function createLessonPlan(institutionId, author, input) {
	await ensureIndexes();

	const { errors, values } = validateLessonPlanPayload(input);
	const db = await getDb();
	const isAdmin = author?.role === "admin";

	await checkSyllabus(db, institutionId, values, errors);

	const classTeacher = isAdmin ? await findClassTeacher(db, institutionId, values.class) : null;

	if (isAdmin && !classTeacher) {
		errors.class = `No active teacher is in charge of ${values.class} yet. Set that on the Teachers page first.`;
	}

	if (Object.keys(errors).length > 0) {
		return { ok: false, status: 422, message: "Please fix the highlighted fields.", errors };
	}

	const now = new Date().toISOString();
	const today = now.slice(0, 10);
	const plan = {
		id: randomUUID(),
		institutionId,
		title: values.title,
		subject: values.subject,
		class: values.class,
		week: values.week,
		topic: values.topic,
		duration: values.duration,
		objectives: values.objectives,
		materials: values.materials,
		syllabusId: values.syllabusId,
		status: isAdmin ? "approved" : "draft",
		teacherId: isAdmin ? classTeacher.id : author?.id || "",
		teacher: isAdmin ? classTeacher.name || "" : author?.name || "",
		createdBy: author?.name || "",
		createdByRole: isAdmin ? "admin" : "teacher",
		dateCreated: today,
		lastModified: today,
		submittedDate: "",
		approvedDate: isAdmin ? today : "",
		approvedBy: isAdmin ? author?.name || "" : "",
		rejectedDate: "",
		rejectionReason: "",
		createdAt: now,
	};

	await collection(db).insertOne({ ...plan });

	return { ok: true, lessonPlan: lessonPlanView(plan) };
}

/**
 * Saves a lesson note. A teacher can change their own draft or a note sent
 * back to them; only an administrator approves or rejects. Changing the class
 * of an approved or pending note hands it to that class's new teacher.
 */
export async function updateLessonPlan(institutionId, viewer, id, input) {
	await ensureIndexes();

	const db = await getDb();
	const existing = await collection(db).findOne({ id, institutionId });

	if (!existing) {
		return { ok: false, status: 404, message: "That lesson note is not in this school." };
	}

	const isAdmin = viewer?.role === "admin";
	const owns = existing.teacherId === viewer?.id;

	if (!isAdmin && !(owns && ["draft", "rejected"].includes(existing.status))) {
		return {
			ok: false,
			status: 403,
			message: "You can only change your own draft lesson note.",
		};
	}

	const { errors, values } = validateLessonPlanPayload(input);

	await checkSyllabus(db, institutionId, values, errors);

	if (Object.keys(errors).length > 0) {
		return { ok: false, status: 422, message: "Please fix the highlighted fields.", errors };
	}

	const now = new Date().toISOString();
	const today = now.slice(0, 10);
	const changes = {
		title: values.title,
		subject: values.subject,
		class: values.class,
		week: values.week,
		topic: values.topic,
		duration: values.duration,
		objectives: values.objectives,
		materials: values.materials,
		syllabusId: values.syllabusId,
		lastModified: today,
		updatedAt: now,
	};

	const requested = values.status || existing.status;

	if (requested !== existing.status) {
		if (requested === "pending") {
			if (!owns || !["draft", "rejected"].includes(existing.status)) {
				return {
					ok: false,
					status: 403,
					message: "Only the teacher in charge can submit this lesson note.",
				};
			}

			changes.status = "pending";
			changes.submittedDate = today;
			changes.rejectedDate = "";
			changes.rejectionReason = "";
		} else if (requested === "approved" || requested === "rejected") {
			if (!isAdmin) {
				return {
					ok: false,
					status: 403,
					message: "Only a school administrator can review lesson notes.",
				};
			}

			changes.status = requested;

			if (requested === "approved") {
				changes.approvedDate = today;
				changes.approvedBy = viewer?.name || "";
				changes.rejectedDate = "";
				changes.rejectionReason = "";
			} else {
				const reason = values.rejectionReason || "Sent back for changes.";

				changes.rejectedDate = today;
				changes.rejectionReason = reason;
			}
		} else {
			return {
				ok: false,
				status: 422,
				message: "That status does not exist.",
				errors: { status: "Choose draft, pending, approved or rejected" },
			};
		}
	}

	if (isAdmin && values.class !== existing.class) {
		const classTeacher = await findClassTeacher(db, institutionId, values.class);

		if (!classTeacher) {
			return {
				ok: false,
				status: 422,
				message: `No active teacher is in charge of ${values.class} yet.`,
				errors: { class: `No active teacher is in charge of ${values.class} yet.` },
			};
		}

		changes.teacherId = classTeacher.id;
		changes.teacher = classTeacher.name || "";
	}

	await collection(db).updateOne({ id, institutionId }, { $set: changes });

	return { ok: true, lessonPlan: await getLessonPlan(institutionId, id) };
}

/** Removes a lesson note: an administrator's, or a teacher's own draft. */
export async function deleteLessonPlan(institutionId, viewer, id) {
	await ensureIndexes();

	const db = await getDb();
	const existing = await collection(db).findOne({ id, institutionId });

	if (!existing) {
		return { ok: false, status: 404, message: "That lesson note is not in this school." };
	}

	const isAdmin = viewer?.role === "admin";

	if (!isAdmin && !(existing.teacherId === viewer?.id && existing.status === "draft")) {
		return {
			ok: false,
			status: 403,
			message: "You can only delete your own draft lesson note.",
		};
	}

	await collection(db).deleteOne({ id, institutionId });

	return { ok: true };
}
