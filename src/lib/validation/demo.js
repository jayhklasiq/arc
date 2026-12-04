const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

export function normalisePhone(value) {
	return String(value ?? "").replace(/\D/g, "");
}

export const EMPTY_DEMO_REQUEST = {
	schoolName: "",
	fullName: "",
	email: "",
	phone: "",
	preferredTime: "",
	notes: "",
};

/**
 * Validate a demo booking payload. Shared by the landing-page form and the
 * /api/demo-requests route so both agree on what a valid request looks like.
 */
export function validateDemoRequest(payload = {}) {
	const values = {
		schoolName: String(payload.schoolName ?? "").trim(),
		fullName: String(payload.fullName ?? "").trim(),
		email: String(payload.email ?? "").trim().toLowerCase(),
		phone: String(payload.phone ?? "").trim(),
		preferredTime: String(payload.preferredTime ?? "").trim(),
		notes: String(payload.notes ?? "").trim(),
	};

	const errors = {};

	if (!values.schoolName) {
		errors.schoolName = "Enter the name of your school.";
	} else if (values.schoolName.length > 120) {
		errors.schoolName = "School name must be 120 characters or fewer.";
	}

	if (!values.fullName) {
		errors.fullName = "Enter your first and last name.";
	} else if (!/\s/.test(values.fullName)) {
		errors.fullName = "Enter both your first and last name.";
	}

	if (!values.email) {
		errors.email = "Enter the email address we should reply to.";
	} else if (!EMAIL_PATTERN.test(values.email)) {
		errors.email = "Enter a valid email address.";
	}

	if (!values.phone) {
		errors.phone = "Enter a phone number we can reach you on.";
	} else if (!/^\d{7,15}$/.test(normalisePhone(values.phone))) {
		errors.phone = "Enter a phone number with 7 to 15 digits.";
	}

	if (values.preferredTime.length > 120) {
		errors.preferredTime = "Please keep this under 120 characters.";
	}

	if (values.notes.length > 1000) {
		errors.notes = "Please keep this under 1000 characters.";
	}

	return { errors, values };
}
