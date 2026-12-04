// Shared timetable rules. Pure JavaScript so the page and the API agree.

import { canonicalClass } from "@/lib/classes";
import { TIMETABLE_DAYS, TIMETABLE_SLOTS, slotForTimeText } from "@/lib/timetable";

const LESSON_SLOTS = new Set(
	TIMETABLE_SLOTS.filter((slot) => slot.kind === "lesson").map((slot) => slot.id)
);

const MAX_CLASS = 60;
const MAX_SUBJECT = 60;
const MAX_ROOM = 40;
const MAX_TEACHER = 120;
const MAX_ID = 64;

const cleanText = (value) => {
	if (typeof value === "number") return String(value);
	return typeof value === "string" ? value.trim().replace(/\s+/g, " ") : "";
};

/**
 * Normalises and validates a timetable slot payload.
 * Returns { errors, values }; errors is empty when the payload is valid.
 *
 * A payload without a subject empties the slot, so `values.cleared` says
 * whether saving it means "remove the lesson" rather than "save the lesson".
 */
export function validateTimetablePayload(input = {}) {
	const values = {
		class: canonicalClass(input.class),
		day: cleanText(input.day),
		slot: cleanText(input.slot),
		subject: cleanText(input.subject),
		teacherId: cleanText(input.teacherId),
		room: cleanText(input.room),
	};

	const errors = {};

	if (!values.class) {
		errors.class = "Choose the class this lesson is for";
	} else if (values.class.length > MAX_CLASS) {
		errors.class = `Class must be ${MAX_CLASS} characters or fewer`;
	}

	if (!TIMETABLE_DAYS.includes(values.day)) {
		errors.day = "Choose a school day";
	}

	if (!LESSON_SLOTS.has(values.slot)) {
		errors.slot = "Choose a lesson period";
	}

	if (values.subject.length > MAX_SUBJECT) {
		errors.subject = `Subject must be ${MAX_SUBJECT} characters or fewer`;
	}

	if (values.teacherId.length > MAX_ID) {
		errors.teacherId = "Choose a teacher from the list";
	}

	if (values.room.length > MAX_ROOM) {
		errors.room = `Room must be ${MAX_ROOM} characters or fewer`;
	}

	values.cleared = !values.subject;

	return { errors, values };
}

const dayOf = (value) => {
	const text = cleanText(value).toLowerCase();

	return TIMETABLE_DAYS.find((day) => day.toLowerCase() === text) || "";
};

/**
 * Reads one CSV/Excel row into a timetable import payload. Headers are the
 * column names ImportModal asks for; a stray space after a header is tolerated.
 */
export function timetableFromImportRow(row = {}) {
	const read = (column) => row[column] ?? row[`${column} `] ?? "";

	return {
		class: read("class"),
		day: read("day"),
		// A file may title the time column "period"; both mean the lesson time.
		time: read("time") || read("period"),
		subject: read("subject"),
		teacher: read("teacher"),
		room: read("room"),
	};
}

/**
 * Normalises and validates one row of a timetable import. The class, day,
 * lesson and subject are required; the teacher and room are optional, so a
 * whole school's file can be uploaded before every teacher is known and the
 * admin picks each lesson's teacher on the timetable afterwards.
 */
export function validateTimetableImportRow(input = {}) {
	const { slot, error } = slotForTimeText(input.time ?? input.period);
	const values = {
		class: canonicalClass(input.class),
		day: dayOf(input.day),
		slot: slot?.id || "",
		subject: cleanText(input.subject),
		teacher: cleanText(input.teacher),
		room: cleanText(input.room),
	};

	const errors = {};

	if (!values.class) {
		errors.class = "Class is required, e.g. Primary 3";
	} else if (values.class.length > MAX_CLASS) {
		errors.class = `Class must be ${MAX_CLASS} characters or fewer`;
	}

	if (!values.day) {
		errors.day = "Write a school day, Monday to Friday";
	}

	if (error) {
		errors.time = error;
	}

	if (!values.subject) {
		errors.subject = "Subject is required";
	} else if (values.subject.length > MAX_SUBJECT) {
		errors.subject = `Subject must be ${MAX_SUBJECT} characters or fewer`;
	}

	if (values.teacher.length > MAX_TEACHER) {
		errors.teacher = `Teacher must be ${MAX_TEACHER} characters or fewer`;
	}

	if (values.room.length > MAX_ROOM) {
		errors.room = `Room must be ${MAX_ROOM} characters or fewer`;
	}

	return { errors, values };
}
