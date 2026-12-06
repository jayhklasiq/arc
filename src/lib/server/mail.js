// Outbound email for sign-in links and codes.
//
// Resend is the transport this file is built around: a magic-link email is one
// REST call with one API key, and the catalog's pick for multi-channel product
// notifications is Knock, which needs a connected email provider and workflow
// templates; swapping providers only means replacing the `sendEmail` body below.
//
// Until a domain is verified in Resend, the dev email setup in mail-dev.js can
// send the same message through a personal Gmail account instead.
import { isDevMailConfigured, sendDevEmail } from "./mail-dev.js";

const RESEND_ENDPOINT = "https://api.resend.com/emails";

// resend.dev works without a verified domain, which is enough to test, but it
// only delivers to the address that owns the Resend account.
const DEFAULT_FROM = "Arc Education <onboarding@resend.dev>";

/**
 * Which transport carries a message. `MAIL_TRANSPORT=resend` switches back to
 * Resend without deleting the Gmail credentials; `MAIL_TRANSPORT=dev` forces
 * the dev setup; unset picks the dev setup when it is configured outside
 * production, and Resend everywhere else.
 */
function devTransportEnabled() {
	if (!isDevMailConfigured()) return false;
	if (process.env.MAIL_TRANSPORT === "resend") return false;

	return process.env.MAIL_TRANSPORT === "dev" || process.env.NODE_ENV !== "production";
}

/** Whether some transport can send at all, for the delivery hints in the UI. */
export function isMailConfigured() {
	return devTransportEnabled() || Boolean(process.env.RESEND_API_KEY);
}

// Mirrors the semantic tokens in src/app/globals.css. Email clients cannot read
// CSS variables, so the values are written out here; keep the two in step.
const COLOR = {
	primary: "#037764",
	foreground: "#171717",
	background: "#ffffff",
	muted: "#f4f7f6",
	mutedForeground: "#52635f",
	border: "#e2e8e6",
};

const SANS = "-apple-system, BlinkMacSystemFont, 'Segoe UI', Helvetica, Arial, sans-serif";
const MONO = "'SFMono-Regular', Consolas, 'Liberation Mono', Menlo, monospace";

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
 * The sign-in email. Tables and inline styles only: Gmail, Outlook and Apple
 * Mail drop <style> blocks and CSS variables, so the brand colour is repeated
 * on the elements that carry it.
 */
export function signInEmailHtml({ name, link, code }) {
	const safeName = escape(name || "there");
	const safeLink = escape(link);
	const safeCode = escape(code);

	return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width, initial-scale=1" />
<meta name="color-scheme" content="light" />
<meta name="supported-color-schemes" content="light" />
<title>Sign in to Arc Education</title>
</head>
<body style="margin:0;padding:0;background-color:${COLOR.muted};">
<div style="display:none;max-height:0;max-width:0;overflow:hidden;opacity:0;font-size:1px;line-height:1px;color:${COLOR.muted};">Sign in to Arc Education. Your link and code expire in 15 minutes.</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="background-color:${COLOR.muted};">
	<tr>
		<td align="center" style="padding:40px 16px;">
			<table role="presentation" width="600" cellpadding="0" cellspacing="0" border="0" style="width:100%;max-width:600px;background-color:${COLOR.background};border:1px solid ${COLOR.border};border-radius:12px;">
				<tr>
					<td style="padding:26px 32px 20px;border-bottom:1px solid ${COLOR.border};">
						<table role="presentation" cellpadding="0" cellspacing="0" border="0">
							<tr>
								<td style="width:8px;height:8px;background-color:${COLOR.primary};border-radius:4px;font-size:0;line-height:0;">&nbsp;</td>
								<td style="padding-left:8px;font-family:${SANS};font-size:15px;font-weight:600;color:${COLOR.primary};">Arc Education</td>
							</tr>
						</table>
					</td>
				</tr>
				<tr>
					<td style="padding:28px 32px 0;">
						<h1 style="margin:0 0 12px;font-family:${SANS};font-size:22px;line-height:30px;font-weight:600;color:${COLOR.foreground};">Sign in to Arc Education</h1>
						<p style="margin:0 0 24px;font-family:${SANS};font-size:15px;line-height:24px;color:${COLOR.mutedForeground};">Hello ${safeName}, use the button below to open the dashboard for your school.</p>
					</td>
				</tr>
				<tr>
					<td style="padding:0 32px;">
						<table role="presentation" cellpadding="0" cellspacing="0" border="0">
							<tr>
								<td align="center" bgcolor="${COLOR.primary}" style="border-radius:8px;">
									<a href="${safeLink}" style="display:inline-block;padding:14px 24px;font-family:${SANS};font-size:14px;line-height:20px;font-weight:600;color:#ffffff;text-decoration:none;border-radius:8px;">Open the dashboard</a>
								</td>
							</tr>
						</table>
					</td>
				</tr>
				<tr>
					<td style="padding:20px 32px 24px;">
						<p style="margin:0;font-family:${SANS};font-size:13px;line-height:20px;color:${COLOR.mutedForeground};">If the button does not work, paste this link into your browser:<br />
							<a href="${safeLink}" style="color:${COLOR.primary};word-break:break-all;">${safeLink}</a>
						</p>
					</td>
				</tr>
				<tr>
					<td style="padding:0 32px 28px;">
						<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="background-color:${COLOR.muted};border-radius:8px;">
							<tr>
								<td align="center" style="padding:20px 16px;">
									<p style="margin:0 0 6px;font-family:${SANS};font-size:13px;line-height:18px;color:${COLOR.mutedForeground};">Or type this code on the sign-in page</p>
									<p style="margin:0;font-family:${MONO};font-size:28px;line-height:36px;font-weight:600;letter-spacing:6px;color:${COLOR.foreground};">${safeCode}</p>
								</td>
							</tr>
						</table>
					</td>
				</tr>
				<tr>
					<td style="padding:0 32px 28px;">
						<p style="margin:0;font-family:${SANS};font-size:13px;line-height:20px;color:${COLOR.mutedForeground};">This link and code expire in 15 minutes and work once.</p>
					</td>
				</tr>
				<tr>
					<td style="padding:20px 32px 28px;border-top:1px solid ${COLOR.border};">
						<p style="margin:0;font-family:${SANS};font-size:12px;line-height:18px;color:${COLOR.mutedForeground};">Arc Education · School management in one place<br />
							If you were not expecting this email, you can ignore it.
						</p>
					</td>
				</tr>
			</table>
		</td>
	</tr>
</table>
</body>
</html>`;
}

const detailRow = (label, value) => `<tr>
											<td style="padding:5px 20px 5px 0;font-family:${SANS};font-size:13px;line-height:20px;color:${COLOR.mutedForeground};vertical-align:top;white-space:nowrap;">${escape(label)}</td>
											<td style="padding:5px 0;font-family:${SANS};font-size:14px;line-height:20px;color:${COLOR.foreground};">${escape(value || "—")}</td>
										</tr>`;

/** The landing-page booking form, as the inbox version of the same request. */
export function demoRequestEmailHtml({ values, createdAt, requestId }) {
	const rows = [
		detailRow("School", values.schoolName),
		detailRow("Name", values.fullName),
		detailRow("Email", values.email),
		detailRow("Phone", values.phone),
		detailRow("Preferred time", values.preferredTime),
		detailRow("Notes", values.notes),
		detailRow("Received", new Date(createdAt).toUTCString()),
		detailRow("Request id", requestId),
	].join("\n");

	return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width, initial-scale=1" />
<meta name="color-scheme" content="light" />
<title>New demo request</title>
</head>
<body style="margin:0;padding:0;background-color:${COLOR.muted};">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="background-color:${COLOR.muted};">
	<tr>
		<td align="center" style="padding:32px 16px;">
			<table role="presentation" width="600" cellpadding="0" cellspacing="0" border="0" style="width:100%;max-width:600px;background-color:${COLOR.background};border:1px solid ${COLOR.border};border-radius:12px;">
				<tr>
					<td style="padding:24px 28px 18px;border-bottom:1px solid ${COLOR.border};">
						<table role="presentation" cellpadding="0" cellspacing="0" border="0">
							<tr>
								<td style="width:8px;height:8px;background-color:${COLOR.primary};border-radius:4px;font-size:0;line-height:0;">&nbsp;</td>
								<td style="padding-left:8px;font-family:${SANS};font-size:15px;font-weight:600;color:${COLOR.primary};">Arc Education</td>
							</tr>
						</table>
					</td>
				</tr>
				<tr>
					<td style="padding:24px 28px 8px;">
						<h1 style="margin:0 0 10px;font-family:${SANS};font-size:20px;line-height:28px;font-weight:600;color:${COLOR.foreground};">New demo request</h1>
						<p style="margin:0;font-family:${SANS};font-size:14px;line-height:22px;color:${COLOR.mutedForeground};">${escape(values.fullName)} from ${escape(values.schoolName)} asked for a walkthrough. Reply to ${escape(values.email)} to confirm a time.</p>
					</td>
				</tr>
				<tr>
					<td style="padding:16px 28px 26px;">
						<table role="presentation" cellpadding="0" cellspacing="0" border="0" style="width:100%;">
							${rows}
						</table>
					</td>
				</tr>
			</table>
		</td>
	</tr>
</table>
</body>
</html>`;
}

/**
 * Sends one email. Never throws: the caller reports what happened instead of
 * failing onboarding because a provider is down.
 */
export async function sendEmail({ to, subject, text, html }) {
	if (devTransportEnabled()) {
		const sent = await sendDevEmail({ to, subject, text, html });

		if (!sent.delivered) {
			console.error(`Dev email to ${to} failed: ${sent.detail || sent.reason}`);
		}

		return { delivered: sent.delivered, reason: sent.reason };
	}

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
 * Where landing-page bookings are delivered: DEMO_REQUEST_EMAIL, or the
 * platform owner's address when it is unset.
 */
export function demoRequestRecipient() {
	return (process.env.DEMO_REQUEST_EMAIL || process.env.PLATFORM_ADMIN_EMAIL || "").trim();
}

/**
 * Emails one booking to the team. The request is already stored by the time this
 * runs, so a failure is reported rather than thrown: the visitor still sees
 * their confirmation, and the record is not lost.
 */
export async function sendDemoRequestEmail({ values, createdAt, requestId }) {
	const to = demoRequestRecipient();

	if (!to) {
		console.warn(
			`[mail:dev] DEMO_REQUEST_EMAIL and PLATFORM_ADMIN_EMAIL are both unset, so the demo request from ${values.schoolName} was saved without an email.`
		);
		return { delivered: false, reason: "not-configured" };
	}

	const text = [
		"New demo request",
		"",
		`School: ${values.schoolName}`,
		`Name: ${values.fullName}`,
		`Email: ${values.email}`,
		`Phone: ${values.phone}`,
		`Preferred time: ${values.preferredTime || "—"}`,
		`Notes: ${values.notes || "—"}`,
		"",
		`Received: ${new Date(createdAt).toUTCString()}`,
		`Request id: ${requestId}`,
	].join("\n");

	return sendEmail({
		to,
		subject: `Demo request: ${values.schoolName}`,
		text,
		html: demoRequestEmailHtml({ values, createdAt, requestId }),
	});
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
		"If you were not expecting this email, you can ignore it.",
		"",
		"Arc Education",
	].join("\n");

	if (!isMailConfigured() && process.env.NODE_ENV !== "production") {
		console.warn(
			`[mail:dev] No email transport is configured, so this sign-in email to ${to} was not sent.\n  link: ${link}\n  code: ${code}`
		);
	}

	return sendEmail({ to, subject, text, html: signInEmailHtml({ name, link, code }) });
}
