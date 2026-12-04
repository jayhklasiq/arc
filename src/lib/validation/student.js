// Shared student rules. Pure JavaScript so the edit form, the CSV import and
// the API routes agree on what a valid student record is and how a row is read.

import { toIsoDate } from "./dates";
import { isValidEmail } from "./onboarding";
import { cleanSubjects } from "./teacher";

export const STUDENT_STATUSES = ["active", "graduated", "transferred", "withdrawn"];

const MAX_NAME = 60;
const MAX_CLASS = 60;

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

const cleanGuardian = (input = {}) => ({
	firstName: cleanText(input.firstName),
	middleName: cleanText(input.middleName),
	lastName: cleanText(input.lastName),
	phone: cleanPhone(input.phone),
	email: cleanEmail(input.email),
	address: cleanText(input.address),
});

const today = () => new Date().toISOString().slice(0, 10);

/** Ages count birthdays that have already happened this year. */
export const ageFromDateOfBirth = (dateOfBirth) => {
	const born = toIsoDate(dateOfBirth);

	if (!born) return null;

	const [year, month, day] = born.split("-").map(Number);
	const now = new Date();
	let age = now.getFullYear() - year;
	const monthDiff = now.getMonth() + 1 - month;

	if (monthDiff < 0 || (monthDiff === 0 && now.getDate() < day)) age -= 1;

	return age;
};

export const studentFullName = (values) =>
	[values.firstName, values.middleName, values.lastName].filter(Boolean).join(" ");

/**
 * Normalises and validates a student payload.
 * Returns { errors, values }; errors is empty when the payload is valid.
 */
export function validateStudentPayload(input = {}) {
	const values = {
		firstName: cleanText(input.firstName),
		middleName: cleanText(input.middleName),
		lastName: cleanText(input.lastName),
		dateOfBirth: toIsoDate(input.dateOfBirth),
		class: cleanText(input.class),
		subjects: cleanSubjects(input.subjects),
		dateJoined: toIsoDate(input.dateJoined),
		studentStatus: cleanText(input.studentStatus).toLowerCase() || "active",
		exitDate: toIsoDate(input.exitDate),
		primaryGuardian: cleanGuardian(input.primaryGuardian),
		secondaryGuardian: cleanGuardian(input.secondaryGuardian),
		address: cleanText(input.address),
	};

	const errors = {};

	if (!values.firstName) {
		errors.firstName = "First name is required";
	} else if (values.firstName.length > MAX_NAME) {
		errors.firstName = `First name must be ${MAX_NAME} characters or fewer`;
	}

	if (!values.lastName) {
		errors.lastName = "Last name is required";
	} else if (values.lastName.length > MAX_NAME) {
		errors.lastName = `Last name must be ${MAX_NAME} characters or fewer`;
	}

	if (values.dateOfBirth === null) {
		errors.dateOfBirth = "Enter the date of birth as a date";
	} else if (!values.dateOfBirth) {
		errors.dateOfBirth = "Date of birth is required";
	} else if (values.dateOfBirth > today()) {
		errors.dateOfBirth = "Date of birth cannot be in the future";
	}

	if (values.dateJoined === null) {
		errors.dateJoined = "Enter the date joined as a date";
	} else if (!values.dateJoined) {
		errors.dateJoined = "Date joined is required";
	} else if (values.dateOfBirth && values.dateJoined < values.dateOfBirth) {
		errors.dateJoined = "Date joined cannot be before the date of birth";
	}

	if (!STUDENT_STATUSES.includes(values.studentStatus)) {
		errors.studentStatus = "Choose active, graduated, transferred or withdrawn";
	} else if (values.studentStatus === "active") {
		values.exitDate = "";

		if (!values.class) errors.class = "Class is required for active students";
	} else if (values.exitDate === null) {
		errors.exitDate = "Enter the exit date as a date";
	} else if (!values.exitDate) {
		errors.exitDate = `Exit date is required when the student is ${values.studentStatus}`;
	} else if (values.dateJoined && values.exitDate < values.dateJoined) {
		errors.exitDate = "Exit date cannot be before the date the student joined";
	}

	if (values.class.length > MAX_CLASS) {
		errors.class = `Class must be ${MAX_CLASS} characters or fewer`;
	}

	for (const key of ["primaryGuardian", "secondaryGuardian"]) {
		const guardian = values[key];

		if (guardian.email && !isValidEmail(guardian.email)) {
			errors[`${key}.email`] = "Enter a valid email address";
		}
	}

	values.address = values.address || values.primaryGuardian.address;

	return { errors, values };
}

/**
 * Reads one CSV/Excel row into a student payload.
 * Headers are the column names ImportModal asks for; a stray space after a
 * header (common in exported spreadsheets) is tolerated.
 */
export function studentFromImportRow(row = {}) {
	const read = (column) => row[column] ?? row[`${column} `] ?? "";

	return {
		firstName: read("student_first_name"),
		middleName: read("student_middle_name"),
		lastName: read("student_last_name"),
		dateOfBirth: read("date_of_birth"),
		class: read("class"),
		subjects: read("subjects"),
		dateJoined: read("date_joined"),
		studentStatus: read("student_status"),
		exitDate: read("exit_date"),
		primaryGuardian: {
			firstName: read("primary_guardian_first_name"),
			middleName: read("primary_guardian_middle_name"),
			lastName: read("primary_guardian_last_name"),
			phone: read("primary_guardian_phone"),
			email: read("primary_guardian_email"),
			address: read("primary_guardian_address"),
		},
		secondaryGuardian: {
			firstName: read("secondary_guardian_first_name"),
			middleName: read("secondary_guardian_middle_name"),
			lastName: read("secondary_guardian_last_name"),
			phone: read("secondary_guardian_phone"),
			email: read("secondary_guardian_email"),
			address: read("secondary_guardian_address"),
		},
	};
}
