// Shared teacher rules.
// Pure JavaScript so the add-teacher form, the CSV import and the API routes
// all agree on what a valid teacher record is, and on how a row is read.

import { toIsoDate } from "./dates";
import { isValidEmail } from "./onboarding";

export const EMPLOYMENT_STATUSES = ["active", "retired", "resigned"];

const MAX_SUBJECTS = 20;

const cleanText = (value) => {
	if (typeof value === "number") return String(value);
	return typeof value === "string" ? value.trim().replace(/\s+/g, " ") : "";
};

const cleanEmail = (value) => cleanText(value).toLowerCase();

const cleanPhone = (value) => {
	const compact = cleanText(value).replace(/[^\d+]/g, "");
	return compact.startsWith("+")
		? `+${compact.slice(1).replace(/\+/g, "")}`
		: compact.replace(/\+/g, "");
};

export const cleanSubjects = (value) => {
	const list = Array.isArray(value)
		? value
		: cleanText(value)
			? cleanText(value).split(",")
			: [];

	const seen = new Set();
	const subjects = [];

	for (const entry of list) {
		const subject = cleanText(entry);
		const key = subject.toLowerCase();

		if (!subject || seen.has(key)) continue;

		seen.add(key);
		subjects.push(subject);
	}

	return subjects.slice(0, MAX_SUBJECTS);
};

export const teacherFullName = (values) =>
	[values.firstName, values.middleName, values.lastName].filter(Boolean).join(" ");

/**
 * Normalises and validates a teacher payload.
 * Returns { errors, values }; errors is empty when the payload is valid.
 */
export function validateTeacherPayload(input = {}) {
	const values = {
		firstName: cleanText(input.firstName),
		middleName: cleanText(input.middleName),
		lastName: cleanText(input.lastName),
		age: null,
		phoneNumber: cleanPhone(input.phoneNumber),
		workEmail: cleanEmail(input.workEmail),
		personalEmail: cleanEmail(input.personalEmail),
		qualifications: cleanText(input.qualifications),
		hireDate: toIsoDate(input.hireDate),
		assignedClass: cleanText(input.assignedClass),
		subjectsTaught: cleanSubjects(input.subjectsTaught),
		employmentStatus: cleanText(input.employmentStatus).toLowerCase() || "active",
		endDate: toIsoDate(input.endDate),
	};

	const errors = {};

	if (!values.firstName) {
		errors.firstName = "First name is required";
	} else if (values.firstName.length > 60) {
		errors.firstName = "First name must be 60 characters or fewer";
	}

	if (!values.lastName) {
		errors.lastName = "Last name is required";
	} else if (values.lastName.length > 60) {
		errors.lastName = "Last name must be 60 characters or fewer";
	}

	const rawAge = cleanText(input.age);

	if (rawAge) {
		const age = Number(rawAge);

		if (!Number.isInteger(age) || age < 18 || age > 100) {
			errors.age = "Enter an age between 18 and 100";
		} else {
			values.age = age;
		}
	}

	if (values.phoneNumber) {
		const digits = values.phoneNumber.replace(/\D/g, "");

		if (digits.length < 7 || digits.length > 15) {
			errors.phoneNumber = "Enter a valid phone number (7 to 15 digits)";
		}
	}

	if (!values.workEmail) {
		errors.workEmail = "Work email is required";
	} else if (!isValidEmail(values.workEmail)) {
		errors.workEmail = "Enter a valid work email address";
	}

	if (values.personalEmail) {
		if (!isValidEmail(values.personalEmail)) {
			errors.personalEmail = "Enter a valid personal email address";
		} else if (values.personalEmail === values.workEmail) {
			errors.personalEmail = "Personal email must be different from the work email";
		}
	}

	if (values.qualifications.length > 120) {
		errors.qualifications = "Qualifications must be 120 characters or fewer";
	}

	if (values.assignedClass.length > 60) {
		errors.assignedClass = "Assigned class must be 60 characters or fewer";
	}

	if (values.hireDate === null) {
		errors.hireDate = "Enter the hire date as a date";
	}

	if (values.endDate === null) {
		errors.endDate = "Enter the end date as a date";
	}

	if (!EMPLOYMENT_STATUSES.includes(values.employmentStatus)) {
		errors.employmentStatus = "Choose active, retired or resigned";
	} else if (values.employmentStatus !== "active" && !values.endDate) {
		errors.endDate = `End date is required when the teacher is ${values.employmentStatus}`;
	} else if (values.hireDate && values.endDate && values.endDate < values.hireDate) {
		errors.endDate = "End date cannot be before the hire date";
	}

	return { errors, values };
}

/**
 * Reads one CSV/Excel row into a teacher payload.
 * Headers are the column names ImportModal asks for; a stray space after a
 * header (common in exported spreadsheets) is tolerated.
 */
export function teacherFromImportRow(row = {}) {
	const read = (column) => row[column] ?? row[`${column} `] ?? "";

	return {
		firstName: read("teacher_first_name"),
		middleName: read("teacher_middle_name"),
		lastName: read("teacher_last_name"),
		age: read("age"),
		phoneNumber: read("phone_number"),
		workEmail: read("work_email"),
		personalEmail: read("personal_email"),
		qualifications: read("qualifications"),
		hireDate: read("hire_date"),
		assignedClass: read("assigned_class"),
		subjectsTaught: read("subjects_taught"),
		employmentStatus: read("employment_status"),
		endDate: read("end_date"),
	};
}
