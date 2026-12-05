import { NextResponse } from "next/server";
import { getSessionUser } from "@/lib/server/auth";
import { isMailConfigured } from "@/lib/server/mail";
import { createTeacher, inviteTeacher, listTeachers } from "@/lib/server/teachers";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// One request covers both the add form (one teacher) and the CSV import (many).
const MAX_TEACHERS_PER_REQUEST = 500;
const INVITE_CONCURRENCY = 4;

/** Teachers belong to one school, so only that school's administrator may manage them. */
async function requireAdmin() {
	const viewer = await getSessionUser().catch(() => null);

	if (!viewer) {
		return { response: NextResponse.json({ message: "Sign in to manage teachers." }, { status: 401 }) };
	}

	if (viewer.role !== "admin" || !viewer.institutionId) {
		return {
			response: NextResponse.json(
				{ message: "Only a school administrator can manage teachers." },
				{ status: 403 }
			),
		};
	}

	return { viewer };
}

export async function GET() {
	const { viewer, response } = await requireAdmin();

	if (response) return response;

	try {
		const teachers = await listTeachers(viewer.institutionId);
		return NextResponse.json({ teachers });
	} catch (error) {
		console.error("Could not read teachers:", error);
		return NextResponse.json({ message: "Could not read your teachers." }, { status: 500 });
	}
}

export async function POST(request) {
	const { viewer, response } = await requireAdmin();

	if (response) return response;

	let payload;

	try {
		payload = await request.json();
	} catch (_error) {
		return NextResponse.json({ message: "Request body must be valid JSON." }, { status: 400 });
	}

	const rows = Array.isArray(payload?.teachers) ? payload.teachers : null;

	if (!rows || rows.length === 0) {
		return NextResponse.json({ message: "Send at least one teacher." }, { status: 422 });
	}

	if (rows.length > MAX_TEACHERS_PER_REQUEST) {
		return NextResponse.json(
			{ message: `Add up to ${MAX_TEACHERS_PER_REQUEST} teachers at a time.` },
			{ status: 422 }
		);
	}

	try {
		const created = [];
		const skipped = [];

		for (const [index, row] of rows.entries()) {
			const result = await createTeacher(viewer.institutionId, row);

			if (result.ok) {
				created.push(result.teacher);
				continue;
			}

			const name = [row?.firstName, row?.lastName].filter(Boolean).join(" ").trim();

			skipped.push({
				index,
				name: name || `Row ${index + 2}`,
				message: result.message,
				errors: result.errors || null,
			});
		}

		const invites = await sendInvites(created, request);

		const status = created.length > 0 ? 201 : skipped[0]?.errors ? 422 : 409;

		return NextResponse.json(
			{
				message: describe(created.length, skipped.length, invites),
				created: created.map((teacher) => ({
					id: teacher.id,
					name: teacher.name,
					workEmail: teacher.email,
					personalEmail: teacher.personalEmail,
				})),
				skipped,
				invites,
			},
			{ status }
		);
	} catch (error) {
		console.error("Could not add teachers:", error);
		return NextResponse.json(
			{ message: "Could not add the teacher. Please try again." },
			{ status: 500 }
		);
	}
}

/** Emails the new teachers without letting a slow provider stall a large import. */
async function sendInvites(teachers, request) {
	const origin = process.env.APP_ORIGIN || request.nextUrl.origin;
	const queue = [...teachers];
	let sent = 0;

	async function worker() {
		while (queue.length > 0) {
			const teacher = queue.shift();
			const access = await inviteTeacher(teacher, origin);

			if (access.delivered) sent += 1;
		}
	}

	await Promise.all(
		Array.from({ length: Math.min(INVITE_CONCURRENCY, queue.length) }, () => worker())
	);

	return {
		configured: isMailConfigured(),
		attempted: teachers.length,
		sent,
	};
}

function describe(created, skipped, invites) {
	if (created === 0) {
		return skipped === 1 ? "That teacher was not added." : "No teachers were added.";
	}

	const parts = [created === 1 ? "1 teacher added." : `${created} teachers added.`];

	if (skipped > 0) {
		parts.push(`${skipped} ${skipped === 1 ? "row was" : "rows were"} skipped.`);
	}

	if (invites.configured) {
		parts.push(
			invites.sent === created
				? "A sign-in link and code went to each teacher's work and personal email."
				: `Sign-in emails went to ${invites.sent} of ${created} teachers.`
		);
	} else {
		parts.push("Email is not configured, so no sign-in email was sent.");
	}

	return parts.join(" ");
}
