import { createHash, randomBytes, randomUUID } from "node:crypto";
import { cookies } from "next/headers";
import { ensureIndexes, getDb } from "./store";

// Sign-in is passwordless: a single-use link and a 6-character code, emailed
// together, both expire after 15 minutes. A session lives for 30 days.
const SESSION_COOKIE = "arc_session";
const SESSION_TTL_MS = 30 * 24 * 60 * 60 * 1000;
const CHALLENGE_TTL_MS = 15 * 60 * 1000;
const MAX_CHALLENGES_PER_EMAIL = 5;
const MAX_CODE_ATTEMPTS = 5;

// No I, O, 0 or 1: the code is read off a screen and typed back.
const CODE_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
const CODE_PATTERN = /^[A-Z0-9]{6}$/;

const sha256 = (value) => createHash("sha256").update(value).digest("hex");
const challengeHash = (challengeId, secret) => sha256(`${challengeId}:${secret}`);

const asEmail = (value) => String(value ?? "").trim().toLowerCase();

function newCode() {
	const bytes = randomBytes(6);
	let code = "";

	for (let index = 0; index < 6; index += 1) {
		code += CODE_ALPHABET[bytes[index] % CODE_ALPHABET.length];
	}

	return code;
}

/** The dashboard a signed-in account lands on. */
export function dashboardPath(role) {
	switch (role) {
		case "platform-admin":
			return "/platform";
		case "teacher":
			return "/teacher";
		case "student":
			return "/student";
		default:
			return "/admin";
	}
}

/** The signed-in user shape the API returns. Never includes storage fields. */
async function sessionPayload(user, db) {
	let schoolName = null;

	if (user.institutionId) {
		const institution = await db
			.collection("institutions")
			.findOne({ id: user.institutionId }, { projection: { _id: 0, name: 1 } });
		schoolName = institution?.name || null;
	}

	return {
		id: user.id,
		name: user.name,
		email: user.email,
		role: user.role,
		institutionId: user.institutionId || null,
		schoolName,
		personalEmail: user.personalEmail || null,
		phone: user.phone || null,
		// Who a teacher may see students for: their class and their subjects.
		classroomTeacher: Boolean(user.classroomTeacher ?? user.assignedClass),
		assignedClass: user.assignedClass || "",
		subjectsTaught: user.subjectsTaught || [],
	};
}

/**
 * Creates a single-use sign-in challenge for an existing account.
 * Returns { prepared: false } for an unknown address (or when the email has
 * requested too many links recently) so the API answer does not reveal which
 * addresses exist.
 */
export async function requestSignIn(rawEmail) {
	await ensureIndexes();

	const db = await getDb();
	const email = asEmail(rawEmail);
	const users = db.collection("users");
	// The school email and the admin's personal email both received the invite,
	// so either address may be used to sign in.
	let user = await users.findOne({ $or: [{ email }, { personalEmail: email }] });

	if (!user) {
		// The platform owner is created once, the first time they sign in.
		const platformEmail = asEmail(process.env.PLATFORM_ADMIN_EMAIL);

		if (platformEmail && email === platformEmail) {
			const created = {
				id: randomUUID(),
				institutionId: null,
				firstName: "Platform",
				lastName: "Admin",
				name: "Platform Admin",
				role: "platform-admin",
				email,
				personalEmail: email,
				phone: null,
				onboardingStatus: "completed",
				createdAt: new Date().toISOString(),
			};

			try {
				await users.insertOne({ ...created });
				user = created;
			} catch (error) {
				// Two requests at once can race to create this account.
				if (error?.code !== 11000) throw error;
				user = await users.findOne({ email });
			}
		}
	}

	if (!user) {
		return { prepared: false };
	}

	const cutoff = new Date(Date.now() - CHALLENGE_TTL_MS).toISOString();
	const recent = await db
		.collection("signInTokens")
		.countDocuments({ userId: user.id, createdAt: { $gt: cutoff } });

	if (recent >= MAX_CHALLENGES_PER_EMAIL) {
		return { prepared: false };
	}

	const id = randomUUID();
	const code = newCode();
	const linkToken = randomBytes(32).toString("hex");
	const now = new Date();

	await db.collection("signInTokens").insertOne({
		id,
		userId: user.id,
		email,
		// Only hashes are stored, so a database reader cannot sign in.
		codeHash: challengeHash(id, code),
		linkHash: sha256(linkToken),
		attempts: 0,
		usedAt: null,
		linkUsedAt: null,
		createdAt: now.toISOString(),
		expiresAt: new Date(now.getTime() + CHALLENGE_TTL_MS),
	});

	let schoolName = "your school";

	if (user.institutionId) {
		const institution = await db
			.collection("institutions")
			.findOne({ id: user.institutionId }, { projection: { _id: 0, name: 1 } });
		if (institution?.name) schoolName = institution.name;
	}

	return {
		prepared: true,
		user: { ...user, schoolName },
		code,
		linkToken,
	};
}

/** Verifies a 6-character code. Codes are single-use and allow 5 attempts. */
export async function verifyCode(rawEmail, rawCode) {
	await ensureIndexes();

	const db = await getDb();
	const email = asEmail(rawEmail);
	const code = String(rawCode ?? "").trim().toUpperCase();

	if (!email || !CODE_PATTERN.test(code)) {
		return { ok: false, status: 400, message: "Enter the 6-character code from the email." };
	}

	const tokens = db.collection("signInTokens");
	const challenge = await tokens.findOne(
		{ email, usedAt: null, expiresAt: { $gt: new Date() } },
		{ sort: { createdAt: -1 } }
	);

	if (!challenge) {
		return { ok: false, status: 400, message: "That code has expired. Request a new sign-in link." };
	}

	if (challenge.attempts >= MAX_CODE_ATTEMPTS) {
		await tokens.updateOne({ _id: challenge._id }, { $set: { usedAt: new Date().toISOString() } });
		return { ok: false, status: 400, message: "Too many attempts. Request a new sign-in link." };
	}

	if (challengeHash(challenge.id, code) !== challenge.codeHash) {
		const attempts = challenge.attempts + 1;
		await tokens.updateOne({ _id: challenge._id }, { $set: { attempts } });
		const left = MAX_CODE_ATTEMPTS - attempts;

		return {
			ok: false,
			status: 400,
			message:
				left > 0
					? `That code is not right. ${left} attempt${left === 1 ? "" : "s"} left.`
					: "Too many attempts. Request a new sign-in link.",
		};
	}

	await tokens.updateOne({ _id: challenge._id }, { $set: { usedAt: new Date().toISOString() } });

	const user = await db.collection("users").findOne({ id: challenge.userId }, { projection: { _id: 0 } });

	if (!user) {
		return { ok: false, status: 400, message: "This account is no longer available." };
	}

	return { ok: true, user };
}

/** Verifies the token in a sign-in link. Links are single-use as well. */
export async function verifyLink(rawToken) {
	await ensureIndexes();

	const db = await getDb();
	const token = String(rawToken ?? "").trim();

	if (!/^[a-f0-9]{64}$/.test(token)) {
		return { ok: false };
	}

	const tokens = db.collection("signInTokens");
	const challenge = await tokens.findOne({
		linkHash: sha256(token),
		linkUsedAt: null,
		expiresAt: { $gt: new Date() },
	});

	if (!challenge) {
		return { ok: false };
	}

	await tokens.updateOne({ _id: challenge._id }, { $set: { linkUsedAt: new Date().toISOString() } });

	const user = await db.collection("users").findOne({ id: challenge.userId }, { projection: { _id: 0 } });

	if (!user) {
		return { ok: false };
	}

	return { ok: true, user };
}

/** Starts a session: an httpOnly cookie whose hash is stored in MongoDB. */
export async function startSession(user) {
	await ensureIndexes();

	const db = await getDb();
	const id = randomUUID();
	const token = randomBytes(32).toString("hex");
	const expiresAt = new Date(Date.now() + SESSION_TTL_MS);

	await db.collection("sessions").insertOne({
		id,
		userId: user.id,
		tokenHash: sha256(token),
		createdAt: new Date().toISOString(),
		expiresAt,
	});

	const cookieStore = await cookies();

	cookieStore.set(SESSION_COOKIE, token, {
		httpOnly: true,
		sameSite: "lax",
		secure: process.env.NODE_ENV === "production",
		path: "/",
		expires: expiresAt,
	});

	return sessionPayload(user, db);
}

/** The signed-in user for this request, or null. */
export async function getSessionUser() {
	const cookieStore = await cookies();
	const token = cookieStore.get(SESSION_COOKIE)?.value;

	if (!token) {
		return null;
	}

	const db = await getDb();
	const session = await db.collection("sessions").findOne({
		tokenHash: sha256(token),
		expiresAt: { $gt: new Date() },
	});

	if (!session) {
		return null;
	}

	const user = await db
		.collection("users")
		.findOne({ id: session.userId }, { projection: { _id: 0 } });

	if (!user) {
		return null;
	}

	return sessionPayload(user, db);
}

/** Ends this session and clears the cookie. */
export async function endSession() {
	const cookieStore = await cookies();
	const token = cookieStore.get(SESSION_COOKIE)?.value;

	if (token) {
		const db = await getDb();
		await db.collection("sessions").deleteOne({ tokenHash: sha256(token) });
	}

	cookieStore.delete(SESSION_COOKIE);
}
