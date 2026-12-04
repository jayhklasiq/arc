import { NextResponse } from "next/server";
import { dashboardPath, startSession, verifyCode, verifyLink } from "@/lib/server/auth";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** Follows the token in a sign-in link. */
export async function GET(request) {
	try {
		const token = request.nextUrl.searchParams.get("token") || "";
		const result = await verifyLink(token);

		if (!result.ok) {
			return NextResponse.redirect(new URL("/login?error=link", request.url));
		}

		await startSession(result.user);

		return NextResponse.redirect(new URL(dashboardPath(result.user.role), request.url));
	} catch (error) {
		console.error("Link sign-in failed:", error);
		return NextResponse.redirect(new URL("/login?error=link", request.url));
	}
}

/** Verifies the 6-character code typed on the sign-in page. */
export async function POST(request) {
	let payload;

	try {
		payload = await request.json();
	} catch (_error) {
		return NextResponse.json({ message: "Request body must be valid JSON." }, { status: 400 });
	}

	try {
		const result = await verifyCode(payload.email, payload.code);

		if (!result.ok) {
			return NextResponse.json({ message: result.message }, { status: result.status });
		}

		const user = await startSession(result.user);

		return NextResponse.json({ user, redirectTo: dashboardPath(user.role) });
	} catch (error) {
		console.error("Code sign-in failed:", error);
		return NextResponse.json(
			{ message: "Could not sign you in right now. Please try again." },
			{ status: 500 }
		);
	}
}
