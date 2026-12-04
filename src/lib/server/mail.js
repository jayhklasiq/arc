// Outbound email for sign-in links and codes.
//
// Resend is used because a magic-link email is one REST call with one API key.
// The catalog's pick for multi-channel product notifications is Knock, which
// needs a connected email provider and workflow templates; swapping providers
// only means replacing the `sendEmail` body below.
const RESEND_ENDPOINT = "https://api.resend.com/emails";

// resend.dev works without a verified domain, which is enough to test.
const DEFAULT_FROM = "Arc Education <onboarding@resend.dev>";

const escape = (value) =>
	String(value ?? "").replace(/[&<>"']/g, (character) => {
		switch (character) {
			case "&":
				return "&amp;";
			case "<":
				return "&lt;";
			case ">":
				return "&gt;";
			case '"':
				return "&quot;";
			default:
				return "&#39;";
		}
	});

/**
 * Sends one email. Never throws: the caller reports what happened instead of
 * failing onboarding because a provider is down.
 */
export async function sendEmail({ to, subject, text, html }) {
	const apiKey = process.env.RESEND_API_KEY;

	if (!apiKey) {
		return { delivered: false, reason: "not-configured" };
	}

	try {
		const res = await fetch(RESEND_ENDPOINT, {
			method: "POST",
			headers: {
				Authorization: `Bearer ${apiKey}`,
				"Content-Type": "application/json",
			},
			body: JSON.stringify({
				from: process.env.MAIL_FROM || DEFAULT_FROM,
				to: [to],
				subject,
				text,
				html,
			}),
			cache: "no-store",
		});

		if (!res.ok) {
			const detail = await res.text().catch(() => "");
			console.error(`Email to ${to} failed: ${res.status} ${detail}`);
			return { delivered: false, reason: "provider-error" };
		}

		return { delivered: true, reason: null };
	} catch (error) {
		console.error(`Email to ${to} failed: ${error.message}`);
		return { delivered: false, reason: "network-error" };
	}
}

/**
 * Sends the link and 6-character code that give an administrator access.
 * Without RESEND_API_KEY the details are printed in development only, so the
 * flow can be tested before email is set up.
 */
export async function sendSignInEmail({ to, name, link, code }) {
	const subject = "Your Arc Education sign-in link";
	const text = [
		`Hello ${name || "there"},`,
		"",
		"Use this link to open the Arc Education dashboard for your school:",
		link,
		"",
		`Or enter this 6-character code on the sign-in page: ${code}`,
		"",
		"This link and code expire in 15 minutes and work once.",
		"If you did not expect this email, you can ignore it.",
		"",
		"Arc Education",
	].join("\n");
	const html = [
		`<p>Hello ${escape(name || "there")},</p>`,
		"<p>Use the link below to open the Arc Education dashboard for your school.</p>",
		`<p><a href="${escape(link)}">Sign in to Arc Education</a></p>`,
		`<p>Or enter this 6-character code on the sign-in page: <strong>${escape(code)}</strong></p>`,
		"<p>This link and code expire in 15 minutes and work once. If you did not expect this email, you can ignore it.</p>",
	].join("\n");

	if (!process.env.RESEND_API_KEY && process.env.NODE_ENV !== "production") {
		console.warn(
			`[mail:dev] RESEND_API_KEY is not set, so this sign-in email to ${to} was not sent.\n  link: ${link}\n  code: ${code}`
		);
	}

	return sendEmail({ to, subject, text, html });
}
