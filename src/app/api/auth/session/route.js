import { NextResponse } from "next/server";
import { getSessionUser } from "@/lib/server/auth";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
	try {
		const user = await getSessionUser();

		return NextResponse.json({ user }, { headers: { "Cache-Control": "no-store" } });
	} catch (error) {
		console.error("Could not read the session:", error);

		return NextResponse.json({ user: null }, { headers: { "Cache-Control": "no-store" } });
	}
}
