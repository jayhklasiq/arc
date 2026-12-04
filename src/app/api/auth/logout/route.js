import { NextResponse } from "next/server";
import { endSession } from "@/lib/server/auth";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST() {
	try {
		await endSession();

		return NextResponse.json({ signedOut: true });
	} catch (error) {
		console.error("Could not end the session:", error);

		return NextResponse.json({ message: "Could not sign out right now." }, { status: 500 });
	}
}
