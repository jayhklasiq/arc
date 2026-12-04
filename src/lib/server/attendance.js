import { randomUUID } from "node:crypto";
import { validateAttendancePayload } from "@/lib/validation/attendance";
import { listStudents } from "./students";
import { ensureIndexes, getDb } from "./store";

// Attendance is one row per school, date, person type and person, so marking a
// date again replaces that day's statuses instead of adding a second record.
const collection = (db) => db.collection("attendance");

const DUPLICATE_KEY = 11000;

/** Administrators mark staff; teachers mark the students they may see. */
const markingTypeFor = (viewer) => (viewer?.role === "admin" ? "teacher" : "student");

/** The bucket name the pages use for a person type: teachers or students. */
const bucketFor = (personType) => (personType === "teacher" ? "teachers" : "students");

/**
 * The people a viewer may mark, as a Set of ids. An administrator marks the
 * school's teachers; a teacher marks the students already filtered for them.
 */
async function markableIds(institutionId, viewer, personType) {
	const db = await getDb();

	if (personType === "teacher") {
		const teachers = await db
			.collection("users")
			.find({ institutionId, role: "teacher" }, { projection: { _id: 0, id: 1 } })
			.toArray();

		return new Set(teachers.map((teacher) => teacher.id));
	}

	const students = await listStudents(institutionId, viewer);

	return new Set(students.map((student) => student.id));
}

/** The statuses already recorded for one date, as person id → status. */
export async function getAttendanceForDate(institutionId, viewer, rawDate) {
	const { errors, values } = validateAttendancePayload({ date: rawDate, records: {} });

	if (errors.date) {
		return { ok: false, status: 422, message: errors.date };
	}

	const db = await getDb();
	const personType = markingTypeFor(viewer);
	const docs = await collection(db)
		.find(
			{ institutionId, personType, date: values.date },
			{ projection: { _id: 0, personId: 1, status: 1 } }
		)
		.toArray();

	// A teacher only sees the students they are allowed to mark.
	const allowed = personType === "student" ? await markableIds(institutionId, viewer, personType) : null;
	const records = {};

	for (const doc of docs) {
		if (!allowed || allowed.has(doc.personId)) records[doc.personId] = doc.status;
	}

	return { ok: true, date: values.date, personType, records };
}

/** Saves one date's marking, replacing any status already recorded for it. */
export async function saveAttendance(institutionId, viewer, input) {
	const { errors, values } = validateAttendancePayload(input);

	if (Object.keys(errors).length > 0) {
		return { ok: false, status: 422, message: Object.values(errors)[0], errors };
	}

	await ensureIndexes();

	const db = await getDb();
	const personType = markingTypeFor(viewer);
	const allowed = await markableIds(institutionId, viewer, personType);
	const personIds = Object.keys(values.records);
	const strangers = personIds.filter((personId) => !allowed.has(personId));

	// Refuse the whole save rather than silently dropping part of it.
	if (strangers.length > 0) {
		return {
			ok: false,
			status: 422,
			message: "Some of those people are not yours to mark. Reload the page and try again.",
		};
	}

	const now = new Date().toISOString();
	const operations = (upsert) =>
		personIds.map((personId) => ({
			updateOne: {
				filter: { institutionId, personType, date: values.date, personId },
				update: {
					$set: {
						status: values.records[personId],
						markedBy: viewer.id,
						markedByName: viewer.name || "",
						updatedAt: now,
					},
					$setOnInsert: { id: randomUUID(), createdAt: now },
				},
				upsert,
			},
		}));

	const attendance = collection(db);

	if (personIds.length > 0) {
		try {
			await attendance.bulkWrite(operations(true), { ordered: false });
		} catch (error) {
			// Two people marking one class at once can race to insert a row; the
			// rows exist now, so the second pass only updates them.
			if (error?.code !== DUPLICATE_KEY) throw error;

			await attendance.bulkWrite(operations(false), { ordered: false });
		}
	}

	return { ok: true, date: values.date, records: values.records };
}

/**
 * Every recorded date, shaped like the old browser store: `{ teachers, students }`
 * keyed by date and then person id. An administrator gets the whole school; a
 * teacher or student gets only their own record.
 */
export async function getAttendanceHistory(institutionId, viewer) {
	const history = { teachers: {}, students: {} };

	if (viewer.role === "student" && !viewer.studentId) {
		// A student account that is not linked to a student record has no history.
		return history;
	}

	const filter = { institutionId };

	if (viewer.role !== "admin") {
		filter.personType = viewer.role === "teacher" ? "teacher" : "student";
		filter.personId = viewer.role === "teacher" ? viewer.id : viewer.studentId;
	}

	const db = await getDb();
	const docs = await collection(db)
		.find(filter, { projection: { _id: 0, date: 1, personType: 1, personId: 1, status: 1 } })
		.sort({ date: 1 })
		.toArray();

	for (const doc of docs) {
		const bucket = bucketFor(doc.personType);
		const day = history[bucket][doc.date] || {};

		day[doc.personId] = doc.status;
		history[bucket][doc.date] = day;
	}

	return history;
}
