import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { dashboardPath, getSessionUser } from "@/lib/server/auth";
import { getPlatformSchool, schoolAnalytics } from "@/lib/server/platform";

export const dynamic = "force-dynamic";

const number = (value) => Number(value || 0).toLocaleString("en-GB");

const plural = (count, singular, pluralForm = `${singular}s`) =>
	`${number(count)} ${count === 1 ? singular : pluralForm}`;

const formatDate = (value) => {
	if (!value) return "Not recorded";

	const date = new Date(value);

	return Number.isNaN(date.getTime())
		? "Not recorded"
		: date.toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" });
};

const Stat = ({ label, value, note }) => (
	<div>
		<dt className="text-sm text-muted-foreground">{label}</dt>
		<dd className="mt-1 text-2xl font-semibold tracking-tight text-foreground">
			{value}
			{note && <span className="mt-1 block text-xs font-normal text-muted-foreground">{note}</span>}
		</dd>
	</div>
);

/** The rate as a figure, or a dash when that group has no marked days. */
const Rate = ({ group, unit }) => (
	<dd className="mt-1 text-2xl font-semibold tracking-tight text-foreground">
		{group.rate === null ? "—" : `${group.rate}%`}
		<span className="mt-1 block text-xs font-normal text-muted-foreground">
			{group.markedDays === 0
				? `No ${unit} marked this month`
				: `${plural(group.markedDays, "marked day")} this month`}
		</span>
	</dd>
);

function Section({ title, children }) {
	return (
		<section className="border-t border-border pt-8">
			<h2 className="text-sm font-medium text-muted-foreground">{title}</h2>
			{children}
		</section>
	);
}

export async function generateMetadata({ params }) {
	const { school: slug } = await params;
	const user = await getSessionUser();
	const school = user?.role === "platform-admin" ? await getPlatformSchool(user.id, slug) : null;

	return { title: `${school?.name || "School"} analytics - Arc Education` };
}

export default async function PlatformSchoolAnalyticsPage({ params }) {
	const user = await getSessionUser();

	if (!user) {
		redirect("/login");
	}

	if (user.role !== "platform-admin") {
		redirect(dashboardPath(user.role));
	}

	const { school: slug } = await params;
	const school = await getPlatformSchool(user.id, slug);

	if (!school) {
		notFound();
	}

	let analytics = null;
	let failed = false;

	try {
		analytics = await schoolAnalytics(school.id);
	} catch (error) {
		console.error(`Could not read the records of school ${school.id}:`, error);
		failed = true;
	}

	return (
		<main className="min-h-screen bg-background px-6 py-12 md:py-16">
			<div className="mx-auto w-full max-w-6xl">
				<Link
					href="/platform"
					className="inline-flex min-h-11 items-center text-sm text-muted-foreground underline-offset-4 hover:text-foreground hover:underline focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background focus-visible:outline-none"
				>
					Schools you onboarded
				</Link>

				<div className="mt-4 flex flex-wrap items-baseline justify-between gap-x-6 gap-y-1">
					<h1 className="text-3xl font-semibold tracking-tight text-foreground md:text-4xl">
						{school.name}
					</h1>
					<p className="text-sm text-muted-foreground">Onboarded {formatDate(school.createdAt)}</p>
				</div>
				<p className="mt-2 text-sm text-muted-foreground">
					All records @{school.emailDomain} holds, read on {formatDate(new Date())}.
				</p>

				{failed && (
					<p role="alert" className="mt-8 border-l-4 border-destructive bg-destructive/10 p-4 text-sm text-foreground">
						Could not read this school&apos;s records right now. Reload to try again.
					</p>
				)}

				{analytics && (
					<div className="mt-10 space-y-10">
						<Section title="Students">
							<dl className="mt-3 grid grid-cols-2 gap-x-8 gap-y-6 sm:grid-cols-4">
								<Stat
									label="Total"
									value={number(analytics.students.total)}
									note={`${number(analytics.students.active)} active`}
								/>
								<Stat label="Left" value={number(analytics.students.former)} note="former students" />
								<Stat
									label="Classes"
									value={number(analytics.students.classCount)}
									note="with students in them"
								/>
								<Stat
									label="Average class size"
									value={
										analytics.students.classCount === 0
											? "—"
											: number(
													Math.round(analytics.students.active / analytics.students.classCount)
												)
									}
									note="active students per class"
								/>
							</dl>

							{analytics.students.classes.length === 0 ? (
								<p className="mt-6 text-sm text-foreground">No students on record yet.</p>
							) : (
								<table className="mt-6 w-full text-sm">
									<caption className="sr-only">Students at {school.name} by class</caption>
									<thead>
										<tr className="border-b border-border">
											<th scope="col" className="py-2 text-left font-medium text-muted-foreground">
												Class
											</th>
											<th scope="col" className="py-2 text-right font-medium text-muted-foreground">
												Active
											</th>
											<th scope="col" className="py-2 text-right font-medium text-muted-foreground">
												Total
											</th>
										</tr>
									</thead>
									<tbody className="divide-y divide-border">
										{analytics.students.classes.map((entry) => (
											<tr key={entry.name}>
												<th scope="row" className="py-2 text-left font-normal text-foreground">
													{entry.name}
												</th>
												<td className="py-2 text-right tabular-nums text-foreground">
													{number(entry.active)}
												</td>
												<td className="py-2 text-right tabular-nums text-muted-foreground">
													{number(entry.total)}
												</td>
											</tr>
										))}
									</tbody>
								</table>
							)}
						</Section>

						<Section title="Staff">
							<dl className="mt-3 grid grid-cols-2 gap-x-8 gap-y-6 sm:grid-cols-4">
								<Stat
									label="Total"
									value={number(analytics.staff.total)}
									note={`${number(analytics.staff.active)} active`}
								/>
								<Stat label="Former" value={number(analytics.staff.former)} note="no longer teaching" />
								<Stat
									label="Classroom teachers"
									value={number(analytics.staff.classroomTeachers)}
									note="in charge of a class"
								/>
								<Stat
									label="Administrators"
									value={number(school.admins.length)}
									note="with dashboard access"
								/>
							</dl>
						</Section>

						<Section title="Timetable">
							<dl className="mt-3 grid grid-cols-2 gap-x-8 gap-y-6 sm:grid-cols-4">
								<Stat label="Lessons" value={number(analytics.timetable.lessons)} note="on the timetable" />
								<Stat label="Classes" value={number(analytics.timetable.classes)} note="timetabled" />
								<Stat label="Subjects" value={number(analytics.timetable.subjects)} note="timetabled" />
								<Stat
									label="Without a teacher"
									value={number(analytics.timetable.withoutTeacher)}
									note="lessons to assign"
								/>
							</dl>
						</Section>

						<Section title="Attendance this month">
							<dl className="mt-3 grid grid-cols-1 gap-x-8 gap-y-6 sm:grid-cols-3">
								<div>
									<dt className="text-sm text-muted-foreground">Teachers</dt>
									<Rate group={analytics.attendance.teachers} unit="teachers" />
								</div>
								<div>
									<dt className="text-sm text-muted-foreground">Students</dt>
									<Rate group={analytics.attendance.students} unit="students" />
								</div>
								<div>
									<dt className="text-sm text-muted-foreground">Last marked</dt>
									<dd className="mt-1 text-2xl font-semibold tracking-tight text-foreground">
										{analytics.attendance.lastMarked
											? formatDate(analytics.attendance.lastMarked)
											: "—"}
										<span className="mt-1 block text-xs font-normal text-muted-foreground">
											{analytics.attendance.lastMarked
												? "Most recent day on record"
												: "Nothing marked yet"}
										</span>
									</dd>
								</div>
							</dl>
						</Section>

						<Section title="Teaching content">
							<dl className="mt-3 grid grid-cols-2 gap-x-8 gap-y-6 sm:grid-cols-3">
								<Stat label="Syllabi" value={number(analytics.content.syllabi)} note="on file" />
								<Stat label="Lesson notes" value={number(analytics.content.lessonPlans)} note="on file" />
								<Stat
									label="Approved"
									value={number(analytics.content.approvedLessonPlans)}
									note="lesson notes signed off"
								/>
							</dl>
						</Section>
					</div>
				)}
			</div>
		</main>
	);
}
