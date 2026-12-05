import { NextResponse } from "next/server";
import { validateOnboardingPayload } from "@/lib/validation/onboarding";
import { listInstitutions, onboardSchool } from "@/lib/server/onboarding";
import { getSessionUser, requestSignIn } from "@/lib/server/auth";
import { isMailConfigured, sendSignInEmail } from "@/lib/server/mail";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(request) {
	let payload;

	try {
		payload = await request.json();
	} catch (_error) {
		return NextResponse.json({ message: "Request body must be valid JSON." }, { status: 400 });
	}

	const { errors, values } = validateOnboardingPayload(payload);

	if (Object.keys(errors).length > 0) {
		return NextResponse.json(
			{ message: "Please fix the highlighted fields.", errors },
			{ status: 422 }
		);
	}

	try {
		// When a platform admin is signed in, the school is credited to them.
		const viewer = await getSessionUser().catch(() => null);
		const onboardedBy =
			viewer && viewer.role === "platform-admin"
				? { userId: viewer.id, name: viewer.name, email: viewer.email }
				: null;

		const result = await onboardSchool(values, { onboardedBy });

		if (!result.ok) {
			return NextResponse.json({ message: result.message }, { status: result.status });
		}

		const access = await inviteAdmin(request, result);

		return NextResponse.json(
			{
				message: `${result.institution.name} has been onboarded.`,
				institution: result.institution,
				admin: {
					id: result.admin.id,
					institutionId: result.admin.institutionId,
					firstName: result.admin.firstName,
					lastName: result.admin.lastName,
					name: result.admin.name,
					email: result.admin.email,
					personalEmail: result.admin.personalEmail,
					phone: result.admin.phone,
					role: result.admin.role,
					createdAt: result.admin.createdAt,
				},
				access,
			},
			{ status: 201 }
		);
	} catch (error) {
		console.error("Onboarding failed:", error);
		return NextResponse.json(
			{ message: "Could not complete onboarding. Please try again." },
			{ status: 500 }
		);
	}
}

/**
 * Emails the new admin a sign-in link and code. One challenge is sent to both
 * addresses, so the link and code are the same in each and either grants access.
 */
async function inviteAdmin(request, result) {
	const access = {
		recipients: [...new Set([result.admin.personalEmail, result.admin.email])].map((email) => ({
			email,
			delivered: false,
		})),
		delivered: false,
		configured: isMailConfigured(),
	};

	try {
		const challenge = await requestSignIn(result.admin.email);

		if (!challenge.prepared) {
			return access;
		}

		const origin = process.env.APP_ORIGIN || request.nextUrl.origin;
		const link = `${origin}/api/auth/verify?token=${challenge.linkToken}`;

		for (const recipient of access.recipients) {
			const sent = await sendSignInEmail({
				to: recipient.email,
				name: result.admin.name,
				link,
				code: challenge.code,
			});
			recipient.delivered = sent.delivered;
		}

		access.delivered = access.recipients.every((recipient) => recipient.delivered);
	} catch (error) {
		// The school exists either way; the admin can request a new link at sign-in.
		console.error("Could not email school access:", error);
	}

	return access;
}

export async function GET() {
	try {
		const institutions = await listInstitutions();
		return NextResponse.json({ institutions });
	} catch (error) {
		console.error("Could not read institutions:", error);
		return NextResponse.json({ message: "Could not read institutions." }, { status: 500 });
	}
}
