import { NextResponse } from "next/server";
import { getSessionUser } from "@/lib/server/auth";
import { appointClassroomTeacher, relieveClassroomTeacher } from "@/lib/server/teachers";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** Classroom duty is the administrator's call, like the rest of the staff list. */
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

export async function POST(request, { params }) {
	const { viewer, response } = await requireAdmin();

	if (response) return response;

	const { id } = await params;

	let payload;

	try {
		payload = await request.json();
	} catch (_error) {
		return NextResponse.json({ message: "Request body must be valid JSON." }, { status: 400 });
	}

	try {
		const result = await appointClassroomTeacher(viewer.institutionId, id, payload?.class);

		if (!result.ok) {
			return NextResponse.json({ message: result.message }, { status: result.status });
		}

		return NextResponse.json({
			message: `${result.teacher.name} is now the classroom teacher for ${result.teacher.assignedClass}.`,
			teacher: result.teacher,
		});
	} catch (error) {
		console.error("Could not appoint classroom teacher:", error);
		return NextResponse.json(
			{ message: "Could not appoint that teacher. Please try again." },
			{ status: 500 }
		);
	}
}

export async function DELETE(_request, { params }) {
	const { viewer, response } = await requireAdmin();

	if (response) return response;

	const { id } = await params;

	try {
		const result = await relieveClassroomTeacher(viewer.institutionId, id);

		if (!result.ok) {
			return NextResponse.json({ message: result.message }, { status: result.status });
		}

		return NextResponse.json({
			message: `${result.teacher.name} is no longer a classroom teacher.`,
			teacher: result.teacher,
		});
	} catch (error) {
		console.error("Could not relieve classroom teacher:", error);
		return NextResponse.json(
			{ message: "Could not relieve that teacher. Please try again." },
			{ status: 500 }
		);
	}
}
