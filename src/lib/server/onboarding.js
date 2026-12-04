import { randomUUID } from "node:crypto";
import { emailDomain } from "@/lib/validation/onboarding";
import { ensureIndexes, getDb } from "./store";

const DUPLICATE_KEY = 11000;

/**
 * Creates a school (institution) and its first administrator.
 * `values` must already be normalised by validateOnboardingPayload.
 * `onboardedBy` records the platform admin who created the school, if any.
 *
 * Returns { ok: true, institution, admin } or { ok: false, status, message }.
 */
export async function onboardSchool(values, { onboardedBy = null } = {}) {
	await ensureIndexes();

	const db = await getDb();
	const institutions = db.collection("institutions");
	const users = db.collection("users");

	const domain = emailDomain(values.adminEmailSchool);

	const existingSchool = await institutions.findOne({ emailDomain: domain });

	if (existingSchool) {
		return {
			ok: false,
			status: 409,
			message: `A school using @${domain} email addresses has already been onboarded (${existingSchool.name}).`,
		};
	}

	const existingAdmin = await users.findOne({ role: "admin", email: values.adminEmailSchool });

	if (existingAdmin) {
		return {
			ok: false,
			status: 409,
			message: "An administrator with this school email already exists.",
		};
	}

	const now = new Date().toISOString();

	const institution = {
		id: randomUUID(),
		name: values.schoolName,
		emailDomain: domain,
		adminEmail: values.adminEmailSchool,
		onboardedBy,
		createdAt: now,
	};

	const admin = {
		id: randomUUID(),
		institutionId: institution.id,
		firstName: values.adminFirstName,
		lastName: values.adminLastName,
		name: `${values.adminFirstName} ${values.adminLastName}`,
		role: "admin",
		email: values.adminEmailSchool,
		personalEmail: values.adminEmailPersonal,
		phone: values.adminPhone,
		onboardingStatus: "completed",
		createdAt: now,
	};

	try {
		await institutions.insertOne({ ...institution });
	} catch (error) {
		// The unique index on emailDomain catches a second school for the same
		// domain that raced past the check above.
		if (error?.code === DUPLICATE_KEY) {
			return {
				ok: false,
				status: 409,
				message: `A school using @${domain} email addresses has already been onboarded.`,
			};
		}

		throw error;
	}

	try {
		await users.insertOne({ ...admin });
	} catch (error) {
		// A school is never left behind without its first administrator.
		await institutions.deleteOne({ id: institution.id }).catch(() => {});

		if (error?.code === DUPLICATE_KEY) {
			return {
				ok: false,
				status: 409,
				message: "An administrator with this school email already exists.",
			};
		}

		throw error;
	}

	return { ok: true, institution, admin };
}

/**
 * Returns the institutions and their administrators.
 * The stored user record contains account data, so the response is shaped here.
 */
export async function listInstitutions() {
	const db = await getDb();

	const institutions = await db
		.collection("institutions")
		.find({}, { projection: { _id: 0 } })
		.toArray();

	const admins = await db
		.collection("users")
		.find({ role: "admin" }, { projection: { _id: 0 } })
		.toArray();

	return institutions.map((institution) => ({
		...institution,
		admins: admins
			.filter((user) => user.institutionId === institution.id)
			.map((user) => ({
				id: user.id,
				name: user.name,
				email: user.email,
				personalEmail: user.personalEmail,
				phone: user.phone,
			})),
	}));
}
