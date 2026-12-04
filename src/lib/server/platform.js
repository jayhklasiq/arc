import { getDb } from "./store";

/**
 * The schools one platform admin onboarded, with each school's administrators.
 * Only data the platform view needs is returned.
 */
export async function listPlatformSchools(platformUserId) {
	const db = await getDb();

	const institutions = await db
		.collection("institutions")
		.find({ "onboardedBy.userId": platformUserId }, { projection: { _id: 0 } })
		.sort({ createdAt: -1 })
		.toArray();

	if (institutions.length === 0) {
		return [];
	}

	const admins = await db
		.collection("users")
		.find(
			{ role: "admin", institutionId: { $in: institutions.map((institution) => institution.id) } },
			{ projection: { _id: 0 } }
		)
		.toArray();

	return institutions.map((institution) => ({
		id: institution.id,
		name: institution.name,
		emailDomain: institution.emailDomain,
		createdAt: institution.createdAt,
		onboardedBy: institution.onboardedBy || null,
		admins: admins
			.filter((admin) => admin.institutionId === institution.id)
			.map((admin) => ({
				id: admin.id,
				name: admin.name,
				phone: admin.phone,
				email: admin.email,
				personalEmail: admin.personalEmail,
				onboardingStatus: admin.onboardingStatus,
				createdAt: admin.createdAt,
			})),
	}));
}
