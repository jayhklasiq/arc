import { NextResponse } from "next/server";
import { getSessionUser } from "@/lib/server/auth";
import { getAttendanceHistory } from "@/lib/server/attendance";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * Every recorded date. An administrator reads the whole school; a teacher or
 * student reads only their own record, so the shape stays the same for all.
 */
export async function GET() {
	const viewer = await getSessionUser().catch(() => null);

	if (!viewer) {
		return NextResponse.json({ message: "Sign in to see attendance." }, { status: 401 });
	}

	if (!viewer.institutionId) {
		return NextResponse.json(
			{ message: "Only school accounts have attendance." },
			{ status: 403 }
		);
	}

	try {
		return NextResponse.json(await getAttendanceHistory(viewer.institutionId, viewer));
	} catch (error) {
		console.error("Could not read attendance history:", error);
		return NextResponse.json({ message: "Could not read attendance." }, { status: 500 });
	}
}
