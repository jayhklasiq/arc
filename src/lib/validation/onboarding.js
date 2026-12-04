// Shared onboarding validation rules.
// This module is pure JavaScript so it can run in the browser (form) and on the server (API route).

// Consumer webmail providers. A school email must not use one of these domains,
// because it has to prove ownership of the school's own domain.
export const FREE_EMAIL_DOMAINS = [
	"gmail.com",
	"googlemail.com",
	"yahoo.com",
	"yahoo.co.uk",
	"ymail.com",
	"outlook.com",
	"hotmail.com",
	"hotmail.co.uk",
	"live.com",
	"msn.com",
	"icloud.com",
	"me.com",
	"mac.com",
	"aol.com",
	"proton.me",
	"protonmail.com",
	"gmx.com",
	"mail.com",
	"yandex.com",
	"zoho.com",
	"fastmail.com",
];

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[A-Za-z]{2,}$/;

const cleanText = (value) => (typeof value === "string" ? value.trim().replace(/\s+/g, " ") : "");

const cleanEmail = (value) => cleanText(value).toLowerCase();

const normalizePhone = (value) => {
	const compact = cleanText(value).replace(/[^\d+]/g, "");
	return compact.startsWith("+") ? `+${compact.slice(1).replace(/\+/g, "")}` : compact.replace(/\+/g, "");
};

export const isValidEmail = (value) => typeof value === "string" && EMAIL_PATTERN.test(value.trim());

export const emailDomain = (email) => {
	if (typeof email !== "string") return "";
	const at = email.lastIndexOf("@");
	return at === -1 ? "" : email.slice(at + 1).trim().toLowerCase();
};

export const isFreeEmailDomain = (email) => FREE_EMAIL_DOMAINS.includes(emailDomain(email));

/**
 * Normalises and validates an onboarding payload.
 * Returns { errors, values }; errors is empty when the payload is valid.
 */
export function validateOnboardingPayload(input = {}) {
	const values = {
		schoolName: cleanText(input.schoolName),
		adminFirstName: cleanText(input.adminFirstName),
		adminLastName: cleanText(input.adminLastName),
		adminPhone: normalizePhone(input.adminPhone),
		adminEmailPersonal: cleanEmail(input.adminEmailPersonal),
		adminEmailSchool: cleanEmail(input.adminEmailSchool),
	};

	const errors = {};

	if (!values.schoolName) {
		errors.schoolName = "School name is required";
	} else if (values.schoolName.length < 2) {
		errors.schoolName = "School name must be at least 2 characters";
	} else if (values.schoolName.length > 120) {
		errors.schoolName = "School name must be 120 characters or fewer";
	}

	if (!values.adminFirstName) {
		errors.adminFirstName = "Admin first name is required";
	} else if (values.adminFirstName.length < 2) {
		errors.adminFirstName = "First name must be at least 2 characters";
	} else if (values.adminFirstName.length > 60) {
		errors.adminFirstName = "First name must be 60 characters or fewer";
	}

	if (!values.adminLastName) {
		errors.adminLastName = "Admin last name is required";
	} else if (values.adminLastName.length < 2) {
		errors.adminLastName = "Last name must be at least 2 characters";
	} else if (values.adminLastName.length > 60) {
		errors.adminLastName = "Last name must be 60 characters or fewer";
	}

	const phoneDigits = values.adminPhone.replace(/\D/g, "");
	if (!values.adminPhone) {
		errors.adminPhone = "Admin phone number is required";
	} else if (phoneDigits.length < 7 || phoneDigits.length > 15) {
		errors.adminPhone = "Enter a valid phone number (7 to 15 digits)";
	}

	if (!values.adminEmailPersonal) {
		errors.adminEmailPersonal = "Admin personal email is required";
	} else if (!isValidEmail(values.adminEmailPersonal)) {
		errors.adminEmailPersonal = "Enter a valid personal email address";
	}

	if (!values.adminEmailSchool) {
		errors.adminEmailSchool = "Admin school email is required";
	} else if (!isValidEmail(values.adminEmailSchool)) {
		errors.adminEmailSchool = "Enter a valid school email address";
	} else if (isFreeEmailDomain(values.adminEmailSchool)) {
		errors.adminEmailSchool = "School email must use the school domain, not a personal provider such as gmail.com";
	}

	if (!errors.adminEmailPersonal && !errors.adminEmailSchool && values.adminEmailPersonal === values.adminEmailSchool) {
		errors.adminEmailSchool = "School email must be different from your personal email";
	}

	return { errors, values };
}
