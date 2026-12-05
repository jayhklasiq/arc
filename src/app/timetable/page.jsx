"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import ProtectedRoute from "@/components/ProtectedRoute";
import Sidebar from "@/components/Sidebar";
import ImportModal from "@/components/ImportModal";
import { useAuth } from "@/contexts/AuthContext";
import { canonicalClass, classOptionsFor } from "@/lib/classes";
import { SCHOOL_DAY_LABEL, TIMETABLE_DAYS, TIMETABLE_SLOTS, subjectKey } from "@/lib/timetable";
import { timetableFromImportRow } from "@/lib/validation/timetable";

const LESSON_SLOTS = TIMETABLE_SLOTS.filter((slot) => slot.kind === "lesson");
const slotById = (id) => TIMETABLE_SLOTS.find((slot) => slot.id === id);
const classKey = (value) => canonicalClass(value).toLowerCase();

const fieldClass =
	"w-full rounded-md border border-border bg-background px-3 py-2 text-sm text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring";

function TimetableContent() {
	const { user } = useAuth();
	const isAdmin = user?.role === "admin";

	const [entries, setEntries] = useState([]);
	const [teachers, setTeachers] = useState([]);
	const [isLoading, setIsLoading] = useState(true);
	const [loadError, setLoadError] = useState("");
	const [notice, setNotice] = useState("");
	const [selectedClass, setSelectedClass] = useState("");
	const [editing, setEditing] = useState(null);
	const [isImportOpen, setIsImportOpen] = useState(false);
	const [isSaving, setIsSaving] = useState(false);

	const loadTimetable = useCallback(async () => {
		try {
			const res = await fetch("/api/timetables", { cache: "no-store" });
			const data = await res.json().catch(() => ({}));

			if (!res.ok) throw new Error(data.message || "Could not load the timetable.");

			setEntries(Array.isArray(data.entries) ? data.entries : []);
			setLoadError("");
		} catch (error) {
			console.error("Could not load the timetable:", error);
			setLoadError(error.message);
		} finally {
			setIsLoading(false);
		}
	}, []);

	useEffect(() => {
		if (user) loadTimetable();
	}, [user, loadTimetable]);

	// The teacher picker and the subject suggestions need the staff list, which
	// only the administrator may read.
	useEffect(() => {
		if (!isAdmin) return undefined;

		let cancelled = false;

		(async () => {
			try {
				const res = await fetch("/api/teachers", { cache: "no-store" });
				const data = await res.json().catch(() => ({}));

				if (!cancelled && res.ok && Array.isArray(data.teachers)) setTeachers(data.teachers);
			} catch (error) {
				console.error("Could not read teachers:", error);
			}
		})();

		return () => {
			cancelled = true;
		};
	}, [isAdmin]);

	const classOptions = useMemo(
		() => classOptionsFor([...teachers, ...entries.map((entry) => ({ assignedClass: entry.class }))]),
		[teachers, entries]
	);

	// Keep a class chosen: the teacher's own class when they have one, else the first.
	useEffect(() => {
		if (classOptions.length === 0) return;

		const current = classOptions.find((name) => classKey(name) === classKey(selectedClass));

		if (current) return;

		const own = user?.classroomTeacher ? canonicalClass(user.assignedClass || "") : "";
		const preferred = classOptions.find((name) => classKey(name) === classKey(own));

		setSelectedClass(preferred || classOptions[0]);
	}, [classOptions, selectedClass, user]);

	const classEntries = useMemo(
		() => entries.filter((entry) => classKey(entry.class) === classKey(selectedClass)),
		[entries, selectedClass]
	);

	const subjectSuggestions = useMemo(
		() =>
			[
				...new Set([
					...teachers.flatMap((teacher) => teacher.subjectsTaught || []),
					...entries.map((entry) => entry.subject),
				]),
			]
				.filter(Boolean)
				.sort((left, right) => left.localeCompare(right)),
		[teachers, entries]
	);

	// The teacher picker only offers the staff who teach the chosen subject, so
	// a lesson cannot be saved with a teacher who does not teach it.
	const editorTeachers = useMemo(() => {
		const key = subjectKey(editing?.subject || "");

		if (!key) return teachers;

		return teachers.filter((teacher) =>
			(teacher.subjectsTaught || []).some((subject) => subjectKey(subject) === key)
		);
	}, [teachers, editing?.subject]);

	const selectedTeacher = useMemo(
		() => teachers.find((teacher) => teacher.id === editing?.teacherId) || null,
		[teachers, editing?.teacherId]
	);

	// The subjects the selected teacher offers, normalised to a de-duplicated
	// list. Empty when the teacher has no recorded subjects.
	const teacherSubjects = useMemo(
		() => (selectedTeacher?.subjectsTaught || []).filter(Boolean),
		[selectedTeacher]
	);

	// Picking the teacher first works the other way round: the subject
	// suggestions narrow to the subjects that teacher offers.
	const subjectOptions = useMemo(() => {
		if (teacherSubjects.length === 0) return subjectSuggestions;

		return [...new Set(teacherSubjects)].sort((left, right) => left.localeCompare(right));
	}, [teacherSubjects, subjectSuggestions]);

	const entryFor = (day, slot) => classEntries.find((entry) => entry.day === day && entry.slot === slot);
	const editingEntry = editing ? entryFor(editing.day, editing.slot) : null;

	const startEditing = (day, slot, entry) => {
		if (!isAdmin) return;

		// The picker lists only teachers who teach the subject, so a lesson whose
		// teacher no longer teaches it starts at "No teacher".
		const teacher = teachers.find((staff) => staff.id === entry?.teacherId);
		const kept = teacher
			? (teacher.subjectsTaught || []).some(
					(subject) => subjectKey(subject) === subjectKey(entry?.subject || "")
				)
			: false;

		setNotice("");
		setEditing({
			day,
			slot,
			subject: entry?.subject || "",
			teacherId: kept ? entry.teacherId : "",
			room: entry?.room || "",
		});
	};

	const saveSlot = async (subject) => {
		if (!editing || !selectedClass) return;

		setIsSaving(true);
		setNotice("");

		try {
			const res = await fetch("/api/timetables", {
				method: "PUT",
				headers: { "Content-Type": "application/json" },
				body: JSON.stringify({
					class: selectedClass,
					day: editing.day,
					slot: editing.slot,
					subject,
					teacherId: editing.teacherId,
					room: editing.room,
				}),
			});
			const data = await res.json().catch(() => ({}));

			if (!res.ok) {
				setNotice(data.message || "Could not save that lesson.");
				return;
			}

			const saved = { day: editing.day, slot: editing.slot, class: classKey(selectedClass) };

			setEntries((previous) => [
				...previous.filter(
					(entry) =>
						!(entry.day === saved.day && entry.slot === saved.slot && classKey(entry.class) === saved.class)
				),
				...(data.entry ? [data.entry] : []),
			]);
			setEditing(null);
		} catch (error) {
			console.error("Could not save the lesson:", error);
			setNotice("Could not save that lesson.");
		} finally {
			setIsSaving(false);
		}
	};

	// The import saves a whole school's timetable at once, so it reports the rows
	// it could not save and leaves the rest of the page as it was.
	const handleImport = async (rows) => {
		const res = await fetch("/api/timetables", {
			method: "PUT",
			headers: { "Content-Type": "application/json" },
			body: JSON.stringify({ entries: rows.map(timetableFromImportRow) }),
		});
		const data = await res.json().catch(() => ({}));

		if (!res.ok && !data.entries?.length) {
			throw new Error(data.message || "Could not import the file. Please try again.");
		}

		const skipped = data.skipped?.length ?? 0;
		const detail = skipped
			? ` ${data.skipped.map((row) => `${row.name}: ${row.message}`).join(" ")}`
			: "";

		setNotice(`${data.message}${detail}`);
		await loadTimetable();

		return data;
	};

	// Escape closes the editor, as a dialog should.
	useEffect(() => {
		if (!editing) return undefined;

		const onKeyDown = (event) => {
			if (event.key === "Escape" && !isSaving) setEditing(null);
		};

		window.addEventListener("keydown", onKeyDown);

		return () => window.removeEventListener("keydown", onKeyDown);
	}, [editing, isSaving]);

	const renderCell = (day, slot) => {
		const entry = entryFor(day, slot.id);

		if (!isAdmin) {
			return (
				<td key={day} className="border-l border-border px-3 py-2 align-top">
					{entry ? (
						<>
							<p className="text-sm font-medium text-foreground">{entry.subject}</p>
							{entry.teacherName && (
								<p className="mt-0.5 text-xs text-muted-foreground">{entry.teacherName}</p>
							)}
							{entry.room && <p className="mt-0.5 text-xs text-muted-foreground">{entry.room}</p>}
						</>
					) : (
																<p className="text-sm text-muted-foreground">—</p>
					)}
				</td>
			);
		}

		return (
			<td key={day} className="border-l border-border p-1.5 align-top">
				<button
					type="button"
					onClick={() => startEditing(day, slot.id, entry)}
					className="flex min-h-[64px] w-full flex-col items-start rounded-md px-2.5 py-2 text-left transition-colors hover:bg-muted/70 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
				>
					{entry ? (
						<>
							<span className="text-sm font-medium text-foreground">{entry.subject}</span>
							{entry.teacherName && (
								<span className="mt-0.5 text-xs text-muted-foreground">{entry.teacherName}</span>
							)}
							{entry.room && (
								<span className="mt-0.5 text-xs text-muted-foreground">{entry.room}</span>
							)}
						</>
					) : (
						<span className="text-sm text-muted-foreground">Add lesson</span>
					)}
				</button>
			</td>
		);
	};

	if (isLoading) {
		return (
			<div className="min-h-screen flex items-center justify-center bg-muted">
				<div className="animate-spin rounded-full h-12 w-12 border-t-2 border-b-2 border-primary"></div>
			</div>
		);
	}

	return (
		<div className="min-h-screen bg-muted">
			<div className="flex">
				<Sidebar />

				<main className="flex-1 p-6 md:ml-64">
					<div className="mb-8 flex flex-wrap items-end justify-between gap-4">
						<div>
							<h1 className="text-3xl font-bold text-foreground">School timetable</h1>
							<p className="mt-1 text-muted-foreground">
								{isAdmin
									? "Set every class's week. Only administrators can edit the timetable."
									: "The lessons for your class and the subjects you teach."}
							</p>
						</div>

						{classOptions.length > 0 && (
							<div className="flex flex-wrap items-end gap-3">
								<div className="w-full sm:w-64">
									<label htmlFor="timetable-class" className="mb-1 block text-sm font-medium text-foreground">
										Class
									</label>
									<select
										id="timetable-class"
										value={selectedClass}
										onChange={(event) => {
											setSelectedClass(event.target.value);
											setEditing(null);
										}}
										className={fieldClass}
									>
										{classOptions.map((name) => (
											<option key={name} value={name}>
												{name}
											</option>
										))}
									</select>
								</div>

								{isAdmin && (
									<button
										type="button"
										onClick={() => setIsImportOpen(true)}
										className="rounded-md border border-border bg-background px-4 py-2 text-sm font-medium text-foreground transition-colors hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
									>
										Import timetable
									</button>
								)}
							</div>
						)}
					</div>

					{loadError && (
						<div className="mb-6 rounded-md border border-destructive/30 bg-destructive/5 px-4 py-3 text-sm text-destructive">
							<p role="alert">{loadError}</p>
							<button
								type="button"
								onClick={() => {
									setIsLoading(true);
									loadTimetable();
								}}
								className="mt-2 rounded-md border border-border px-3 py-1.5 text-foreground hover:bg-background"
							>
								Try again
							</button>
						</div>
					)}

					{notice && (
						<p
							role="alert"
							className="mb-6 rounded-md border border-destructive/30 bg-destructive/5 px-4 py-3 text-sm text-destructive"
						>
							{notice}
						</p>
					)}

					<div className="mb-6 grid grid-cols-1 gap-4 sm:grid-cols-3">
						{[
							["School day", SCHOOL_DAY_LABEL, "Monday to Friday"],
							["Lessons a day", String(LESSON_SLOTS.length), "40 minutes each"],
							["Breaks", "30 min + 40 min", "Morning break and lunch"],
						].map(([label, value, note]) => (
							<div key={label} className="rounded-xl border border-border bg-background p-5">
								<p className="text-sm font-medium text-muted-foreground">{label}</p>
								<p className="mt-1 text-xl font-semibold text-foreground">{value}</p>
								<p className="mt-0.5 text-xs text-muted-foreground">{note}</p>
							</div>
						))}
					</div>

					{!isAdmin && (
						<p className="mb-6 rounded-lg border border-border bg-background px-4 py-3 text-sm text-muted-foreground">
							{user?.classroomTeacher && user?.assignedClass
								? `You can see every lesson in ${canonicalClass(user.assignedClass)} because you are its classroom teacher, plus the slots for the subjects you teach.`
								: "You can see the slots for the subjects you teach."}
						</p>
					)}

					{!isAdmin && classOptions.length === 0 ? (
						<div className="rounded-xl border border-border bg-background p-10 text-center">
							<h2 className="text-sm font-medium text-foreground">No timetable slots for you yet</h2>
							<p className="mt-1 text-sm text-muted-foreground">
								An administrator sets the timetable. Slots appear here once your subjects or your class are on it.
							</p>
						</div>
					) : (
						<div className="rounded-xl border border-border bg-background">
							<div className="flex flex-wrap items-center justify-between gap-3 border-b border-border px-6 py-4">
								<h2 className="text-lg font-semibold text-foreground">
									{selectedClass} · {classEntries.length}{" "}
									{classEntries.length === 1 ? "lesson" : "lessons"} set
								</h2>
								{isAdmin && (
									<p className="text-sm text-muted-foreground">
										Pick any lesson to set its subject, teacher and room.
									</p>
								)}
							</div>

							<div className="overflow-x-auto">
								<table className="w-full min-w-[860px] border-collapse text-sm">
									<thead>
										<tr className="border-b border-border bg-muted/60">
											<th
												scope="col"
												className="w-44 px-4 py-3 text-left text-xs font-semibold tracking-wide text-muted-foreground uppercase"
											>
												Time
											</th>
											{TIMETABLE_DAYS.map((day) => (
												<th
													key={day}
													scope="col"
													className="border-l border-border px-4 py-3 text-left text-sm font-semibold text-foreground"
												>
													{day}
												</th>
											))}
										</tr>
									</thead>
									<tbody className="divide-y divide-border">
										{TIMETABLE_SLOTS.map((slot) =>
											slot.kind === "lesson" ? (
												<tr key={slot.id}>
													<th scope="row" className="px-4 py-3 text-left align-top">
														<span className="block text-sm font-medium text-foreground">{slot.label}</span>
														<span className="mt-0.5 block text-xs text-muted-foreground">{slot.time}</span>
													</th>
													{TIMETABLE_DAYS.map((day) => renderCell(day, slot))}
												</tr>
											) : (
												<tr key={slot.id} className="bg-muted/40">
													<th
														scope="row"
														className="px-4 py-2 text-left text-xs font-semibold tracking-wide text-muted-foreground uppercase"
													>
														{slot.label}
													</th>
													<td
														colSpan={TIMETABLE_DAYS.length}
														className="border-l border-border px-4 py-2 text-xs font-medium text-muted-foreground"
													>
														{slot.time}
													</td>
												</tr>
											)
										)}
									</tbody>
								</table>
							</div>
						</div>
					)}
				</main>
			</div>

			<ImportModal
				isOpen={isImportOpen}
				onClose={() => setIsImportOpen(false)}
				onImport={handleImport}
				type="timetable"
			/>

			{editing && (
				<div
					className="fixed inset-0 z-50 flex items-center justify-center bg-foreground/40 p-4"
					role="dialog"
					aria-modal="true"
					aria-labelledby="slot-editor-title"
				>
					<div className="w-full max-w-lg rounded-xl border border-border bg-background p-6">
						<div className="flex items-start justify-between gap-4">
							<div>
								<h2 id="slot-editor-title" className="text-lg font-semibold text-foreground">
									{editingEntry ? "Edit lesson" : "Add lesson"}
								</h2>
								<p className="mt-1 text-sm text-muted-foreground">
									{selectedClass} · {editing.day} · {slotById(editing.slot)?.label} (
									{slotById(editing.slot)?.time})
								</p>
							</div>
							<button
								type="button"
								onClick={() => setEditing(null)}
								disabled={isSaving}
								aria-label="Close"
								className="grid size-11 place-items-center rounded-md text-muted-foreground transition-colors hover:bg-muted hover:text-foreground disabled:opacity-50"
							>
								<svg className="size-5" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
									<path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M6 18L18 6M6 6l12 12" />
								</svg>
							</button>
						</div>

						<form
							onSubmit={(event) => {
								event.preventDefault();
								saveSlot(editing.subject);
							}}
							className="mt-6 space-y-4"
						>
							<div>
								<label htmlFor="slot-subject" className="mb-1 block text-sm font-medium text-foreground">
									Subject
								</label>
								<input
									id="slot-subject"
									type="text"
									required
									maxLength={60}
									list="timetable-subjects"
									value={editing.subject}
									onChange={(event) => {
										const subject = event.target.value;

										setEditing((previous) => {
											if (!previous) return previous;

											// The picker drops a teacher who does not teach the new subject.
											const key = subjectKey(subject);
											const taught = teachers.some(
												(teacher) =>
													teacher.id === previous.teacherId &&
													(!key ||
														(teacher.subjectsTaught || []).some(
															(entry) => subjectKey(entry) === key
														))
											);

											return { ...previous, subject, teacherId: taught ? previous.teacherId : "" };
										});
									}}
									placeholder="e.g. Mathematics"
									className={fieldClass}
								/>
								<datalist id="timetable-subjects">
									{subjectOptions.map((subject) => (
										<option key={subject} value={subject} />
									))}
								</datalist>
								{selectedTeacher && teacherSubjects.length > 0 ? (
									<p className="mt-1 text-xs text-muted-foreground">
										Showing the subjects {selectedTeacher.name} teaches.
									</p>
								) : null}
							</div>

							<div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
								<div>
									<label htmlFor="slot-teacher" className="mb-1 block text-sm font-medium text-foreground">
										Teacher
									</label>
									<select
										id="slot-teacher"
										value={editing.teacherId}
										onChange={(event) => {
											const teacherId = event.target.value;

											setEditing((previous) => {
												if (!previous) return previous;

												// The subject suggestions narrow to this teacher's subjects,
												// so a subject they do not teach is cleared.
												const teacher = teachers.find((staff) => staff.id === teacherId);
												const taught = (teacher?.subjectsTaught || []).filter(Boolean);
												const key = subjectKey(previous.subject);
												const keeps =
													!teacher ||
													taught.length === 0 ||
													!key ||
													taught.some((subject) => subjectKey(subject) === key);

												return {
													...previous,
													teacherId,
													subject: keeps ? previous.subject : "",
												};
											});
										}}
										className={fieldClass}
									>
										<option value="">No teacher</option>
										{editorTeachers.map((teacher) => (
											<option key={teacher.id} value={teacher.id}>
												{teacher.name}
											</option>
										))}
									</select>
									{editing.subject && editorTeachers.length === 0 ? (
										<p className="mt-1 text-xs text-muted-foreground">
											No teacher on staff teaches {editing.subject} yet. Save the lesson and set the teacher later.
										</p>
									) : null}
								</div>
								<div>
									<label htmlFor="slot-room" className="mb-1 block text-sm font-medium text-foreground">
										Room
									</label>
									<input
										id="slot-room"
										type="text"
										maxLength={40}
										value={editing.room}
										onChange={(event) => setEditing({ ...editing, room: event.target.value })}
										placeholder="Optional"
										className={fieldClass}
									/>
								</div>
							</div>

							<div className="flex flex-wrap items-center justify-end gap-2 pt-2">
								{editingEntry && (
									<button
										type="button"
										onClick={() => saveSlot("")}
										disabled={isSaving}
										className="rounded-md px-3 py-2 text-sm font-medium text-destructive transition-colors hover:bg-destructive/5 disabled:opacity-50"
									>
										Clear lesson
									</button>
								)}
								<button
									type="button"
									onClick={() => setEditing(null)}
									disabled={isSaving}
									className="rounded-md border border-border px-4 py-2 text-sm font-medium text-foreground transition-colors hover:bg-muted disabled:opacity-50"
								>
									Cancel
								</button>
								<button
									type="submit"
									disabled={isSaving || !editing.subject.trim()}
									className="rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary-hover disabled:opacity-50"
								>
									{isSaving ? "Saving…" : "Save lesson"}
								</button>
							</div>
						</form>
					</div>
				</div>
			)}
		</div>
	);
}

export default function TimetablePage() {
	return (
		<ProtectedRoute>
			<TimetableContent />
		</ProtectedRoute>
	);
}
