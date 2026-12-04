import { NextResponse } from "next/server";
import { getSessionUser } from "@/lib/server/auth";
import { canSeeStudent, deleteStudent, getStudent, updateStudent } from "@/lib/server/students";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** School staff may read a student and correct their profile. */
async function requireStaff() {
	const viewer = await getSessionUser().catch(() => null);

	if (!viewer) {
		return { response: NextResponse.json({ message: "Sign in to see students." }, { status: 401 }) };
	}

	if (!viewer.institutionId || !["admin", "teacher"].includes(viewer.role)) {
		return {
			response: NextResponse.json(
				{ message: "Only school staff can see students." },
				{ status: 403 }
			),
		};
	}

	return { viewer };
}

/** Removing a student finishes their record, so only the administrator may. */
async function requireAdmin() {
	const { viewer, response } = await requireStaff();

	if (response) return { response };

	if (viewer.role !== "admin") {
		return {
			response: NextResponse.json(
				{ message: "Only a school administrator can remove students." },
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
		const student = await getStudent(viewer.institutionId, id, viewer);

		if (!student) {
			return NextResponse.json({ message: "That student is not at this school." }, { status: 404 });
		}

		return NextResponse.json({ student });
	} catch (error) {
		console.error("Could not read student:", error);
		return NextResponse.json({ message: "Could not read that student." }, { status: 500 });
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
		// A teacher can only correct the students they are allowed to see.
		if (viewer.role === "teacher") {
			const visible = await getStudent(viewer.institutionId, id, viewer);

			if (!visible || !canSeeStudent(viewer, visible)) {
				return NextResponse.json(
					{ message: "That student is not in your class or subjects." },
					{ status: 404 }
				);
			}
		}

		const result = await updateStudent(viewer.institutionId, id, payload);

		if (!result.ok) {
			return NextResponse.json(
				{ message: result.message, errors: result.errors || null },
				{ status: result.status }
			);
		}

		return NextResponse.json({ message: "Student profile updated.", student: result.student });
	} catch (error) {
		console.error("Could not update student:", error);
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
		const result = await deleteStudent(viewer.institutionId, id);

		if (!result.ok) {
			return NextResponse.json({ message: result.message }, { status: result.status });
		}

		return NextResponse.json({ message: "Student removed." });
	} catch (error) {
		console.error("Could not delete student:", error);
		return NextResponse.json(
			{ message: "Could not remove that student. Please try again." },
			{ status: 500 }
		);
	}
}
