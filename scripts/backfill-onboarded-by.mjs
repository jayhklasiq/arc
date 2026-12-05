// Credits schools that have no recorded on-boarder to the platform owner.
// Schools onboarded while signed out (or before the owner account existed)
// have `onboardedBy: null`, so /platform — which lists only the schools an
// admin onboarded — never shows them. Run:
//
//   node --env-file=.env.local scripts/backfill-onboarded-by.mjs --dry-run
//   node --env-file=.env.local scripts/backfill-onboarded-by.mjs
//
// A school that already names a different admin is never reassigned, so the
// script is safe to run again.
import { MongoClient } from "mongodb";

const uri = process.env.MONGODB_URI;
const databaseName = process.env.MONGODB_DB || "arc";
const dryRun = process.argv.includes("--dry-run");

if (!uri) {
	console.error("MONGODB_URI is not set. Run with: node --env-file=.env.local scripts/backfill-onboarded-by.mjs");
	process.exit(1);
}

const client = new MongoClient(uri, { maxPoolSize: 1 });
await client.connect();

const db = client.db(databaseName);

const owner = await db
	.collection("users")
	.findOne({ role: "platform-admin" }, { projection: { _id: 0, id: 1, name: 1, email: 1 } });

if (!owner) {
	console.error("No platform-admin account found. Run scripts/seed-platform-admin.mjs first.");
	await client.close();
	process.exit(1);
}

const orphaned = await db
	.collection("institutions")
	.find(
		{ $or: [{ onboardedBy: null }, { onboardedBy: { $exists: false } }] },
		{ projection: { _id: 0, id: 1, name: 1, createdAt: 1 } }
	)
	.toArray();

if (orphaned.length === 0) {
	console.log("Every school already names who onboarded it. Nothing to change.");
	await client.close();
	process.exit(0);
}

for (const institution of orphaned) {
	console.log(
		`${dryRun ? "Would credit" : "Crediting"} ${institution.name} (${institution.id}) to ${owner.name} <${owner.email}>`
	);
}

if (!dryRun) {
	const result = await db.collection("institutions").updateMany(
		{
			id: { $in: orphaned.map((institution) => institution.id) },
			$or: [{ onboardedBy: null }, { onboardedBy: { $exists: false } }],
		},
		{ $set: { onboardedBy: { userId: owner.id, name: owner.name, email: owner.email } } }
	);

	console.log(`Updated ${result.modifiedCount} school${result.modifiedCount === 1 ? "" : "s"}.`);
}

await client.close();
