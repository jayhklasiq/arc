// Shared syllabus rules. Pure JavaScript so the form and the API agree.

import { BASE_CLASSES } from "@/lib/classes";

export const SYLLABUS_TERMS = ["Term 1", "Term 2", "Term 3"];

/** Classes a syllabus can be tied to. The form merges in the classes staff are in charge of. */
export const SYLLABUS_CLASSES = BASE_CLASSES;

export const MIN_WEEKS = 1;
export const MAX_WEEKS = 20;
export const DEFAULT_WEEKS = 12;

const MAX_LIST_ITEMS = 30;

const cleanText = (value) => {
	if (typeof value === "number") return String(value);
	return typeof value === "string" ? value.trim().replace(/\s+/g, " ") : "";
};

/** A textarea of one item per line becomes a list without blanks or repeats. */
export const cleanList = (value) => {
	const list = Array.isArray(value) ? value : String(value ?? "").split("\n");
	const seen = new Set();
	const items = [];

	for (const entry of list) {
		const item = cleanText(entry);

		if (!item || seen.has(item.toLowerCase())) continue;

		seen.add(item.toLowerCase());
		items.push(item);
	}

	return items.slice(0, MAX_LIST_ITEMS);
};

/** A whole number of weeks, or null when the value is not one we accept. */
export const cleanWeeks = (value) => {
	const weeks = Number(cleanText(value));

	return Number.isInteger(weeks) && weeks >= MIN_WEEKS && weeks <= MAX_WEEKS ? weeks : null;
};

/** One topic per week, padded or trimmed to the number of weeks chosen. */
const cleanWeekTopics = (value, weeks) => {
	const list = Array.isArray(value) ? value : [];

	return Array.from({ length: weeks }, (_, index) => cleanText(list[index]));
};

/**
 * Normalises and validates a syllabus payload.
 * Returns { errors, values }; errors is empty when the payload is valid.
 *
 * Older syllabi only stored a flat list of topics, so a payload without
 * `weeks` or `weekTopics` is read as one topic per week.
 */
export function validateSyllabusPayload(input = {}) {
	const legacyTopics = Array.isArray(input.weekTopics) ? [] : cleanList(input.topics);
	const weeks = cleanWeeks(input.weeks) ?? (cleanText(input.weeks) ? null : legacyTopics.length || DEFAULT_WEEKS);
	const plannedWeeks = weeks || Math.min(legacyTopics.length || DEFAULT_WEEKS, MAX_WEEKS);
	const weekTopics = Array.isArray(input.weekTopics)
		? cleanWeekTopics(input.weekTopics, plannedWeeks)
		: cleanWeekTopics(legacyTopics, plannedWeeks);

	const values = {
		title: cleanText(input.title),
		subject: cleanText(input.subject),
		class: cleanText(input.class),
		term: cleanText(input.term),
		weeks,
		weekTopics,
		description: cleanText(input.description),
		learningOutcomes: cleanList(input.learningOutcomes),
		resources: cleanList(input.resources),
	};

	const errors = {};

	if (!values.title) {
		errors.title = "Title is required";
	} else if (values.title.length > 120) {
		errors.title = "Title must be 120 characters or fewer";
	}

	if (!values.subject) {
		errors.subject = "Subject is required";
	} else if (values.subject.length > 60) {
		errors.subject = "Subject must be 60 characters or fewer";
	}

	if (!values.class) {
		errors.class = "Class is required";
	} else if (values.class.length > 60) {
		errors.class = "Class must be 60 characters or fewer";
	}

	if (!weeks) {
		errors.weeks = `Choose between ${MIN_WEEKS} and ${MAX_WEEKS} weeks`;
	}

	if (!values.term) {
		errors.term = "Term is required";
	} else if (values.term.length > 40) {
		errors.term = "Term must be 40 characters or fewer";
	}

	if (values.description.length > 600) {
		errors.description = "Description must be 600 characters or fewer";
	}

	if (values.weekTopics.some((topic) => topic.length > 200)) {
		errors.weekTopics = "Keep each week's topic to 200 characters or fewer";
	}

	if (values.learningOutcomes.some((outcome) => outcome.length > 200)) {
		errors.learningOutcomes = "Keep each outcome to 200 characters or fewer";
	}

	if (values.resources.some((resource) => resource.length > 200)) {
		errors.resources = "Keep each resource to 200 characters or fewer";
	}

	return { errors, values };
}
