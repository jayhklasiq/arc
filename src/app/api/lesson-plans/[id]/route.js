import { NextResponse } from "next/server";
import { getSessionUser } from "@/lib/server/auth";
import { deleteLessonPlan, getLessonPlan, updateLessonPlan } from "@/lib/server/lessonPlans";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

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

export async function GET(_request, { params }) {
	const { viewer, response } = await requireStaff();

	if (response) return response;

	const { id } = await params;

	try {
		const lessonPlan = await getLessonPlan(viewer.institutionId, id);

		if (!lessonPlan) {
			return NextResponse.json({ message: "That lesson note is not in this school." }, { status: 404 });
		}

		return NextResponse.json({ lessonPlan });
	} catch (error) {
		console.error("Could not read lesson note:", error);
		return NextResponse.json({ message: "Could not read that lesson note." }, { status: 500 });
	}
}

export async function PATCH(request, { params }) {
	const { viewer, response } = await requireStaff();

	if (response) return response;

	const { id } = await params;

	let payload;

	try {
		payload = await request.json();
	} catch (_error) {
		return NextResponse.json({ message: "Request body must be valid JSON." }, { status: 400 });
	}

	try {
		const result = await updateLessonPlan(viewer.institutionId, viewer, id, payload);

		if (!result.ok) {
			return NextResponse.json(
				{ message: result.message, errors: result.errors || null },
				{ status: result.status }
			);
		}

		return NextResponse.json({ message: "Lesson note updated.", lessonPlan: result.lessonPlan });
	} catch (error) {
		console.error("Could not update lesson note:", error);
		return NextResponse.json(
			{ message: "Could not save that lesson note. Please try again." },
			{ status: 500 }
		);
	}
}

export async function DELETE(_request, { params }) {
	const { viewer, response } = await requireStaff();

	if (response) return response;

	const { id } = await params;

	try {
		const result = await deleteLessonPlan(viewer.institutionId, viewer, id);

		if (!result.ok) {
			return NextResponse.json({ message: result.message }, { status: result.status });
		}

		return NextResponse.json({ message: "Lesson note deleted." });
	} catch (error) {
		console.error("Could not delete lesson note:", error);
		return NextResponse.json(
			{ message: "Could not delete that lesson note. Please try again." },
			{ status: 500 }
		);
	}
}
