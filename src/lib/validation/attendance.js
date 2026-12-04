// Shared attendance rules. Pure JavaScript so the page and the API agree on
// what a valid day of marking looks like.

import { toIsoDate } from "./dates";

export const ATTENDANCE_STATUSES = ["present", "absent", "late"];

// One request marks a whole class or the whole staff, never more.
const MAX_RECORDS_PER_REQUEST = 1000;

/**
 * Normalises and validates an attendance payload: a date and a map of person id
 * to status. Returns { errors, values }; errors is empty when the payload is valid.
 */
export function validateAttendancePayload(input = {}) {
	const date = toIsoDate(input?.date);
	const source = input?.records;
	const records = {};
	const errors = {};

	if (!date) {
		errors.date = "Choose a valid date";
	}

	if (!source || typeof source !== "object" || Array.isArray(source)) {
		errors.records = "Send the attendance you marked";
	} else {
		for (const [personId, status] of Object.entries(source)) {
			const id = String(personId || "").trim();

			if (!id) continue;

			if (!ATTENDANCE_STATUSES.includes(status)) {
				errors.records = "Each person must be present, absent or late";
				break;
			}

			records[id] = status;
		}

		const marked = Object.keys(records).length;

		if (!errors.records && marked === 0) {
			errors.records = "Mark at least one person";
		} else if (marked > MAX_RECORDS_PER_REQUEST) {
			errors.records = `Mark up to ${MAX_RECORDS_PER_REQUEST} people at a time`;
		}
	}

	return { errors, values: { date: date || "", records } };
}
