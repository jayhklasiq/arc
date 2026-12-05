// Dev email setup: sends through a personal Gmail account over SMTP so sign-in
// codes reach a real inbox before the project owns a domain verified in Resend.
// Resend stays the production transport; this one is chosen with MAIL_TRANSPORT.
//
// No package is added: Node's TLS module speaks the part of SMTP that Gmail
// needs (EHLO, AUTH LOGIN, MAIL, RCPT, DATA). Gmail refuses the account
// password, so DEV_MAIL_APP_PASSWORD must be a 16-character App Password from
// https://myaccount.google.com/apppasswords, which needs 2-Step Verification.
import tls from "node:tls";
import os from "node:os";
import { randomUUID } from "node:crypto";

const HOST = "smtp.gmail.com";
const PORT = 465;
const TIMEOUT_MS = 20000;

/** True when both Gmail credentials are present; the transport picks the rest. */
export function isDevMailConfigured() {
	return Boolean(process.env.DEV_MAIL_USER && process.env.DEV_MAIL_APP_PASSWORD);
}

const base64Lines = (value) =>
	(Buffer.from(value ?? "", "utf8").toString("base64").match(/.{1,76}/g) || []).join("\r\n");

// A header value must be one line: a stray CRLF would start a new header, or
// with a blank line even a new body. Line breaks become spaces, then any
// non-ASCII text is encoded, so a future accented subject is still sent.
const headerValue = (value) => {
	const single = String(value ?? "").replace(/[\r\n]+/g, " ").trim();

	return /^[\x20-\x7e]*$/.test(single)
		? single
		: `=?UTF-8?B?${Buffer.from(single, "utf8").toString("base64")}?=`;
};

// An SMTP address is sent inside angle brackets and one command line, so
// spaces and brackets are dropped rather than allowed to end the command.
const envelopeAddress = (value) => String(value ?? "").replace(/[\s<>]/g, "");

// A line starting with a dot would end the DATA block, so it is doubled.
const dotStuff = (message) =>
	message
		.split("\r\n")
		.map((line) => (line.startsWith(".") ? `.${line}` : line))
		.join("\r\n");

/**
 * The same message Resend receives, written as multipart/alternative. Both
 * parts are base64, which keeps the brand template's long lines and any
 * non-ASCII name from needing quoted-printable handling. No header here is long
 * enough to need folding: the addresses are short and the subject is one line.
 */
export function buildDevMessage({ from, to, subject, text, html }) {
	const boundary = `arc-${randomUUID()}`;
	const domain = (String(from).match(/@([^>\s]+)/) || [])[1] || "arc-education.local";

	const headers = [
		`From: ${headerValue(from)}`,
		`To: ${headerValue(to)}`,
		`Subject: ${headerValue(subject)}`,
		`Date: ${new Date().toUTCString().replace("GMT", "+0000")}`,
		`Message-ID: <${randomUUID()}@${domain}>`,
		"MIME-Version: 1.0",
		`Content-Type: multipart/alternative; boundary="${boundary}"`,
	];

	const part = (type, body) => [
		`--${boundary}`,
		`Content-Type: ${type}; charset=utf-8`,
		"Content-Transfer-Encoding: base64",
		"",
		base64Lines(body),
	];

	return [
		headers.join("\r\n"),
		"",
		...part("text/plain", text),
		...part("text/html", html),
		`--${boundary}--`,
		"",
	].join("\r\n");
}

/**
 * One SMTP conversation. Responses are pipelined by the server (a 250 can span
 * several lines), so complete replies are queued and awaited one at a time.
 */
class SmtpSession {
	constructor(socket) {
		this.socket = socket;
		this.buffer = "";
		this.lines = [];
		this.replies = [];
		this.waiting = null;
		this.failure = null;
		this.closing = false;

		socket.setEncoding("utf8");
		socket.on("data", (chunk) => {
			this.buffer += chunk;
			this.#drain();
		});
		socket.on("error", (error) => {
			this.#fail(new Error(`The Gmail connection failed: ${error.message}`));
		});
		socket.on("close", () => {
			if (!this.closing) {
				this.#fail(new Error("Gmail closed the connection before the message was accepted."));
			}
		});
	}

	#drain() {
		let end = this.buffer.indexOf("\r\n");

		while (end !== -1) {
			const line = this.buffer.slice(0, end);
			this.buffer = this.buffer.slice(end + 2);
			this.lines.push(line);

			// "250-more to come" continues a reply; "250 done" ends it.
			if (/^\d{3} /.test(line)) {
				this.replies.push({ code: Number(line.slice(0, 3)), lines: this.lines });
				this.lines = [];
			}

			end = this.buffer.indexOf("\r\n");
		}

		if (this.waiting && this.replies.length) {
			const { resolve } = this.waiting;
			this.waiting = null;
			resolve(this.replies.shift());
		}
	}

	#fail(error) {
		if (this.failure) return;
		this.failure = error;

		if (this.waiting) {
			const { reject } = this.waiting;
			this.waiting = null;
			reject(error);
		}
	}

	/** The next complete reply from Gmail. */
	reply() {
		if (this.replies.length) return Promise.resolve(this.replies.shift());
		if (this.failure) return Promise.reject(this.failure);

		return new Promise((resolve, reject) => {
			this.waiting = { resolve, reject };
		});
	}

	/** Sends one line and returns Gmail's reply to it. */
	async step(payload) {
		this.socket.write(`${payload}\r\n`);

		return this.reply();
	}

	close() {
		this.closing = true;
		this.socket.end();
	}
}

function expect(reply, codes, label) {
	if (!codes.includes(reply.code)) {
		throw new Error(`Gmail refused ${label}: ${reply.lines.join(" ")}`);
	}

	return reply;
}

/**
 * Sends one message through Gmail. Never throws: the caller reports the reason
 * like it does for Resend, and `detail` carries Gmail's own line for the log.
 */
export async function sendDevEmail({ to, subject, text, html }) {
	const user = envelopeAddress(process.env.DEV_MAIL_USER);
	const password = (process.env.DEV_MAIL_APP_PASSWORD || "").replace(/\s+/g, "");

	if (!user || !password) {
		return { delivered: false, reason: "not-configured", detail: null };
	}

	const from = process.env.DEV_MAIL_FROM || `Arc Education <${user}>`;
	const message = buildDevMessage({ from, to, subject, text, html });
	const socket = tls.connect({ host: HOST, port: PORT, servername: HOST });
	const session = new SmtpSession(socket);

	// One deadline for the whole conversation. It starts before the greeting, so
	// a server that accepts the connection and then says nothing still fails
	// instead of leaving the request waiting.
	const deadline = setTimeout(() => {
		socket.destroy(new Error(`Gmail did not answer within ${TIMEOUT_MS / 1000} seconds.`));
	}, TIMEOUT_MS);

	try {
		expect(await session.reply(), [220], "the greeting");

		const hostname = os.hostname().replace(/[^A-Za-z0-9.-]/g, "") || "localhost";

		expect(await session.step(`EHLO ${hostname}`), [250], "EHLO");
		expect(await session.step("AUTH LOGIN"), [334], "AUTH LOGIN");
		expect(await session.step(base64Lines(user)), [334], "the Gmail address");
		expect(await session.step(base64Lines(password)), [235], "the App Password");
		expect(await session.step(`MAIL FROM:<${user}>`), [250], "MAIL FROM");
		expect(await session.step(`RCPT TO:<${envelopeAddress(to)}>`), [250, 251], "RCPT TO");
		expect(await session.step("DATA"), [354], "DATA");
		expect(await session.step(`${dotStuff(message)}.`), [250], "the message body");

		await session.step("QUIT").catch(() => null);

		return { delivered: true, reason: null, detail: null };
	} catch (error) {
		return { delivered: false, reason: "dev-transport-error", detail: error.message };
	} finally {
		clearTimeout(deadline);
		session.close();
	}
}
