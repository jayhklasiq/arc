import { randomUUID } from "node:crypto";
import { validateSyllabusPayload } from "@/lib/validation/syllabus";
import { ensureIndexes, getDb } from "./store";

const collection = (db) => db.collection("syllabi");

/**
 * The syllabus shape the API returns. Topics are stored one per week; older
 * syllabi stored a flat list, which is read as week 1, week 2, and so on.
 */
export function syllabusView(doc) {
	const weekTopics = Array.isArray(doc.weekTopics)
		? doc.weekTopics.map((topic) => topic || "")
		: (doc.topics || []).map((topic) => topic || "");
	const weeks = Number.isInteger(doc.weeks) && doc.weeks > 0 ? doc.weeks : Math.max(weekTopics.length, 1);

	return {
		id: doc.id,
		title: doc.title,
		subject: doc.subject,
		class: doc.class || "",
		term: doc.term,
		weeks,
		weekTopics,
		topics: weekTopics.filter(Boolean),
		description: doc.description || "",
		learningOutcomes: doc.learningOutcomes || [],
		resources: doc.resources || [],
		status: doc.status || "active",
		createdBy: doc.createdBy || "",
		dateCreated: doc.dateCreated || "",
		lastModified: doc.lastModified || "",
	};
}

/** Every syllabus for one school, newest first. */
export async function listSyllabi(institutionId) {
	const db = await getDb();

	const syllabi = await collection(db)
		.find({ institutionId }, { projection: { _id: 0 } })
		.sort({ dateCreated: -1 })
		.toArray();

	return syllabi.map(syllabusView);
}

export async function getSyllabus(institutionId, id) {
	const db = await getDb();
	const syllabus = await collection(db).findOne({ id, institutionId }, { projection: { _id: 0 } });

	return syllabus ? syllabusView(syllabus) : null;
}

export async function createSyllabus(institutionId, author, input) {
	await ensureIndexes();

	const { errors, values } = validateSyllabusPayload(input);

	if (Object.keys(errors).length > 0) {
		return { ok: false, status: 422, message: "Please fix the highlighted fields.", errors };
	}

	const db = await getDb();
	const now = new Date().toISOString();
	const syllabus = {
		id: randomUUID(),
		institutionId,
		...values,
		topics: values.weekTopics.filter(Boolean),
		status: "active",
		createdBy: author?.name || "",
		createdById: author?.id || null,
		dateCreated: now.slice(0, 10),
		lastModified: now.slice(0, 10),
		createdAt: now,
	};

	await collection(db).insertOne({ ...syllabus });

	return { ok: true, syllabus: syllabusView(syllabus) };
}

export async function updateSyllabus(institutionId, id, input) {
	const { errors, values } = validateSyllabusPayload(input);

	if (Object.keys(errors).length > 0) {
		return { ok: false, status: 422, message: "Please fix the highlighted fields.", errors };
	}

	const db = await getDb();
	const existing = await collection(db).findOne({ id, institutionId });

	if (!existing) {
		return { ok: false, status: 404, message: "That syllabus is not in this school." };
	}

	await collection(db).updateOne(
		{ id, institutionId },
		{
			$set: {
				...values,
				topics: values.weekTopics.filter(Boolean),
				lastModified: new Date().toISOString().slice(0, 10),
			},
		}
	);

	return { ok: true, syllabus: await getSyllabus(institutionId, id) };
}

export async function deleteSyllabus(institutionId, id) {
	const db = await getDb();
	const result = await collection(db).deleteOne({ id, institutionId });

	if (result.deletedCount === 0) {
		return { ok: false, status: 404, message: "That syllabus is not in this school." };
	}

	return { ok: true };
}
