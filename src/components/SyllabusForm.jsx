"use client";

import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import FormInput from "@/components/FormInput";
import { canonicalClass, classOptionsFor } from "@/lib/classes";
import { DEFAULT_WEEKS, MAX_WEEKS, SYLLABUS_TERMS, cleanWeeks } from "@/lib/validation/syllabus";

const resizeTopics = (topics, weeks) =>
	Array.from({ length: weeks }, (_, index) => topics[index] || "");

const EMPTY = {
	title: "",
	subject: "",
	class: "",
	term: "Term 1",
	weeks: String(DEFAULT_WEEKS),
	weekTopics: resizeTopics([], DEFAULT_WEEKS),
	description: "",
	learningOutcomes: "",
	resources: "",
};

/** Creates a syllabus, or edits the one at `syllabusId`. */
export default function SyllabusForm({ syllabusId = null }) {
	const router = useRouter();
	const editing = Boolean(syllabusId);

	const [values, setValues] = useState(EMPTY);
	const [errors, setErrors] = useState({});
	const [notice, setNotice] = useState("");
	const [isLoading, setIsLoading] = useState(editing);
	const [isSaving, setIsSaving] = useState(false);
	const [teachers, setTeachers] = useState([]);

	useEffect(() => {
		let cancelled = false;

		async function loadTeachers() {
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

		loadTeachers();

		return () => {
			cancelled = true;
		};
	}, []);

	useEffect(() => {
		if (!syllabusId) return;

		async function load() {
			try {
				const res = await fetch(`/api/syllabi/${syllabusId}`, { cache: "no-store" });
				const data = await res.json().catch(() => ({}));
				const found = data.syllabus;

				if (!res.ok || !found) {
					setNotice(data.message || "Could not load that syllabus.");
					return;
				}

				const weeks = found.weeks || DEFAULT_WEEKS;

				setValues({
					title: found.title || "",
					subject: found.subject || "",
					class: canonicalClass(found.class),
					term: found.term || "Term 1",
					weeks: String(weeks),
					weekTopics: resizeTopics(found.weekTopics || found.topics || [], weeks),
					description: found.description || "",
					learningOutcomes: (found.learningOutcomes || []).join("\n"),
					resources: (found.resources || []).join("\n"),
				});
			} catch (error) {
				console.error("Could not load syllabus:", error);
				setNotice("Could not load that syllabus.");
			} finally {
				setIsLoading(false);
			}
		}

		load();
	}, [syllabusId]);

	const classes = useMemo(() => {
		const options = classOptionsFor(teachers);

		if (values.class && !options.includes(values.class)) {
			options.push(canonicalClass(values.class));
		}

		return options;
	}, [teachers, values.class]);

	const update = (event) => {
		const { name, value } = event.target;

		setValues((previous) => ({ ...previous, [name]: value }));

		if (errors[name]) {
			setErrors((previous) => ({ ...previous, [name]: "" }));
		}
	};

	const updateWeeks = (event) => {
		const weeks = cleanWeeks(event.target.value) || 1;

		setValues((previous) => ({
			...previous,
			weeks: String(weeks),
			weekTopics: resizeTopics(previous.weekTopics, weeks),
		}));

		if (errors.weeks) {
			setErrors((previous) => ({ ...previous, weeks: "" }));
		}
	};

	const updateTopic = (index, topic) => {
		setValues((previous) => {
			const weekTopics = [...previous.weekTopics];

			weekTopics[index] = topic;

			return { ...previous, weekTopics };
		});
	};

	const handleSubmit = async (event) => {
		event.preventDefault();

		setIsSaving(true);
		setErrors({});
		setNotice("");

		try {
			const res = await fetch(editing ? `/api/syllabi/${syllabusId}` : "/api/syllabi", {
				method: editing ? "PATCH" : "POST",
				headers: { "Content-Type": "application/json" },
				body: JSON.stringify(values),
			});
			const data = await res.json().catch(() => ({}));

			if (!res.ok) {
				if (data.errors) setErrors(data.errors);

				setNotice(data.message || "Could not save the syllabus. Please try again.");
				return;
			}

			router.push("/syllabus");
		} catch (error) {
			console.error("Could not save syllabus:", error);
			setNotice("Could not save the syllabus. Please try again.");
		} finally {
			setIsSaving(false);
		}
	};

	if (isLoading) {
		return (
			<div className="min-h-screen flex items-center justify-center">
				<div className="animate-spin rounded-full h-12 w-12 border-t-2 border-b-2 border-primary"></div>
			</div>
		);
	}

	return (
		<div className="mx-auto max-w-4xl px-4 sm:px-6 lg:px-8">
			<div className="mb-8 flex items-center space-x-4">
				<button
					onClick={() => router.push("/syllabus")}
					className="rounded-md p-2 text-muted-foreground transition-colors hover:bg-background hover:text-foreground"
					aria-label="Back to syllabi"
				>
					<svg className="h-5 w-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
						<path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M15 19l-7-7 7-7" />
					</svg>
				</button>
				<div>
					<h1 className="text-3xl font-bold text-foreground">
						{editing ? "Edit syllabus" : "Add new syllabus"}
					</h1>
					<p className="mt-1 text-muted-foreground">
						{editing ? "Update the plan for this class and term." : "Plan a class's topics week by week for one term."}
					</p>
				</div>
			</div>

			{notice && (
				<p role="alert" className="mb-4 rounded-md border border-destructive/30 bg-destructive/5 px-4 py-3 text-sm text-destructive">
					{notice}
				</p>
			)}

			<div className="overflow-hidden rounded-lg border border-border bg-background">
				<form onSubmit={handleSubmit} className="space-y-6 p-6" noValidate>
					<FormInput label="Title" name="title" value={values.title} onChange={update} error={errors.title} required placeholder="e.g. Primary 4 Mathematics — Term 1" />

					<div className="grid grid-cols-1 gap-4 md:grid-cols-2">
						<FormInput label="Subject" name="subject" value={values.subject} onChange={update} error={errors.subject} required placeholder="e.g. Mathematics" />
						<div>
							<label htmlFor="term" className="mb-1 block text-sm font-medium text-foreground">
								Term <span className="text-destructive">*</span>
							</label>
							<select
								id="term"
								name="term"
								value={values.term}
								onChange={update}
								className="w-full rounded-md border border-border bg-background px-3 py-2 text-sm text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
							>
								{SYLLABUS_TERMS.map((term) => (
									<option key={term} value={term}>
										{term}
									</option>
								))}
							</select>
							{errors.term && <p className="mt-1 text-sm text-destructive">{errors.term}</p>}
						</div>
					</div>

					<div className="grid grid-cols-1 gap-4 md:grid-cols-2">
						<div>
							<label htmlFor="class" className="mb-1 block text-sm font-medium text-foreground">
								Class <span className="text-destructive">*</span>
							</label>
							<select
								id="class"
								name="class"
								value={values.class}
								onChange={update}
								className="w-full rounded-md border border-border bg-background px-3 py-2 text-sm text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
							>
								<option value="">Select a class</option>
								{classes.map((className) => (
									<option key={className} value={className}>
										{className}
									</option>
								))}
							</select>
							<p className="mt-1 text-xs text-muted-foreground">
								The class this syllabus is taught to.
							</p>
							{errors.class && <p className="mt-1 text-sm text-destructive">{errors.class}</p>}
						</div>
						<div>
							<label htmlFor="weeks" className="mb-1 block text-sm font-medium text-foreground">
								Weeks <span className="text-destructive">*</span>
							</label>
							<select
								id="weeks"
								name="weeks"
								value={values.weeks}
								onChange={updateWeeks}
								className="w-full rounded-md border border-border bg-background px-3 py-2 text-sm text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
							>
								{Array.from({ length: MAX_WEEKS }, (_, index) => String(index + 1)).map((weeks) => (
									<option key={weeks} value={weeks}>
										{weeks} {weeks === "1" ? "week" : "weeks"}
									</option>
								))}
							</select>
							<p className="mt-1 text-xs text-muted-foreground">
								How many weeks this term's syllabus covers.
							</p>
							{errors.weeks && <p className="mt-1 text-sm text-destructive">{errors.weeks}</p>}
						</div>
					</div>

					<div>
						<div className="mb-3 flex flex-wrap items-baseline justify-between gap-2">
							<h2 className="text-sm font-medium text-foreground">Topics by week</h2>
							<p className="text-xs text-muted-foreground">
								One topic per week, from week 1 to week {values.weeks}
							</p>
						</div>
						<div className="grid grid-cols-1 gap-4 md:grid-cols-2">
							{values.weekTopics.map((topic, index) => (
								<div key={index}>
									<label htmlFor={`week-${index + 1}`} className="mb-1 block text-sm font-medium text-foreground">
										Week {index + 1}
									</label>
									<input
										id={`week-${index + 1}`}
										value={topic}
										onChange={(event) => updateTopic(index, event.target.value)}
										placeholder="Topic taught this week"
										className="w-full rounded-md border border-border bg-background px-3 py-2 text-sm text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
									/>
								</div>
							))}
						</div>
						{errors.weekTopics && <p className="mt-2 text-sm text-destructive">{errors.weekTopics}</p>}
					</div>

					<div>
						<label htmlFor="description" className="mb-1 block text-sm font-medium text-foreground">
							Description
						</label>
						<textarea
							id="description"
							name="description"
							rows="3"
							value={values.description}
							onChange={update}
							placeholder="What this term covers, in a sentence or two."
							className="w-full rounded-md border border-border bg-background px-3 py-2 text-sm text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
						/>
						{errors.description && <p className="mt-1 text-sm text-destructive">{errors.description}</p>}
					</div>

					{[
						["learningOutcomes", "Learning outcomes", "One outcome per line", errors.learningOutcomes],
						["resources", "Resources", "One resource per line", errors.resources],
					].map(([name, label, hint, error]) => (
						<div key={name}>
							<label htmlFor={name} className="mb-1 block text-sm font-medium text-foreground">
								{label}
							</label>
							<textarea
								id={name}
								name={name}
								rows="4"
								value={values[name]}
								onChange={update}
								placeholder={`${hint}…`}
								className="w-full rounded-md border border-border bg-background px-3 py-2 text-sm text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
							/>
							<p className="mt-1 text-xs text-muted-foreground">{hint}</p>
							{error && <p className="mt-1 text-sm text-destructive">{error}</p>}
						</div>
					))}

					<div className="flex justify-end space-x-4 border-t border-border pt-6">
						<button
							type="button"
							onClick={() => router.push("/syllabus")}
							className="rounded-md border border-border px-6 py-2 text-sm font-medium text-foreground transition-colors hover:bg-muted"
						>
							Cancel
						</button>
						<button
							type="submit"
							disabled={isSaving}
							className="rounded-md bg-primary px-6 py-2 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary-hover disabled:cursor-not-allowed disabled:opacity-50"
						>
							{isSaving ? "Saving…" : editing ? "Save changes" : "Add syllabus"}
						</button>
					</div>
				</form>
			</div>
		</div>
	);
}
