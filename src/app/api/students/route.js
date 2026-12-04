import { NextResponse } from "next/server";
import { getSessionUser } from "@/lib/server/auth";
import { createStudent, listStudents } from "@/lib/server/students";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// One request covers both the CSV import (many) and any future single add.
const MAX_STUDENTS_PER_REQUEST = 500;

/** Students belong to one school, so only its staff may read them. */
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

export async function GET() {
	const { viewer, response } = await requireStaff();

	if (response) return response;

	try {
		const students = await listStudents(viewer.institutionId, viewer);
		return NextResponse.json({ students });
	} catch (error) {
		console.error("Could not read students:", error);
		return NextResponse.json({ message: "Could not read your students." }, { status: 500 });
	}
}

export async function POST(request) {
	const { viewer, response } = await requireStaff();

	if (response) return response;

	// Adding students is the administrator's job or a classroom teacher's.
	if (viewer.role !== "admin" && !viewer.classroomTeacher) {
		return NextResponse.json(
			{ message: "Only a school administrator or a classroom teacher can add students." },
			{ status: 403 }
		);
	}

	let payload;

	try {
		payload = await request.json();
	} catch (_error) {
		return NextResponse.json({ message: "Request body must be valid JSON." }, { status: 400 });
	}

	const rows = Array.isArray(payload?.students) ? payload.students : null;

	if (!rows || rows.length === 0) {
		return NextResponse.json({ message: "Send at least one student." }, { status: 422 });
	}

	if (rows.length > MAX_STUDENTS_PER_REQUEST) {
		return NextResponse.json(
			{ message: `Add up to ${MAX_STUDENTS_PER_REQUEST} students at a time.` },
			{ status: 422 }
		);
	}

	try {
		const created = [];
		const skipped = [];

		for (const [index, row] of rows.entries()) {
			const result = await createStudent(viewer.institutionId, row);

			if (result.ok) {
				created.push(result.student);
				continue;
			}

			const name = [row?.firstName, row?.lastName].filter(Boolean).join(" ").trim();

			skipped.push({
				index,
				name: name || `Row ${index + 2}`,
				message: result.message,
				errors: result.errors || null,
			});
		}

		const status = created.length > 0 ? 201 : skipped[0]?.errors ? 422 : 409;

		return NextResponse.json(
			{
				message: describe(created.length, skipped.length),
				created: created.map((student) => ({
					id: student.id,
					name: student.name,
					class: student.class,
					studentStatus: student.studentStatus,
				})),
				skipped,
			},
			{ status }
		);
	} catch (error) {
		console.error("Could not add students:", error);
		return NextResponse.json(
			{ message: "Could not add the student. Please try again." },
			{ status: 500 }
		);
	}
}

function describe(created, skipped) {
	if (created === 0) {
		return skipped === 1 ? "That student was not added." : "No students were added.";
	}

	const parts = [created === 1 ? "1 student added." : `${created} students added.`];

	if (skipped > 0) {
		parts.push(`${skipped} ${skipped === 1 ? "row was" : "rows were"} skipped.`);
	}

	return parts.join(" ");
}
