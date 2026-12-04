import { NextResponse } from "next/server";
import { validateDemoRequest } from "@/lib/validation/demo";
import { getDb } from "@/lib/server/store";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(request) {
	let payload;

	try {
		payload = await request.json();
	} catch (_error) {
		return NextResponse.json({ message: "Request body must be valid JSON." }, { status: 400 });
	}

	const { errors, values } = validateDemoRequest(payload);

	if (Object.keys(errors).length > 0) {
		return NextResponse.json({ message: "Please fix the highlighted fields.", errors }, { status: 422 });
	}

	try {
		const record = {
			id: crypto.randomUUID(),
			...values,
			status: "requested",
			createdAt: new Date().toISOString(),
		};

		const db = await getDb();
		await db.collection("demoRequests").insertOne({ ...record });

		return NextResponse.json(
			{
				message: `Thanks ${values.fullName.split(" ")[0]} — we'll email ${values.email} within one business day to confirm your demo.`,
				request: { id: record.id, status: record.status, createdAt: record.createdAt },
			},
			{ status: 201 }
		);
	} catch (error) {
		console.error("Could not save demo request:", error);
		return NextResponse.json(
			{ message: "Could not send your request. Please try again." },
			{ status: 500 }
		);
	}
}
