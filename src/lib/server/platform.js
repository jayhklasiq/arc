import { canonicalClass, classOptionsFor } from "@/lib/classes";
import { getDb } from "./store";

// A school counts as running while its records say so; older rows have no
// status field and were all active when they were written.
const ACTIVE = "active";

/** A stable URL segment for a school name: "Ijgs Intl." becomes "ijgs-intl". */
export function schoolSlug(name) {
	return String(name || "")
		.toLowerCase()
		.replace(/[^a-z0-9]+/g, "-")
		.replace(/^-+|-+$/g, "");
}

/** The month a rate is measured over: the calendar month in progress. */
function currentMonth() {
	const now = new Date();
	const month = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}`;

	return { from: `${month}-01`, to: `${month}-31` };
}

/**
 * The attendance rate for one group: every marked day counts the people present
 * or late against the active headcount, and the days are averaged. A day where
 * more people were marked than are active is capped at 100%.
 */
function monthlyRate(days, activeCount) {
	if (!activeCount || days.size === 0) {
		return { rate: null, markedDays: days.size };
	}

	let total = 0;

	for (const present of days.values()) {
		total += Math.min(1, present / activeCount);
	}

	return { rate: Math.round((total / days.size) * 100), markedDays: days.size };
}

/** The administrator fields the platform view reads, without their credentials. */
const ADMIN_FIELDS = {
	_id: 0,
	id: 1,
	institutionId: 1,
	name: 1,
	phone: 1,
	email: 1,
	personalEmail: 1,
	onboardingStatus: 1,
	createdAt: 1,
};

const schoolIdentity = (institution, admins) => ({
	id: institution.id,
	name: institution.name,
	slug: schoolSlug(institution.name),
	emailDomain: institution.emailDomain,
	createdAt: institution.createdAt,
	admins: admins.map((admin) => ({
		id: admin.id,
		name: admin.name,
		phone: admin.phone,
		email: admin.email,
		personalEmail: admin.personalEmail,
		onboardingStatus: admin.onboardingStatus,
		createdAt: admin.createdAt,
	})),
});

/**
 * The schools one platform admin onboarded, with each school's administrators.
 * The schools' records are read separately, on the school's own analytics page.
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
			{
				role: "admin",
				institutionId: { $in: institutions.map((institution) => institution.id) },
			},
			{ projection: ADMIN_FIELDS }
		)
		.toArray();

	return institutions.map((institution) =>
		schoolIdentity(
			institution,
			admins.filter((admin) => admin.institutionId === institution.id)
		)
	);
}

/**
 * One of the platform admin's schools by its URL segment, or null when that
 * admin did not onboard a school with that name.
 */
export async function getPlatformSchool(platformUserId, slug) {
	const db = await getDb();

	const institutions = await db
		.collection("institutions")
		.find({ "onboardedBy.userId": platformUserId }, { projection: { _id: 0 } })
		.toArray();

	const institution = institutions.find((entry) => schoolSlug(entry.name) === slug);

	if (!institution) {
		return null;
	}

	const admins = await db
		.collection("users")
		.find({ role: "admin", institutionId: institution.id }, { projection: ADMIN_FIELDS })
		.toArray();

	return schoolIdentity(institution, admins);
}

/**
 * Everything the platform view knows about one school's records: its students,
 * staff, timetable, this month's attendance and its teaching content.
 */
export async function schoolAnalytics(institutionId) {
	const db = await getDb();
	const month = currentMonth();

	const [staffRow, studentRows, timetableRow, attendanceRows, syllabi, lessonPlans] =
		await Promise.all([
			db
				.collection("users")
				.aggregate([
					{ $match: { institutionId, role: "teacher" } },
					{
						$group: {
							_id: null,
							total: { $sum: 1 },
							active: {
								$sum: {
									$cond: [
										{ $eq: [{ $ifNull: ["$employmentStatus", ACTIVE] }, ACTIVE] },
										1,
										0,
									],
								},
							},
							classroomTeachers: {
								$sum: { $cond: [{ $ifNull: ["$classroomTeacher", false] }, 1, 0] },
							},
						},
					},
				])
				.toArray(),
			db
				.collection("students")
				.aggregate([
					{ $match: { institutionId } },
					{
						$group: {
							_id: {
								studentClass: { $ifNull: ["$class", ""] },
								status: { $ifNull: ["$studentStatus", ACTIVE] },
							},
							count: { $sum: 1 },
						},
					},
				])
				.toArray(),
			db
				.collection("timetables")
				.aggregate([
					{ $match: { institutionId } },
					{
						$group: {
							_id: null,
							lessons: { $sum: 1 },
							classes: { $addToSet: "$class" },
							subjects: { $addToSet: "$subject" },
							withoutTeacher: {
								$sum: { $cond: [{ $eq: [{ $ifNull: ["$teacherId", ""] }, ""] }, 1, 0] },
							},
						},
					},
				])
				.toArray(),
			db
				.collection("attendance")
				.find(
					{ institutionId, date: { $gte: month.from, $lte: month.to } },
					{ projection: { _id: 0, personType: 1, date: 1, status: 1 } }
				)
				.toArray(),
			db.collection("syllabi").countDocuments({ institutionId }),
			db
				.collection("lessonPlans")
				.aggregate([
					{ $match: { institutionId } },
					{
						$group: {
							_id: null,
							total: { $sum: 1 },
							approved: {
								$sum: { $cond: [{ $eq: [{ $ifNull: ["$status", ""] }, "approved"] }, 1, 0] },
							},
						},
					},
				])
				.toArray(),
		]);

	const analytics = {
		students: { total: 0, active: 0, former: 0, classes: [], classCount: 0 },
		staff: { total: 0, active: 0, former: 0, classroomTeachers: 0 },
		timetable: { lessons: 0, classes: 0, subjects: 0, withoutTeacher: 0 },
		attendance: {
			teachers: { rate: null, markedDays: 0 },
			students: { rate: null, markedDays: 0 },
			lastMarked: null,
		},
		content: { syllabi: 0, lessonPlans: 0, approvedLessonPlans: 0 },
	};

	// Students, grouped into the classes the school runs. The grouping key is the
	// canonical class, because "JHS 2" and "Junior high school (JHS) 2" are the
	// same class and the class list is built from canonical names.
	const classes = new Map();

	for (const row of studentRows) {
		const total = row.count;
		const active = row._id.status === ACTIVE ? row.count : 0;

		analytics.students.total += total;
		analytics.students.active += active;
		analytics.students.former += total - active;

		const name = canonicalClass(row._id.studentClass);

		if (!name) continue;

		const entry = classes.get(name) || { name, active: 0, total: 0 };
		entry.active += active;
		entry.total += total;
		classes.set(name, entry);
	}

	// The default classes come first, in teaching order; any other class the
	// school uses follows, alphabetically.
	analytics.students.classes = classOptionsFor(
		[...classes.keys()].map((name) => ({ assignedClass: name }))
	)
		.map((name) => classes.get(name))
		.filter(Boolean);
	analytics.students.classCount = analytics.students.classes.length;

	const staff = staffRow[0];

	if (staff) {
		analytics.staff = {
			total: staff.total,
			active: staff.active,
			former: staff.total - staff.active,
			classroomTeachers: staff.classroomTeachers,
		};
	}

	const timetable = timetableRow[0];

	if (timetable) {
		analytics.timetable = {
			lessons: timetable.lessons,
			classes: timetable.classes.filter(Boolean).length,
			subjects: timetable.subjects.filter(Boolean).length,
			withoutTeacher: timetable.withoutTeacher,
		};
	}

	// Attendance for this month, per group, keyed by date with the number present
	// or late that day.
	const teacherDays = new Map();
	const studentDays = new Map();

	for (const row of attendanceRows) {
		if (row.status !== "present" && row.status !== "late") continue;

		const days = row.personType === "teacher" ? teacherDays : studentDays;
		days.set(row.date, (days.get(row.date) || 0) + 1);
	}

	analytics.attendance.teachers = monthlyRate(teacherDays, analytics.staff.active);
	analytics.attendance.students = monthlyRate(studentDays, analytics.students.active);

	const markedDates = [...teacherDays.keys(), ...studentDays.keys()].sort();

	analytics.attendance.lastMarked = markedDates.at(-1) || null;

	analytics.content = {
		syllabi,
		lessonPlans: lessonPlans[0]?.total || 0,
		approvedLessonPlans: lessonPlans[0]?.approved || 0,
	};

	return analytics;
}
