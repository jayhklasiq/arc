import { randomUUID } from "node:crypto";
import { canonicalClass } from "@/lib/classes";
import { toIsoDate } from "@/lib/validation/dates";
import {
	ageFromDateOfBirth,
	studentFullName,
	validateStudentPayload,
} from "@/lib/validation/student";
import { ensureIndexes, getDb } from "./store";

const guardianView = (guardian = {}) => ({
	firstName: guardian.firstName || "",
	middleName: guardian.middleName || "",
	lastName: guardian.lastName || "",
	phone: guardian.phone || "",
	email: guardian.email || "",
	address: guardian.address || "",
});

/** Legacy rows saved before date parsing was fixed are repaired on read. */
const storedDate = (value) => toIsoDate(value) || "";

/** The student shape the API returns. Age is derived, so it cannot go stale. */
export function studentView(student) {
	return {
		id: student.id,
		firstName: student.firstName || "",
		middleName: student.middleName || "",
		lastName: student.lastName || "",
		name: student.name || "",
		dateOfBirth: storedDate(student.dateOfBirth),
		age: ageFromDateOfBirth(student.dateOfBirth),
		class: student.class || "",
		subjects: student.subjects || [],
		dateJoined: storedDate(student.dateJoined),
		studentStatus: student.studentStatus || "active",
		exitDate: storedDate(student.exitDate),
		primaryGuardian: guardianView(student.primaryGuardian),
		secondaryGuardian: guardianView(student.secondaryGuardian),
		address: student.address || "",
		createdAt: student.createdAt || null,
	};
}

/** A subject name compared without case or repeated spaces. */
const subjectKey = (value) =>
	typeof value === "string" ? value.trim().toLowerCase().replace(/\s+/g, " ") : "";

/** The class a student is in, spelled the way the school spells it. */
const studentClassKey = (value) => canonicalClass(value).toLowerCase();

/**
 * Whether a viewer may see a student. An admin sees everyone. A teacher sees
 * the students enrolled in the subjects they teach, and a classroom teacher also
 * sees the students in the class they are in charge of.
 */
export function canSeeStudent(viewer, student) {
	if (!viewer || viewer.role !== "teacher") return true;

	const subjects = new Set((viewer.subjectsTaught || []).map(subjectKey));

	if (subjects.size > 0) {
		const enrolled = (student.subjects || []).some((subject) =>
			subjects.has(subjectKey(subject))
		);

		if (enrolled) return true;
	}

	// The class only counts for the teacher in charge of it.
	if (viewer.classroomTeacher ?? viewer.assignedClass) {
		return (
			Boolean(student.class) &&
			studentClassKey(student.class) === studentClassKey(viewer.assignedClass)
		);
	}

	return false;
}

/** Every student at a school a viewer may see, by surname. */
export async function listStudents(institutionId, viewer = null) {
	const db = await getDb();

	const students = await db
		.collection("students")
		.find({ institutionId }, { projection: { _id: 0 } })
		.sort({ lastName: 1, firstName: 1 })
		.toArray();

	return students.filter((student) => canSeeStudent(viewer, student)).map(studentView);
}

/** One student at a school that the viewer may see, or null. */
export async function getStudent(institutionId, id, viewer = null) {
	const db = await getDb();

	const student = await db
		.collection("students")
		.findOne({ id, institutionId }, { projection: { _id: 0 } });

	if (!student || !canSeeStudent(viewer, student)) return null;

	return studentView(student);
}

/** Adds a student to a school's records. */
export async function createStudent(institutionId, input) {
	await ensureIndexes();

	const { errors, values } = validateStudentPayload(input);

	if (Object.keys(errors).length > 0) {
		return { ok: false, status: 422, message: "Please fix the highlighted fields.", errors };
	}

	const db = await getDb();
	const student = {
		id: randomUUID(),
		institutionId,
		firstName: values.firstName,
		middleName: values.middleName,
		lastName: values.lastName,
		name: studentFullName(values),
		dateOfBirth: values.dateOfBirth,
		class: values.class,
		subjects: values.subjects,
		dateJoined: values.dateJoined,
		studentStatus: values.studentStatus,
		exitDate: values.exitDate,
		primaryGuardian: values.primaryGuardian,
		secondaryGuardian: values.secondaryGuardian,
		address: values.address,
		createdAt: new Date().toISOString(),
	};

	await db.collection("students").insertOne({ ...student });

	return { ok: true, student };
}

/** Updates a student's record. */
export async function updateStudent(institutionId, id, input) {
	await ensureIndexes();

	const { errors, values } = validateStudentPayload(input);

	if (Object.keys(errors).length > 0) {
		return { ok: false, status: 422, message: "Please fix the highlighted fields.", errors };
	}

	const db = await getDb();
	const students = db.collection("students");
	const existing = await students.findOne({ id, institutionId });

	if (!existing) {
		return { ok: false, status: 404, message: "That student is not at this school." };
	}

	await students.updateOne(
		{ id, institutionId },
		{
			$set: {
				firstName: values.firstName,
				middleName: values.middleName,
				lastName: values.lastName,
				name: studentFullName(values),
				dateOfBirth: values.dateOfBirth,
				class: values.class,
				subjects: values.subjects,
				dateJoined: values.dateJoined,
				studentStatus: values.studentStatus,
				exitDate: values.exitDate,
				primaryGuardian: values.primaryGuardian,
				secondaryGuardian: values.secondaryGuardian,
				address: values.address,
				updatedAt: new Date().toISOString(),
			},
		}
	);

	return { ok: true, student: await getStudent(institutionId, id) };
}

/** Removes a student from a school's records. */
export async function deleteStudent(institutionId, id) {
	const db = await getDb();
	const result = await db
		.collection("students")
		.deleteOne({ id, institutionId });

	if (result.deletedCount === 0) {
		return { ok: false, status: 404, message: "That student is not at this school." };
	}

	return { ok: true };
}
