import { randomUUID } from "node:crypto";
import { canonicalClass } from "@/lib/classes";
import { subjectKey } from "@/lib/timetable";
import { validateTimetableImportRow, validateTimetablePayload } from "@/lib/validation/timetable";
import { ensureIndexes, getDb } from "./store";

const DUPLICATE_KEY = 11000;

const collection = (db) => db.collection("timetables");

const classKey = (value) => canonicalClass(value).toLowerCase();

/** The timetable entry shape the API returns. */
export function timetableEntryView(doc) {
	return {
		id: doc.id,
		class: doc.class || "",
		day: doc.day || "",
		slot: doc.slot || "",
		subject: doc.subject || "",
		teacherId: doc.teacherId || "",
		teacherName: doc.teacherName || "",
		room: doc.room || "",
		updatedAt: doc.updatedAt || null,
	};
}

/**
 * Whether a viewer may see a timetable slot. An admin sees the whole school.
 * A teacher sees the slots for the subjects they teach, and a classroom
 * teacher also sees every slot of the class they are in charge of.
 */
export function canSeeTimetableSlot(viewer, entry) {
	if (!viewer || viewer.role === "admin") return true;
	if (viewer.role !== "teacher") return false;

	const subjects = new Set((viewer.subjectsTaught || []).map(subjectKey));

	if (subjects.size > 0 && subjects.has(subjectKey(entry.subject))) return true;

	// The class only counts for the teacher in charge of it.
	if (viewer.classroomTeacher && (viewer.assignedClass || "").trim()) {
		return Boolean(entry.class) && classKey(entry.class) === classKey(viewer.assignedClass);
	}

	return false;
}

/** Every timetable entry at a school that the viewer may see. */
export async function listTimetable(institutionId, viewer = null) {
	await ensureIndexes();

	const db = await getDb();
	const entries = await collection(db)
		.find({ institutionId }, { projection: { _id: 0 } })
		.sort({ class: 1, day: 1, slot: 1 })
		.toArray();

	return entries.filter((entry) => canSeeTimetableSlot(viewer, entry)).map(timetableEntryView);
}

/**
 * Puts a lesson in one class's slot, or empties the slot when no subject is
 * sent. Only an administrator may write timetable entries.
 */
export async function saveTimetableSlot(institutionId, viewer, input) {
	if (viewer?.role !== "admin") {
		return { ok: false, status: 403, message: "Only a school administrator can edit timetables." };
	}

	const { errors, values } = validateTimetablePayload(input);

	if (Object.keys(errors).length > 0) {
		return { ok: false, status: 422, message: "Please fix the highlighted fields.", errors };
	}

	await ensureIndexes();

	const db = await getDb();
	const entries = collection(db);
	const key = { institutionId, class: values.class, day: values.day, slot: values.slot };

	if (values.cleared) {
		const result = await entries.deleteOne(key);

		return result.deletedCount > 0
			? { ok: true, entry: null }
			: { ok: false, status: 404, message: "That slot is already empty." };
	}

	let teacher = null;

	if (values.teacherId) {
		teacher = await db
			.collection("users")
			.findOne(
				{ id: values.teacherId, institutionId, role: "teacher" },
				{ projection: { _id: 0, id: 1, name: 1 } }
			);

		if (!teacher) {
			return {
				ok: false,
				status: 422,
				message: "That teacher is not on this school's staff.",
				errors: { teacherId: "Choose a teacher from the list" },
			};
		}
	}

	const now = new Date().toISOString();

	return { ok: true, entry: await writeSlot(db, institutionId, viewer, values, teacher, now) };
}

/** Saves one validated lesson, replacing the same class's slot if it has one. */
async function writeSlot(db, institutionId, viewer, values, teacher, now) {
	const entries = collection(db);
	const key = { institutionId, class: values.class, day: values.day, slot: values.slot };
	const changes = {
		subject: values.subject,
		teacherId: teacher?.id || "",
		teacherName: teacher?.name || "",
		room: values.room,
		updatedAt: now,
	};
	const existing = await entries.findOne(key, { projection: { _id: 0, id: 1 } });

	if (existing) {
		await entries.updateOne(key, { $set: changes });
	} else {
		try {
			await entries.insertOne({
				id: randomUUID(),
				...key,
				...changes,
				createdBy: viewer?.name || "",
				createdAt: now,
			});
		} catch (error) {
			// Two administrators saving one slot at once race to insert it.
			if (error?.code !== DUPLICATE_KEY) throw error;
			await entries.updateOne(key, { $set: changes });
		}
	}

	const saved = await entries.findOne(key, { projection: { _id: 0 } });

	return saved ? timetableEntryView(saved) : null;
}

const MAX_IMPORT_ROWS = 3000;

/** A teacher's name compared without case or repeated spaces. */
const nameKey = (value) =>
	(typeof value === "string" ? value : "").trim().replace(/\s+/g, " ").toLowerCase();

/** A teacher's subjects as plain keys. */
const teacherSubjects = (teacher) => new Set((teacher.subjectsTaught || []).map(subjectKey));

/**
 * The teacher a file's teacher cell names: the work or personal email, or the
 * full name. Returns { teacher } or { error }.
 */
function teacherFromCell(teachers, text) {
	const key = text.trim().toLowerCase();
	const byEmail = teachers.find(
		(teacher) =>
			(teacher.email || "").toLowerCase() === key ||
			(teacher.personalEmail || "").toLowerCase() === key
	);

	if (byEmail) return { teacher: byEmail };

	const byName = teachers.filter((teacher) => nameKey(teacher.name) === nameKey(text));

	if (byName.length === 1) return { teacher: byName[0] };

	if (byName.length > 1) {
		return {
			error: `More than one teacher is called ${text}. Write the work email instead.`,
		};
	}

	return {
		error: `No teacher called ${text} is on this school's staff. Leave the teacher out to set it on the timetable.`,
	};
}

/**
 * Imports a whole school's timetable at once. Every row names a class, a school
 * day, a lesson period and a subject; the teacher and room are optional, so a
 * school can upload its current timetable before every teacher is known.
 */
export async function importTimetable(institutionId, viewer, rows) {
	if (viewer?.role !== "admin") {
		return { ok: false, status: 403, message: "Only a school administrator can import a timetable." };
	}

	if (!Array.isArray(rows) || rows.length === 0) {
		return { ok: false, status: 422, message: "Send at least one timetable row." };
	}

	if (rows.length > MAX_IMPORT_ROWS) {
		return { ok: false, status: 422, message: `Import up to ${MAX_IMPORT_ROWS} rows at a time.` };
	}

	await ensureIndexes();

	const db = await getDb();
	const teachers = await db
		.collection("users")
		.find({ institutionId, role: "teacher" }, { projection: { _id: 0 } })
		.toArray();

	const saved = [];
	const skipped = [];
	const seen = new Map();
	const now = new Date().toISOString();

	for (const [index, row] of rows.entries()) {
		const { errors, values } = validateTimetableImportRow(row);
		const columns = [values.class || row?.class, values.day || row?.day, row?.time || row?.period]
			.filter(Boolean)
			.join(" · ");
		const label = columns || `Row ${index + 2}`;

		if (Object.keys(errors).length > 0) {
			skipped.push({ index, name: label, message: Object.values(errors)[0], errors });
			continue;
		}

		const key = `${classKey(values.class)}|${values.day}|${values.slot}`;

		if (seen.has(key)) {
			skipped.push({ index, name: label, message: `Row ${seen.get(key)} already sets this lesson.` });
			continue;
		}

		let teacher = null;

		if (values.teacher) {
			const found = teacherFromCell(teachers, values.teacher);

			if (found.error) {
				skipped.push({ index, name: label, message: found.error, errors: { teacher: found.error } });
				continue;
			}

			teacher = found.teacher;

			if (!teacherSubjects(teacher).has(subjectKey(values.subject))) {
				const message = `${teacher.name} does not teach ${values.subject}. Leave the teacher out to set it on the timetable.`;

				skipped.push({ index, name: label, message, errors: { teacher: message } });
				continue;
			}
		}

		seen.set(key, index + 2);
		saved.push(await writeSlot(db, institutionId, viewer, values, teacher, now));
	}

	return { ok: true, entries: saved, skipped };
}
