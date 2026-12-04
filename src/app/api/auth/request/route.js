import { NextResponse } from "next/server";
import { isValidEmail } from "@/lib/validation/onboarding";
import { requestSignIn } from "@/lib/server/auth";
import { sendSignInEmail } from "@/lib/server/mail";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// The same answer for every address, so the endpoint cannot be used to find out
// which emails belong to an account.
const GENERIC_MESSAGE =
	"If that email belongs to a school account, a sign-in link and a 6-character code are on the way.";

export async function POST(request) {
	let payload;

	try {
		payload = await request.json();
	} catch (_error) {
		return NextResponse.json({ message: "Request body must be valid JSON." }, { status: 400 });
	}

	const email = typeof payload.email === "string" ? payload.email.trim().toLowerCase() : "";

	if (!isValidEmail(email)) {
		return NextResponse.json({ message: "Enter a valid email address." }, { status: 422 });
	}

	try {
		const challenge = await requestSignIn(email);

		if (challenge.prepared) {
			const origin = process.env.APP_ORIGIN || request.nextUrl.origin;
			const link = `${origin}/api/auth/verify?token=${challenge.linkToken}`;

			// The code goes to the address that was typed, so a personal email
			// receives it when that is what the admin signs in with.
			await sendSignInEmail({
				to: email,
				name: challenge.user.name,
				link,
				code: challenge.code,
			});
		}

		return NextResponse.json({ message: GENERIC_MESSAGE });
	} catch (error) {
		console.error("Sign-in request failed:", error);
		return NextResponse.json(
			{ message: "Could not send a sign-in link right now. Please try again." },
			{ status: 500 }
		);
	}
}
