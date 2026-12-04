import { NextResponse } from "next/server";
import { getSessionUser } from "@/lib/server/auth";
import { createLessonPlan, listLessonPlans } from "@/lib/server/lessonPlans";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** Signed-in staff read lesson notes; both administrators and teachers add them. */
async function requireStaff() {
	const viewer = await getSessionUser().catch(() => null);

	if (!viewer) {
		return {
			response: NextResponse.json({ message: "Sign in to read lesson notes." }, { status: 401 }),
		};
	}

	if (!viewer.institutionId) {
		return {
			response: NextResponse.json(
				{ message: "Only school accounts have lesson notes." },
				{ status: 403 }
			),
		};
	}

	if (viewer.role !== "admin" && viewer.role !== "teacher") {
		return {
			response: NextResponse.json(
				{ message: "Only staff can change lesson notes." },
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
		return NextResponse.json({ lessonPlans: await listLessonPlans(viewer.institutionId) });
	} catch (error) {
		console.error("Could not read lesson notes:", error);
		return NextResponse.json({ message: "Could not read lesson notes." }, { status: 500 });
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
		const result = await createLessonPlan(viewer.institutionId, viewer, payload);

		if (!result.ok) {
			return NextResponse.json(
				{ message: result.message, errors: result.errors || null },
				{ status: result.status }
			);
		}

		return NextResponse.json({ message: "Lesson note added.", lessonPlan: result.lessonPlan }, { status: 201 });
	} catch (error) {
		console.error("Could not add lesson note:", error);
		return NextResponse.json(
			{ message: "Could not add the lesson note. Please try again." },
			{ status: 500 }
		);
	}
}
