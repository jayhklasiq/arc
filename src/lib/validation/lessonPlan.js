// Shared lesson-note rules. Pure JavaScript so the form and the API agree.

import { cleanList } from "./syllabus";

export const LESSON_PLAN_STATUSES = ["draft", "pending", "approved", "rejected"];

export const LESSON_DURATIONS = ["30 minutes", "45 minutes", "60 minutes", "90 minutes", "120 minutes"];

export const MIN_WEEK = 1;
export const MAX_WEEK = 20;

const cleanText = (value) => {
	if (typeof value === "number") return String(value);
	return typeof value === "string" ? value.trim().replace(/\s+/g, " ") : "";
};

const cleanWeek = (value) => {
	const week = Number(cleanText(value));

	return Number.isInteger(week) && week >= MIN_WEEK && week <= MAX_WEEK ? week : null;
};

/** Normalises and validates a lesson-note payload. */
export function validateLessonPlanPayload(input = {}) {
	const values = {
		title: cleanText(input.title),
		subject: cleanText(input.subject),
		class: cleanText(input.class),
		week: cleanWeek(input.week),
		topic: cleanText(input.topic),
		duration: cleanText(input.duration),
		objectives: cleanList(input.objectives),
		materials: cleanList(input.materials),
		syllabusId: cleanText(input.syllabusId),
		status: cleanText(input.status).toLowerCase(),
		rejectionReason: cleanText(input.rejectionReason),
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

	if (!values.week) {
		errors.week = `Choose a week from ${MIN_WEEK} to ${MAX_WEEK}`;
	}

	if (values.topic.length > 200) {
		errors.topic = "The topic must be 200 characters or fewer";
	}

	if (!values.duration) {
		errors.duration = "Duration is required";
	} else if (values.duration.length > 40) {
		errors.duration = "Duration must be 40 characters or fewer";
	}

	if (values.objectives.some((objective) => objective.length > 200)) {
		errors.objectives = "Keep each objective to 200 characters or fewer";
	}

	if (values.materials.some((material) => material.length > 200)) {
		errors.materials = "Keep each material to 200 characters or fewer";
	}

	if (values.status && !LESSON_PLAN_STATUSES.includes(values.status)) {
		errors.status = "Choose draft, pending, approved or rejected";
	}

	if (values.rejectionReason.length > 300) {
		errors.rejectionReason = "The reason must be 300 characters or fewer";
	}

	return { errors, values };
}
