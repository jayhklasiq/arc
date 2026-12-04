import { NextResponse } from "next/server";
import { getSessionUser } from "@/lib/server/auth";
import { importTimetable, listTimetable, saveTimetableSlot } from "@/lib/server/timetables";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** A timetable belongs to one school, so only its staff may read it. */
async function requireStaff() {
	const viewer = await getSessionUser().catch(() => null);

	if (!viewer) {
		return {
			response: NextResponse.json({ message: "Sign in to see the timetable." }, { status: 401 }),
		};
	}

	if (!viewer.institutionId || !["admin", "teacher"].includes(viewer.role)) {
		return {
			response: NextResponse.json(
				{ message: "Only school staff can see the timetable." },
				{ status: 403 }
			),
		};
	}

	return { viewer };
}

export async function GET() {
	const { viewer, response } = await requireStaff();

	if (response) return response;

	try {
		return NextResponse.json({ entries: await listTimetable(viewer.institutionId, viewer) });
	} catch (error) {
		console.error("Could not read the timetable:", error);
		return NextResponse.json({ message: "Could not read the timetable." }, { status: 500 });
	}
}

export async function PUT(request) {
	const { viewer, response } = await requireStaff();

	if (response) return response;

	if (viewer.role !== "admin") {
		return NextResponse.json(
			{ message: "Only a school administrator can edit the timetable." },
			{ status: 403 }
		);
	}

	let payload;

	try {
		payload = await request.json();
	} catch (_error) {
		return NextResponse.json({ message: "Request body must be valid JSON." }, { status: 400 });
	}

	if (Array.isArray(payload?.entries)) {
		try {
			const result = await importTimetable(viewer.institutionId, viewer, payload.entries);

			if (!result.ok) {
				return NextResponse.json({ message: result.message }, { status: result.status });
			}

			const status = result.entries.length > 0 ? 201 : result.skipped[0]?.errors ? 422 : 409;

			return NextResponse.json(
				{
					message: describeImport(result.entries),
					entries: result.entries,
					skipped: result.skipped,
				},
				{ status }
			);
		} catch (error) {
			console.error("Could not import the timetable:", error);
			return NextResponse.json(
				{ message: "Could not import the timetable. Please try again." },
				{ status: 500 }
			);
		}
	}

	try {
		const result = await saveTimetableSlot(viewer.institutionId, viewer, payload);

		if (!result.ok) {
			return NextResponse.json(
				{ message: result.message, errors: result.errors || null },
				{ status: result.status }
			);
		}

		return NextResponse.json({
			message: result.entry ? "Lesson saved." : "Lesson cleared.",
			entry: result.entry,
		});
	} catch (error) {
		console.error("Could not save the lesson:", error);
		return NextResponse.json(
			{ message: "Could not save the lesson. Please try again." },
			{ status: 500 }
		);
	}
}

function describeImport(entries) {
	if (entries.length === 0) {
		return "No lessons were saved.";
	}

	const parts = [entries.length === 1 ? "1 lesson saved." : `${entries.length} lessons saved.`];
	const withoutTeacher = entries.filter((entry) => !entry.teacherId).length;

	if (withoutTeacher > 0) {
		parts.push(
			withoutTeacher === 1
				? "1 of them has no teacher yet; set it on the timetable."
				: `${withoutTeacher} of them have no teacher yet; set them on the timetable.`
		);
	}

	return parts.join(" ");
}
