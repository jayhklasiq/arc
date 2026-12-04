import { NextResponse } from "next/server";
import { getSessionUser } from "@/lib/server/auth";
import { deleteSyllabus, getSyllabus, updateSyllabus } from "@/lib/server/syllabi";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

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

export async function GET(_request, { params }) {
	const { viewer, response } = await requireViewer();

	if (response) return response;

	const { id } = await params;

	try {
		const syllabus = await getSyllabus(viewer.institutionId, id);

		if (!syllabus) {
			return NextResponse.json({ message: "That syllabus is not in this school." }, { status: 404 });
		}

		return NextResponse.json({ syllabus });
	} catch (error) {
		console.error("Could not read syllabus:", error);
		return NextResponse.json({ message: "Could not read that syllabus." }, { status: 500 });
	}
}

export async function PATCH(request, { params }) {
	const { viewer, response } = await requireViewer({ write: true });

	if (response) return response;

	const { id } = await params;

	let payload;

	try {
		payload = await request.json();
	} catch (_error) {
		return NextResponse.json({ message: "Request body must be valid JSON." }, { status: 400 });
	}

	try {
		const result = await updateSyllabus(viewer.institutionId, id, payload);

		if (!result.ok) {
			return NextResponse.json(
				{ message: result.message, errors: result.errors || null },
				{ status: result.status }
			);
		}

		return NextResponse.json({ message: "Syllabus updated.", syllabus: result.syllabus });
	} catch (error) {
		console.error("Could not update syllabus:", error);
		return NextResponse.json(
			{ message: "Could not save that syllabus. Please try again." },
			{ status: 500 }
		);
	}
}

export async function DELETE(_request, { params }) {
	const { viewer, response } = await requireViewer({ write: true });

	if (response) return response;

	const { id } = await params;

	try {
		const result = await deleteSyllabus(viewer.institutionId, id);

		if (!result.ok) {
			return NextResponse.json({ message: result.message }, { status: result.status });
		}

		return NextResponse.json({ message: "Syllabus deleted." });
	} catch (error) {
		console.error("Could not delete syllabus:", error);
		return NextResponse.json(
			{ message: "Could not delete that syllabus. Please try again." },
			{ status: 500 }
		);
	}
}
