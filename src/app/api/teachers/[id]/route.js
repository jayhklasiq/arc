import { NextResponse } from "next/server";
import { getSessionUser } from "@/lib/server/auth";
import { deleteTeacher, getTeacher, updateTeacher } from "@/lib/server/teachers";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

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

export async function GET(_request, { params }) {
	const { viewer, response } = await requireAdmin();

	if (response) return response;

	const { id } = await params;

	try {
		const teacher = await getTeacher(viewer.institutionId, id);

		if (!teacher) {
			return NextResponse.json({ message: "That teacher is not on this school's staff." }, { status: 404 });
		}

		return NextResponse.json({ teacher });
	} catch (error) {
		console.error("Could not read teacher:", error);
		return NextResponse.json({ message: "Could not read that teacher." }, { status: 500 });
	}
}

export async function PATCH(request, { params }) {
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
		const result = await updateTeacher(viewer.institutionId, id, payload);

		if (!result.ok) {
			return NextResponse.json(
				{ message: result.message, errors: result.errors || null },
				{ status: result.status }
			);
		}

		return NextResponse.json({ message: "Teacher profile updated.", teacher: result.teacher });
	} catch (error) {
		console.error("Could not update teacher:", error);
		return NextResponse.json(
			{ message: "Could not save that profile. Please try again." },
			{ status: 500 }
		);
	}
}

export async function DELETE(_request, { params }) {
	const { viewer, response } = await requireAdmin();

	if (response) return response;

	const { id } = await params;

	try {
		const result = await deleteTeacher(viewer.institutionId, id);

		if (!result.ok) {
			return NextResponse.json({ message: result.message }, { status: result.status });
		}

		return NextResponse.json({ message: "Teacher removed." });
	} catch (error) {
		console.error("Could not delete teacher:", error);
		return NextResponse.json(
			{ message: "Could not remove that teacher. Please try again." },
			{ status: 500 }
		);
	}
}
