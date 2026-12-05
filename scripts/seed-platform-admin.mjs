// Adds the platform owner account to MongoDB. Run once after copying
// .env.local:
//
//   node --env-file=.env.local scripts/seed-platform-admin.mjs
//   node --env-file=.env.local scripts/seed-platform-admin.mjs --verify
//
// The account is a platform admin with no school, matching what
// requestSignIn() creates on first sign-in. Re-running is safe: an existing
// platform admin is updated, and a school account is never changed.
import { randomUUID } from "node:crypto";
import { MongoClient } from "mongodb";

const OWNER = {
	firstName: "Joshua",
	lastName: "Olaoye",
	middleName: "Owolabi",
	email: "joshvolx@gmail.com",
};

const uri = process.env.MONGODB_URI;
const databaseName = process.env.MONGODB_DB || "arc";

if (!uri) {
	console.error(
		"MONGODB_URI is not set. Run with: node --env-file=.env.local scripts/seed-platform-admin.mjs"
	);
	process.exit(1);
}

const client = new MongoClient(uri, { maxPoolSize: 1 });
await client.connect();

const db = client.db(databaseName);
const users = db.collection("users");

const existing = await users.findOne({
	$or: [{ email: OWNER.email }, { personalEmail: OWNER.email }],
});

if (process.argv.includes("--verify")) {
	const user = await users.findOne({ email: OWNER.email }, { projection: { _id: 0 } });
	const since = new Date(Date.now() - 15 * 60 * 1000).toISOString();
	const challenges = await db
		.collection("signInTokens")
		.countDocuments({ email: OWNER.email, createdAt: { $gt: since } });

	if (!user) {
		console.log("No platform owner account with that email yet.");
	} else {
		console.log(
			[
				`role: ${user.role}`,
				`name: ${user.name}`,
				`middle name: ${user.middleName || "(none)"}`,
				`institutionId: ${user.institutionId ?? "null"}`,
				`sign-in codes issued in the last 15 minutes: ${challenges}`,
			].join("\n")
		);
	}

	await client.close();
	process.exit(0);
}

if (existing && existing.role !== "platform-admin" && existing.institutionId) {
	console.error(
		`${OWNER.email} already belongs to a school account (${existing.name}, role ${existing.role}). Not changing it.`
	);
	await client.close();
	process.exit(1);
}

const now = new Date().toISOString();

// The account may already exist under a different work address while already
// holding this personal address. It is then updated by id: filtering by email
// would not match it and the upsert would insert a second account for the same
// person, which sign-in cannot tell apart.
const filter = existing?.id ? { id: existing.id } : { email: OWNER.email };

await users.updateOne(
	filter,
	{
		$set: {
			firstName: OWNER.firstName,
			lastName: OWNER.lastName,
			middleName: OWNER.middleName,
			name: `${OWNER.firstName} ${OWNER.lastName}`,
			role: "platform-admin",
			email: OWNER.email,
			personalEmail: OWNER.email,
			phone: existing?.phone ?? null,
			institutionId: null,
			onboardingStatus: "completed",
			updatedAt: now,
		},
		$setOnInsert: {
			id: existing?.id || randomUUID(),
			createdAt: existing?.createdAt || now,
		},
	},
	{ upsert: true }
);

console.log(
	`Platform owner saved: ${OWNER.firstName} ${OWNER.middleName} ${OWNER.lastName} <${OWNER.email}> — role platform-admin, no school.`
);

await client.close();
