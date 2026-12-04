"use client";

import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import FormInput from "@/components/FormInput";
import { useAuth } from "@/contexts/AuthContext";
import { canonicalClass, classOptionsFor } from "@/lib/classes";
import { LESSON_DURATIONS, MAX_WEEK } from "@/lib/validation/lessonPlan";

const EMPTY = {
	title: "",
	subject: "",
	class: "",
	week: "",
	topic: "",
	duration: "",
	objectives: "",
	materials: "",
};

const STATUS_STYLES = {
	draft: "bg-muted text-muted-foreground",
	pending: "bg-primary/10 text-primary",
	approved: "bg-primary text-primary-foreground",
	rejected: "bg-destructive/10 text-destructive",
};

/**
 * Creates a lesson note, or edits the one at `planId`.
 *
 * An administrator's note is auto-assigned to the teacher in charge of the
 * class. A teacher picks the class they are planning for, and when a syllabus
 * exists for that class and subject its topic for the chosen week fills in.
 */
export default function LessonPlanForm({ planId = null }) {
	const router = useRouter();
	const { user } = useAuth();
	const editing = Boolean(planId);

	const [values, setValues] = useState(EMPTY);
	const [plan, setPlan] = useState(null);
	const [teachers, setTeachers] = useState([]);
	const [syllabi, setSyllabi] = useState([]);
	const [syllabus, setSyllabus] = useState(null);
	const [autofill, setAutofill] = useState(false);
	const [errors, setErrors] = useState({});
	const [notice, setNotice] = useState("");
	const [isLoading, setIsLoading] = useState(editing);
	const [busy, setBusy] = useState("");
	const [showReject, setShowReject] = useState(false);
	const [rejectionReason, setRejectionReason] = useState("");

	const isAdmin = user?.role === "admin";
	const isTeacher = user?.role === "teacher";

	useEffect(() => {
		let cancelled = false;

		async function loadStaff() {
			try {
				const res = await fetch("/api/teachers", { cache: "no-store" });
				const data = await res.json().catch(() => ({}));

				if (!cancelled && res.ok && Array.isArray(data.teachers)) {
					setTeachers(data.teachers);
				}
			} catch (error) {
				console.error("Could not load teachers:", error);
			}
		}

		async function loadSyllabi() {
			try {
				const res = await fetch("/api/syllabi", { cache: "no-store" });
				const data = await res.json().catch(() => ({}));

				if (!cancelled && res.ok && Array.isArray(data.syllabi)) {
					setSyllabi(data.syllabi);
				}
			} catch (error) {
				console.error("Could not load syllabi:", error);
			}
		}

		if (user) {
			loadStaff();
			loadSyllabi();
		}

		return () => {
			cancelled = true;
		};
	}, [user]);

	useEffect(() => {
		if (!planId) return;

		let cancelled = false;

		async function load() {
			try {
				const res = await fetch(`/api/lesson-plans/${planId}`, { cache: "no-store" });
				const data = await res.json().catch(() => ({}));
				const found = data.lessonPlan;

				if (cancelled) return;

				if (!res.ok || !found) {
					setNotice(data.message || "Could not load that lesson note.");
					return;
				}

				setPlan(found);
				setValues({
					title: found.title || "",
					subject: found.subject || "",
					class: canonicalClass(found.class),
					week: found.week ? String(found.week) : "",
					topic: found.topic || "",
					duration: found.duration || "",
					objectives: (found.objectives || []).join("\n"),
					materials: (found.materials || []).join("\n"),
				});
			} catch (error) {
				console.error("Could not load lesson note:", error);
				setNotice("Could not load that lesson note.");
			} finally {
				if (!cancelled) setIsLoading(false);
			}
		}

		load();

		return () => {
			cancelled = true;
		};
	}, [planId]);

	// A syllabus for the chosen class and subject is what makes autofill possible.
	useEffect(() => {
		const match =
			syllabi.find((entry) => entry.class === values.class && entry.subject === values.subject) || null;

		setSyllabus(match);
		setAutofill(Boolean(match));
	}, [syllabi, values.class, values.subject]);

	useEffect(() => {
		if (!syllabus) return;

		setValues((previous) => {
			const week = Math.min(Math.max(Number(previous.week) || 1, 1), syllabus.weeks);
			const topic = autofill ? syllabus.weekTopics[week - 1] || "" : previous.topic;

			if (String(week) === String(previous.week) && topic === previous.topic) {
				return previous;
			}

			return { ...previous, week: String(week), topic };
		});
	}, [syllabus, autofill]);

	useEffect(() => {
		if (!autofill || !syllabus || !values.week) return;

		const topic = syllabus.weekTopics[Number(values.week) - 1] || "";

		setValues((previous) => (previous.topic === topic ? previous : { ...previous, topic }));
	}, [autofill, syllabus, values.week]);

	const classes = useMemo(() => {
		const options = classOptionsFor(teachers);

		if (values.class && !options.includes(values.class)) {
			options.push(canonicalClass(values.class));
		}

		return options;
	}, [teachers, values.class]);

	const subjects = useMemo(() => {
		const options = teachers.flatMap((teacher) => teacher.subjectsTaught || []);

		if (values.subject) {
			options.push(values.subject);
		}

		return [...new Set(options)].sort();
	}, [teachers, values.subject]);

	const classTeacher = teachers.find(
			(teacher) =>
				teacher.classroomTeacher &&
				canonicalClass(teacher.assignedClass) === canonicalClass(values.class)
		) || null;
	const teacherInCharge = classTeacher?.name || plan?.teacher || "";
	const weekCount = syllabus ? syllabus.weeks : MAX_WEEK;

	const canEdit = () => {
		if (!editing) return true;
		if (!plan) return false;
		if (isAdmin) return true;

		return plan.teacherId === user?.id && ["draft", "rejected"].includes(plan.status);
	};

	const canSubmit = () =>
		editing &&
		isTeacher &&
		plan?.teacherId === user?.id &&
		["draft", "rejected"].includes(plan.status);

	const canReview = () => editing && isAdmin && plan?.status === "pending";

	const update = (event) => {
		const { name, value } = event.target;

		setValues((previous) => ({ ...previous, [name]: value }));

		if (errors[name]) {
			setErrors((previous) => ({ ...previous, [name]: "" }));
		}
	};

	const send = async (extra = {}) => {
		setBusy(extra.status || "save");
		setErrors({});
		setNotice("");

		try {
			const res = await fetch(editing ? `/api/lesson-plans/${planId}` : "/api/lesson-plans", {
				method: editing ? "PATCH" : "POST",
				headers: { "Content-Type": "application/json" },
				body: JSON.stringify({ ...values, ...extra }),
			});
			const data = await res.json().catch(() => ({}));

			if (!res.ok) {
				if (data.errors) setErrors(data.errors);

				setNotice(data.message || "Could not save the lesson note. Please try again.");
				return false;
			}

			router.push("/lesson-plans");
			return true;
		} catch (error) {
			console.error("Could not save lesson note:", error);
			setNotice("Could not save the lesson note. Please try again.");
			return false;
		} finally {
			setBusy("");
		}
	};

	const handleSubmit = async (event) => {
		event.preventDefault();

		if (!editing) {
			await send();
			return;
		}

		await send();
	};

	const handleReject = async () => {
		if (!rejectionReason.trim()) {
			setNotice("Give a short reason for sending this lesson note back.");
			return;
		}

		const done = await send({ status: "rejected", rejectionReason: rejectionReason.trim() });

		if (!done) setShowReject(false);
	};

	if (isLoading) {
		return (
			<div className="min-h-screen flex items-center justify-center">
				<div className="animate-spin rounded-full h-12 w-12 border-t-2 border-b-2 border-primary"></div>
			</div>
		);
	}

	if (editing && !plan) {
		return (
			<div className="mx-auto max-w-3xl rounded-lg border border-border bg-background p-10 text-center">
				<h1 className="text-2xl font-bold text-foreground">Lesson note not found</h1>
				<p className="mt-2 text-sm text-muted-foreground">
					{notice || "This lesson note was deleted, or it is not in this school."}
				</p>
				<button
					onClick={() => router.push("/lesson-plans")}
					className="mt-6 rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground hover:bg-primary-hover"
				>
					Back to lesson notes
				</button>
			</div>
		);
	}

	if (editing && plan && !canEdit()) {
		return (
			<div className="mx-auto max-w-3xl rounded-lg border border-border bg-background p-10 text-center">
				<h1 className="text-2xl font-bold text-foreground">You cannot edit this lesson note</h1>
				<p className="mt-2 text-sm text-muted-foreground">
					{plan.status === "approved" || plan.status === "pending"
						? `It is ${plan.status}, so only an administrator can change it.`
						: "It belongs to another teacher."}
				</p>
				<button
					onClick={() => router.push("/lesson-plans")}
					className="mt-6 rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground hover:bg-primary-hover"
				>
					Back to lesson notes
				</button>
			</div>
		);
	}

	const readOnly = editing && !canEdit();

	return (
		<div className="mx-auto max-w-4xl px-4 sm:px-6 lg:px-8">
			<div className="mb-8 flex flex-wrap items-center justify-between gap-4">
				<div className="flex items-center space-x-4">
					<button
						onClick={() => router.push("/lesson-plans")}
						className="rounded-md p-2 text-muted-foreground transition-colors hover:bg-background hover:text-foreground"
						aria-label="Back to lesson notes"
					>
						<svg className="h-5 w-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
							<path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M15 19l-7-7 7-7" />
						</svg>
					</button>
					<div>
						<h1 className="text-3xl font-bold text-foreground">
							{editing ? (isAdmin ? "Review lesson note" : "Edit lesson note") : "New lesson note"}
						</h1>
						<p className="mt-1 text-muted-foreground">
							{editing
								? "Update the plan for this class and week."
								: "Plan what you teach in one lesson, for one class."}
						</p>
					</div>
				</div>
				{editing && plan && (
					<span className={`inline-flex items-center rounded-full px-3 py-1 text-xs font-medium capitalize ${STATUS_STYLES[plan.status] || STATUS_STYLES.draft}`}>
						{plan.status}
					</span>
				)}
			</div>

			{notice && (
				<p role="alert" className="mb-4 rounded-md border border-destructive/30 bg-destructive/5 px-4 py-3 text-sm text-destructive">
					{notice}
				</p>
			)}

			{editing && plan && (plan.submittedDate || plan.approvedDate || plan.rejectedDate) && (
				<div className="mb-6 rounded-lg border border-border bg-muted/50 p-4 text-sm text-muted-foreground">
					<h3 className="mb-2 font-medium text-foreground">History</h3>
					<div className="space-y-1">
						{plan.submittedDate && <p>Submitted for approval on {plan.submittedDate}</p>}
						{plan.approvedDate && (
							<p>
								Approved by {plan.approvedBy || "an administrator"} on {plan.approvedDate}
							</p>
						)}
						{plan.rejectedDate && <p>Sent back on {plan.rejectedDate}</p>}
						{plan.rejectionReason && <p className="font-medium">Reason: {plan.rejectionReason}</p>}
					</div>
				</div>
			)}

			{canReview() && (
				<div className="mb-6 rounded-lg border border-primary/30 bg-primary/5 p-4">
					<h3 className="text-sm font-medium text-foreground">Waiting for your review</h3>
					<p className="mt-1 text-sm text-muted-foreground">
						Approve it, or send it back with a reason.
					</p>
					{showReject && (
						<div className="mt-3">
							<label htmlFor="rejection" className="mb-1 block text-sm font-medium text-foreground">
								Reason for sending it back
							</label>
							<textarea
								id="rejection"
								rows="3"
								value={rejectionReason}
								onChange={(event) => setRejectionReason(event.target.value)}
								className="w-full rounded-md border border-border bg-background px-3 py-2 text-sm text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
							/>
						</div>
					)}
					<div className="mt-3 flex flex-wrap gap-3">
						<button
							type="button"
							onClick={() => send({ status: "approved" })}
							disabled={Boolean(busy)}
							className="rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground hover:bg-primary-hover disabled:opacity-50"
						>
							{busy === "approved" ? "Approving…" : "Approve"}
						</button>
						<button
							type="button"
							onClick={() => (showReject ? handleReject() : setShowReject(true))}
							disabled={Boolean(busy)}
							className="rounded-md border border-destructive/40 px-4 py-2 text-sm font-medium text-destructive hover:bg-destructive/5 disabled:opacity-50"
						>
							{busy === "rejected" ? "Sending back…" : showReject ? "Send it back" : "Send back"}
						</button>
						{showReject && (
							<button
								type="button"
								onClick={() => {
									setShowReject(false);
									setRejectionReason("");
								}}
								className="rounded-md border border-border px-4 py-2 text-sm font-medium text-foreground hover:bg-muted"
							>
								Cancel
							</button>
						)}
					</div>
				</div>
			)}

			{!editing && (
				<div className="mb-6 rounded-lg border border-border bg-muted/40 p-4 text-sm text-muted-foreground">
					{isAdmin ? (
						<>
							<p className="font-medium text-foreground">Teacher in charge</p>
							{values.class ? (
								teacherInCharge ? (
									<p className="mt-1">
										{teacherInCharge} gets this lesson note automatically, because they are in charge of {values.class}.
									</p>
								) : (
									<p className="mt-1 text-destructive">
										No active teacher is in charge of {values.class} yet. Set that on the Teachers page first.
									</p>
								)
							) : (
								<p className="mt-1">Choose a class, and the teacher in charge of it gets the note automatically.</p>
							)}
						</>
					) : (
						<p>
							Pick the class you are planning for. If a syllabus exists for that class and subject, the topic for the week you choose fills in for you.
						</p>
					)}
				</div>
			)}

			<div className="overflow-hidden rounded-lg border border-border bg-background">
				<form onSubmit={handleSubmit} className="space-y-6 p-6" noValidate>
					<FormInput label="Title" name="title" value={values.title} onChange={update} error={errors.title} required placeholder="e.g. Adding fractions" disabled={readOnly} />

					<div className="grid grid-cols-1 gap-4 md:grid-cols-2">
						<div>
							<label htmlFor="subject" className="mb-1 block text-sm font-medium text-foreground">
								Subject <span className="text-destructive">*</span>
							</label>
							<select
								id="subject"
								name="subject"
								value={values.subject}
								onChange={update}
								disabled={readOnly}
								className="w-full rounded-md border border-border bg-background px-3 py-2 text-sm text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
							>
								<option value="">Select a subject</option>
								{subjects.map((subject) => (
									<option key={subject} value={subject}>
										{subject}
									</option>
								))}
							</select>
							{errors.subject && <p className="mt-1 text-sm text-destructive">{errors.subject}</p>}
						</div>

						<div>
							<label htmlFor="class" className="mb-1 block text-sm font-medium text-foreground">
								Class <span className="text-destructive">*</span>
							</label>
							<select
								id="class"
								name="class"
								value={values.class}
								onChange={update}
								disabled={readOnly}
								className="w-full rounded-md border border-border bg-background px-3 py-2 text-sm text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
							>
								<option value="">Select a class</option>
								{classes.map((className) => (
									<option key={className} value={className}>
										{className}
									</option>
								))}
							</select>
							{errors.class && <p className="mt-1 text-sm text-destructive">{errors.class}</p>}
						</div>
					</div>

					<div className="grid grid-cols-1 gap-4 md:grid-cols-2">
						<div>
							<label htmlFor="week" className="mb-1 block text-sm font-medium text-foreground">
								Week <span className="text-destructive">*</span>
							</label>
							<select
								id="week"
								name="week"
								value={values.week}
								onChange={update}
								disabled={readOnly}
								className="w-full rounded-md border border-border bg-background px-3 py-2 text-sm text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
							>
								<option value="">Select a week</option>
								{Array.from({ length: weekCount }, (_, index) => String(index + 1)).map((week) => (
									<option key={week} value={week}>
										Week {week}
									</option>
								))}
							</select>
							<p className="mt-1 text-xs text-muted-foreground">
								{syllabus ? `That syllabus covers ${syllabus.weeks} weeks.` : "Which week of the term this lesson falls in."}
							</p>
							{errors.week && <p className="mt-1 text-sm text-destructive">{errors.week}</p>}
						</div>

						<div>
							<label htmlFor="duration" className="mb-1 block text-sm font-medium text-foreground">
								Duration <span className="text-destructive">*</span>
							</label>
							<select
								id="duration"
								name="duration"
								value={values.duration}
								onChange={update}
								disabled={readOnly}
								className="w-full rounded-md border border-border bg-background px-3 py-2 text-sm text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
							>
								<option value="">Select a duration</option>
								{LESSON_DURATIONS.map((duration) => (
									<option key={duration} value={duration}>
										{duration}
									</option>
								))}
								{values.duration && !LESSON_DURATIONS.includes(values.duration) && (
									<option value={values.duration}>{values.duration}</option>
								)}
							</select>
							{errors.duration && <p className="mt-1 text-sm text-destructive">{errors.duration}</p>}
						</div>
					</div>

					<div>
						<label htmlFor="topic" className="mb-1 block text-sm font-medium text-foreground">
							Topic for the week
						</label>
						<input
							id="topic"
							name="topic"
							value={values.topic}
							onChange={update}
							disabled={readOnly || (autofill && Boolean(syllabus))}
							placeholder="The topic taught this week"
							className="w-full rounded-md border border-border bg-background px-3 py-2 text-sm text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-70"
						/>
						<label className="mt-2 flex items-center gap-2 text-sm text-foreground">
							<input
								type="checkbox"
								checked={autofill}
								onChange={(event) => setAutofill(event.target.checked)}
								disabled={!syllabus || readOnly}
							/>
							Fill the topic in from the syllabus
						</label>
						<p className="mt-1 text-xs text-muted-foreground">
							{syllabus
								? `Using "${syllabus.title}" — its topic for week ${values.week || 1} fills in automatically.`
								: "No syllabus matches this class and subject yet, so type the topic yourself."}
						</p>
						{errors.topic && <p className="mt-1 text-sm text-destructive">{errors.topic}</p>}
					</div>

					<div>
						<label htmlFor="objectives" className="mb-1 block text-sm font-medium text-foreground">
							Learning objectives
						</label>
						<textarea
							id="objectives"
							name="objectives"
							rows="4"
							value={values.objectives}
							onChange={update}
							disabled={readOnly}
							placeholder="One objective per line…"
							className="w-full rounded-md border border-border bg-background px-3 py-2 text-sm text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
						/>
						<p className="mt-1 text-xs text-muted-foreground">One objective per line</p>
						{errors.objectives && <p className="mt-1 text-sm text-destructive">{errors.objectives}</p>}
					</div>

					<div>
						<label htmlFor="materials" className="mb-1 block text-sm font-medium text-foreground">
							Materials and resources
						</label>
						<textarea
							id="materials"
							name="materials"
							rows="4"
							value={values.materials}
							onChange={update}
							disabled={readOnly}
							placeholder="One material per line…"
							className="w-full rounded-md border border-border bg-background px-3 py-2 text-sm text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
						/>
						<p className="mt-1 text-xs text-muted-foreground">One material per line</p>
						{errors.materials && <p className="mt-1 text-sm text-destructive">{errors.materials}</p>}
					</div>

					<div className="flex flex-wrap justify-end gap-3 border-t border-border pt-6">
						<button
							type="button"
							onClick={() => router.push("/lesson-plans")}
							className="rounded-md border border-border px-6 py-2 text-sm font-medium text-foreground transition-colors hover:bg-muted"
						>
							Cancel
						</button>
						{canEdit() && (
							<button
								type="submit"
								disabled={Boolean(busy)}
								className="rounded-md bg-primary px-6 py-2 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary-hover disabled:cursor-not-allowed disabled:opacity-50"
							>
								{busy === "save" ? "Saving…" : editing ? "Save changes" : "Create lesson note"}
							</button>
						)}
						{canSubmit() && (
							<button
								type="button"
								onClick={() => send({ status: "pending" })}
								disabled={Boolean(busy)}
								className="rounded-md border border-border px-6 py-2 text-sm font-medium text-foreground transition-colors hover:bg-muted disabled:opacity-50"
							>
								{busy === "pending" ? "Submitting…" : "Submit for approval"}
							</button>
						)}
					</div>
				</form>
			</div>
		</div>
	);
}
