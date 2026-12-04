import { NextResponse } from "next/server";
import { getSessionUser } from "@/lib/server/auth";
import { createSyllabus, listSyllabi } from "@/lib/server/syllabi";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** Signed-in staff can read; only the school's administrator writes. */
async function requireViewer({ write = false } = {}) {
	const viewer = await getSessionUser().catch(() => null);

	if (!viewer) {
		return { response: NextResponse.json({ message: "Sign in to read syllabi." }, { status: 401 }) };
	}

	if (!viewer.institutionId) {
		return {
			response: NextResponse.json({ message: "Only school accounts have syllabi." }, { status: 403 }),
		};
	}

	if (write && viewer.role !== "admin") {
		return {
			response: NextResponse.json(
				{ message: "Only a school administrator can change syllabi." },
				{ status: 403 }
			),
		};
	}

	return { viewer };
}

export async function GET() {
	const { viewer, response } = await requireViewer();

	if (response) return response;

	try {
		return NextResponse.json({ syllabi: await listSyllabi(viewer.institutionId) });
	} catch (error) {
		console.error("Could not read syllabi:", error);
		return NextResponse.json({ message: "Could not read syllabi." }, { status: 500 });
	}
}

export async function POST(request) {
	const { viewer, response } = await requireViewer({ write: true });

	if (response) return response;

	let payload;

	try {
		payload = await request.json();
	} catch (_error) {
		return NextResponse.json({ message: "Request body must be valid JSON." }, { status: 400 });
	}

	try {
		const result = await createSyllabus(viewer.institutionId, viewer, payload);

		if (!result.ok) {
			return NextResponse.json(
				{ message: result.message, errors: result.errors || null },
				{ status: result.status }
			);
		}

		return NextResponse.json({ message: "Syllabus added.", syllabus: result.syllabus }, { status: 201 });
	} catch (error) {
		console.error("Could not add syllabus:", error);
		return NextResponse.json(
			{ message: "Could not add the syllabus. Please try again." },
			{ status: 500 }
		);
	}
}
