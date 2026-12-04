// Pure aggregation behind the school analytics page. The page passes in the
// teachers it fetched from the API and the students and attendance records this
// browser holds, so nothing here touches React, fetch or storage.

const DAYS_SHOWN = 7;

/** The zeros the page renders before its data arrives. */
export const EMPTY_ANALYTICS = {
	totalStudents: 0,
	activeStudents: 0,
	graduatedStudents: 0,
	transferredStudents: 0,
	withdrawnStudents: 0,
	averageStudentAge: 0,
	studentsPerClass: {},
	totalTeachers: 0,
	activeTeachers: 0,
	retiredTeachers: 0,
	resignedTeachers: 0,
	averageTeacherAge: 0,
	subjectDistribution: {},
	teacherAttendanceHistory: [],
	studentAttendanceHistory: [],
	bestAttendanceDay: null,
	worstAttendanceDay: null,
	staffTurnover: 0,
	studentRetention: 0,
};

const countWhere = (people, predicate) => people.filter(predicate).length;

const averageAge = (people) => {
	const ages = people
		.map((person) => Number(person.age))
		.filter((age) => Number.isFinite(age) && age > 0);

	return ages.length > 0
		? Math.round(ages.reduce((total, age) => total + age, 0) / ages.length)
		: 0;
};

const share = (part, whole) => (whole > 0 ? Math.round((part / whole) * 100) : 0);

const subjectsOf = (teacher) => {
	if (Array.isArray(teacher.subjectsTaught)) return teacher.subjectsTaught;

	return typeof teacher.subjectsTaught === "string" ? teacher.subjectsTaught.split(",") : [];
};

/** One entry per date, oldest first: who was marked and who was in. */
const attendanceDays = (bucket = {}) =>
	Object.entries(bucket)
		.map(([date, records]) => {
			const statuses = Object.values(records || {});
			const present = statuses.filter(
				(status) => status === "present" || status === "late"
			).length;

			return {
				date,
				present,
				total: statuses.length,
				attendanceRate: share(present, statuses.length),
			};
		})
		.sort((a, b) => a.date.localeCompare(b.date));

/** Teacher and student records merged per date, so a day is counted once. */
const attendanceByDate = (attendance = {}) => {
	const days = new Map();

	for (const bucket of [attendance.teachers, attendance.students]) {
		for (const [date, records] of Object.entries(bucket || {})) {
			const statuses = Object.values(records || {});
			const day = days.get(date) || { date, present: 0, total: 0 };

			day.present += statuses.filter(
				(status) => status === "present" || status === "late"
			).length;
			day.total += statuses.length;
			days.set(date, day);
		}
	}

	return [...days.values()]
		.filter((day) => day.total > 0)
		.sort((a, b) => a.date.localeCompare(b.date));
};

const bestAndWorstDays = (days) => {
	let best = null;
	let worst = null;

	for (const day of days) {
		const rate = share(day.present, day.total);

		if (!best || rate > share(best.present, best.total)) best = day;
		if (!worst || rate < share(worst.present, worst.total)) worst = day;
	}

	return {
		bestAttendanceDay: best?.date ?? null,
		worstAttendanceDay: worst?.date ?? null,
	};
};

/** Every figure the analytics page shows, from the records it has. */
export function buildSchoolAnalytics({ teachers = [], students = [], attendance = {} } = {}) {
	const activeTeachers = countWhere(teachers, (t) => t.employmentStatus === "active");
	const retiredTeachers = countWhere(teachers, (t) => t.employmentStatus === "retired");
	const resignedTeachers = countWhere(teachers, (t) => t.employmentStatus === "resigned");

	const activeStudents = countWhere(students, (s) => s.studentStatus === "active");
	const graduatedStudents = countWhere(students, (s) => s.studentStatus === "graduated");
	const transferredStudents = countWhere(students, (s) => s.studentStatus === "transferred");
	const withdrawnStudents = countWhere(students, (s) => s.studentStatus === "withdrawn");

	const studentsPerClass = {};

	for (const student of students) {
		if (student.studentStatus !== "active") continue;

		const className = String(student.class || "").trim();

		if (className) studentsPerClass[className] = (studentsPerClass[className] || 0) + 1;
	}

	const subjectDistribution = {};

	for (const teacher of teachers) {
		if (teacher.employmentStatus !== "active") continue;

		for (const entry of subjectsOf(teacher)) {
			const subject = entry.trim();

			if (subject) subjectDistribution[subject] = (subjectDistribution[subject] || 0) + 1;
		}
	}

	return {
		totalStudents: students.length,
		activeStudents,
		graduatedStudents,
		transferredStudents,
		withdrawnStudents,
		averageStudentAge: averageAge(students),
		studentsPerClass,
		totalTeachers: teachers.length,
		activeTeachers,
		retiredTeachers,
		resignedTeachers,
		averageTeacherAge: averageAge(teachers),
		subjectDistribution,
		teacherAttendanceHistory: attendanceDays(attendance.teachers).slice(-DAYS_SHOWN),
		studentAttendanceHistory: attendanceDays(attendance.students).slice(-DAYS_SHOWN),
		...bestAndWorstDays(attendanceByDate(attendance)),
		staffTurnover: share(retiredTeachers + resignedTeachers, teachers.length),
		studentRetention: share(activeStudents + graduatedStudents, students.length),
	};
}
