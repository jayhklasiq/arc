import { NextResponse } from "next/server";
import { getSessionUser } from "@/lib/server/auth";
import { getAttendanceForDate, saveAttendance } from "@/lib/server/attendance";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** Attendance belongs to one school, so only its staff may mark or read it. */
async function requireStaff() {
	const viewer = await getSessionUser().catch(() => null);

	if (!viewer) {
		return { response: NextResponse.json({ message: "Sign in to see attendance." }, { status: 401 }) };
	}

	if (!viewer.institutionId || !["admin", "teacher"].includes(viewer.role)) {
		return {
			response: NextResponse.json(
				{ message: "Only school staff can see attendance." },
				{ status: 403 }
			),
		};
	}

	return { viewer };
}

export async function GET(request) {
	const { viewer, response } = await requireStaff();

	if (response) return response;

	const date = new URL(request.url).searchParams.get("date") || "";

	try {
		const result = await getAttendanceForDate(viewer.institutionId, viewer, date);

		if (!result.ok) {
			return NextResponse.json({ message: result.message }, { status: result.status });
		}

		return NextResponse.json({ date: result.date, records: result.records });
	} catch (error) {
		console.error("Could not read attendance:", error);
		return NextResponse.json({ message: "Could not read attendance." }, { status: 500 });
	}
}

export async function POST(request) {
	const { viewer, response } = await requireStaff();

	if (response) return response;

	let payload;

	try {
		payload = await request.json();
	} catch (_error) {
		return NextResponse.json({ message: "Request body must be valid JSON." }, { status: 400 });
	}

	try {
		const result = await saveAttendance(viewer.institutionId, viewer, payload);

		if (!result.ok) {
			return NextResponse.json(
				{ message: result.message, errors: result.errors || null },
				{ status: result.status }
			);
		}

		return NextResponse.json({
			message: "Attendance saved.",
			date: result.date,
			records: result.records,
		});
	} catch (error) {
		console.error("Could not save attendance:", error);
		return NextResponse.json(
			{ message: "Could not save attendance. Please try again." },
			{ status: 500 }
		);
	}
}
