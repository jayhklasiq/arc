import { MongoClient } from "mongodb";

// The backend keeps its data in MongoDB Atlas. The connection string and the
// database name come from the environment so credentials never live in the
// repo: .env.local in development, the host's variables in production.
const uri = process.env.MONGODB_URI;
const databaseName = process.env.MONGODB_DB || "arc";

// Next.js re-evaluates modules on every change, so the connection promise is
// cached on globalThis to keep one pool per process instead of one per reload.
const globalForMongo = globalThis;

if (!globalForMongo.__arcMongo) {
	globalForMongo.__arcMongo = { clientPromise: null, indexPromise: null };
}

async function connect() {
	if (!uri) {
		throw new Error(
			"MONGODB_URI is not set. Add it to .env.local — see .env.example for the shape."
		);
	}

	const client = new MongoClient(uri, { maxPoolSize: 10 });
	await client.connect();
	return client;
}

/** Resolves to the shared client, connecting on first use. */
function getClient() {
	const state = globalForMongo.__arcMongo;

	if (!state.clientPromise) {
		state.clientPromise = connect().catch((error) => {
			// Never cache a failed connection, or every later request would
			// reuse the rejected promise.
			state.clientPromise = null;
			throw error;
		});
	}

	return state.clientPromise;
}

/** The application database: institutions, users and demoRequests. */
export async function getDb() {
	const client = await getClient();
	return client.db(databaseName);
}

/**
 * Creates the indexes the backend relies on: one school per email domain and
 * one account per email address. Runs once per process, so it is safe to call
 * at the start of any request that writes.
 */
export function ensureIndexes() {
	const state = globalForMongo.__arcMongo;

	if (!state.indexPromise) {
		state.indexPromise = (async () => {
			const db = await getDb();

			await Promise.all([
				db.collection("institutions").createIndex({ emailDomain: 1 }, { unique: true }),
				db.collection("users").createIndex({ email: 1 }, { unique: true }),
				db.collection("students").createIndex({ institutionId: 1, lastName: 1, firstName: 1 }),
				db.collection("syllabi").createIndex({ institutionId: 1, dateCreated: -1 }),
				db.collection("lessonPlans").createIndex({ institutionId: 1, createdAt: -1 }),
				db.collection("lessonPlans").createIndex({ institutionId: 1, teacherId: 1 }),
				// One lesson per class, day and period, so saving a slot twice keeps one row.
				db.collection("timetables").createIndex(
					{ institutionId: 1, class: 1, day: 1, slot: 1 },
					{ unique: true }
				),
				// One status per school, date and person, so marking a date again
				// updates that person's row instead of adding another.
				db.collection("attendance").createIndex(
					{ institutionId: 1, personType: 1, date: 1, personId: 1 },
					{ unique: true }
				),
				db.collection("attendance").createIndex({ institutionId: 1, personType: 1, date: 1 }),
				// Sign-in challenges and sessions are deleted by MongoDB once they
				// expire, so neither table grows without bound.
				db.collection("signInTokens").createIndex({ expiresAt: 1 }, { expireAfterSeconds: 0 }),
				db.collection("sessions").createIndex({ expiresAt: 1 }, { expireAfterSeconds: 0 }),
				db.collection("sessions").createIndex({ tokenHash: 1 }, { unique: true }),
			]);
		})().catch((error) => {
			state.indexPromise = null;
			throw error;
		});
	}

	return state.indexPromise;
}
