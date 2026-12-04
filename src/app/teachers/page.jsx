"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import ProtectedRoute from "@/components/ProtectedRoute";
import AddTeacherModal from "@/components/AddTeacherModal";
import ImportModal from "@/components/ImportModal";
import AppointClassroomModal from "@/components/AppointClassroomModal";
import Sidebar from "@/components/Sidebar";
import { formatDateLabel } from "@/lib/validation/dates";
import { teacherFromImportRow } from "@/lib/validation/teacher";
import { useAuth } from "@/contexts/AuthContext";

const STATUS_LABELS = { active: "Active", retired: "Retired", resigned: "Resigned" };

function initials(teacher) {
	return `${(teacher.firstName || "?").charAt(0)}${(teacher.lastName || "").charAt(0)}`.toUpperCase();
}

function TeachersContent() {
	const [teachers, setTeachers] = useState([]);
	const [isLoading, setIsLoading] = useState(true);
	const [loadError, setLoadError] = useState("");
	const [notice, setNotice] = useState(null);
	const [filterStatus, setFilterStatus] = useState("all");
	const [isAddOpen, setIsAddOpen] = useState(false);
	const [isImportOpen, setIsImportOpen] = useState(false);
	const [appointFor, setAppointFor] = useState(null);
	const [selectedIds, setSelectedIds] = useState([]);
	const [isActing, setIsActing] = useState(false);
	const { user } = useAuth();
	const router = useRouter();

	const handleTeacherClick = (teacherId) => {
		router.push(`/teachers/${teacherId}/edit`);
	};

	const loadTeachers = useCallback(async () => {
		try {
			const res = await fetch("/api/teachers", { cache: "no-store" });
			const data = await res.json().catch(() => ({}));

			if (!res.ok) throw new Error(data.message || "Could not load your teachers.");

			setTeachers(Array.isArray(data.teachers) ? data.teachers : []);
			setLoadError("");
		} catch (error) {
			setLoadError(error.message);
		} finally {
			setIsLoading(false);
		}
	}, []);

	useEffect(() => {
		loadTeachers();
	}, [loadTeachers]);

	const finishWrite = useCallback(
		async (data) => {
			const skipped = data.skipped?.length ?? 0;
			const detail = skipped
				? ` ${data.skipped.map((row) => `${row.name}: ${row.message}`).join(" ")}`
				: "";

			setNotice({ message: `${data.message}${detail}` });
			await loadTeachers();
		},
		[loadTeachers]
	);

	const handleRelieve = async (teacher) => {
		if (
			!window.confirm(
				`Relieve ${teacherLabel(teacher)} of ${teacher.assignedClass}? They stay on staff as a subject teacher.`
			)
		) {
			return;
		}

		setIsActing(true);

		try {
			const res = await fetch(`/api/teachers/${teacher.id}/classroom`, { method: "DELETE" });
			const data = await res.json().catch(() => ({}));

			setNotice({ message: data.message || "Could not relieve that teacher." });

			if (res.ok) await loadTeachers();
		} catch (error) {
			console.error("Could not relieve classroom duty:", error);
			setNotice({ message: "Could not relieve that teacher. Please try again." });
		} finally {
			setIsActing(false);
		}
	};

	const handleAppointed = async (data) => {
		setAppointFor(null);
		setNotice({ message: data.message });
		await loadTeachers();
	};

	const handleCreated = async (data) => {
		setIsAddOpen(false);
		await finishWrite(data);
	};

	const handleImport = async (rows) => {
		const res = await fetch("/api/teachers", {
			method: "POST",
			headers: { "Content-Type": "application/json" },
			body: JSON.stringify({ teachers: rows.map(teacherFromImportRow) }),
		});
		const data = await res.json().catch(() => ({}));

		if (!res.ok && !data.created?.length) {
			throw new Error(data.message || "Could not import the file. Please try again.");
		}

		await finishWrite(data);

		return data;
	};

	const isSelected = (teacherId) => selectedIds.includes(teacherId);

	const toggleSelected = (teacherId) => {
		setSelectedIds((previous) =>
			previous.includes(teacherId)
				? previous.filter((value) => value !== teacherId)
				: [...previous, teacherId]
		);
	};

	// Adds every row the current filter shows to the selection.
	const selectAllShown = () => {
		setSelectedIds((previous) => {
			const next = new Set(previous);

			for (const teacher of filteredTeachers) next.add(teacher.id);

			return [...next];
		});
	};

	const teacherLabel = (teacher) =>
		teacher.name || [teacher.firstName, teacher.lastName].filter(Boolean).join(" ").trim() || "That teacher";

	// The API validates a whole teacher record, so the saved values are resent.
	const teacherPayload = (teacher, overrides) => ({
		firstName: teacher.firstName,
		middleName: teacher.middleName,
		lastName: teacher.lastName,
		age: teacher.age ?? "",
		phoneNumber: teacher.phoneNumber,
		workEmail: teacher.workEmail,
		personalEmail: teacher.personalEmail,
		qualifications: teacher.qualifications,
		hireDate: teacher.hireDate,
		assignedClass: teacher.assignedClass,
		subjectsTaught: teacher.subjectsTaught,
		employmentStatus: teacher.employmentStatus,
		endDate: teacher.endDate,
		...overrides,
	});

	const handleMarkFormer = async () => {
		const chosen = teachers.filter((teacher) => selectedIds.includes(teacher.id));
		const active = chosen.filter((teacher) => teacher.employmentStatus === "active");
		const already = chosen.length - active.length;

		if (active.length === 0) {
			if (chosen.length > 0) setNotice({ message: "Those teachers are already marked as former." });
			return;
		}

		const what = active.length === 1 ? "this teacher" : `these ${active.length} teachers`;

		if (
			!window.confirm(
				`Mark ${what} as former? Their employment status becomes Resigned and today's date is recorded as their end date.`
			)
		) {
			return;
		}

		const endDate = new Date().toISOString().slice(0, 10);
		const skipped = [];

		setIsActing(true);

		for (const teacher of active) {
			const res = await fetch(`/api/teachers/${teacher.id}`, {
				method: "PATCH",
				headers: { "Content-Type": "application/json" },
				body: JSON.stringify(teacherPayload(teacher, { employmentStatus: "resigned", endDate })),
			}).catch(() => null);

			if (!res || !res.ok) {
				const data = res ? await res.json().catch(() => ({})) : {};
				skipped.push(`${teacherLabel(teacher)}: ${data?.message || "could not be marked as former"}`);
			}
		}

		const updated = active.length - skipped.length;
		const parts = [];

		if (updated > 0) {
			parts.push(`${updated} ${updated === 1 ? "teacher is" : "teachers are"} now marked as former.`);
		}

		if (already > 0) parts.push(`${already} already marked.`);
		if (skipped.length > 0) parts.push(skipped.join(" "));

		setNotice({ message: parts.join(" ") || "No teachers were changed." });
		setSelectedIds([]);
		setIsActing(false);
		await loadTeachers();
	};

	const handleDeleteSelected = async () => {
		const chosen = teachers.filter((teacher) => selectedIds.includes(teacher.id));

		if (chosen.length === 0) return;

		const what = chosen.length === 1 ? "this teacher" : `these ${chosen.length} teachers`;

		if (!window.confirm(`Delete ${what}? Their account and access are removed, and this cannot be undone.`)) {
			return;
		}

		const skipped = [];

		setIsActing(true);

		for (const teacher of chosen) {
			const res = await fetch(`/api/teachers/${teacher.id}`, { method: "DELETE" }).catch(() => null);

			if (!res || !res.ok) {
				const data = res ? await res.json().catch(() => ({})) : {};
				skipped.push(`${teacherLabel(teacher)}: ${data?.message || "could not be deleted"}`);
			}
		}

		const removed = chosen.length - skipped.length;
		const parts = [];

		if (removed > 0) {
			parts.push(`${removed} ${removed === 1 ? "teacher removed." : "teachers removed."}`);
		}

		if (skipped.length > 0) parts.push(skipped.join(" "));

		setNotice({ message: parts.join(" ") || "No teachers were deleted." });
		setSelectedIds([]);
		setIsActing(false);
		await loadTeachers();
	};

	const activeCount = teachers.filter((teacher) => teacher.employmentStatus === "active").length;
	const formerCount = teachers.length - activeCount;

	const filteredTeachers = teachers.filter((teacher) => {
		if (filterStatus === "active") return teacher.employmentStatus === "active";
		if (filterStatus === "former") return teacher.employmentStatus !== "active";
		return true;
	});

	if (isLoading) {
		return (
			<div className="min-h-screen flex items-center justify-center">
				<div className="animate-spin rounded-full h-12 w-12 border-t-2 border-b-2 border-primary"></div>
			</div>
		);
	}

	if (loadError) {
		return (
			<div className="min-h-screen bg-muted py-8 md:ml-64">
				<div className="mx-auto max-w-3xl px-4 sm:px-6 lg:px-8">
					<div className="rounded-lg border border-border bg-background p-8 text-center">
						<h1 className="text-xl font-semibold text-foreground">Could not load teachers</h1>
						<p className="mt-2 text-sm text-muted-foreground">{loadError}</p>
						<button
							onClick={() => {
								setIsLoading(true);
								loadTeachers();
							}}
							className="mt-6 rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground hover:bg-primary-hover"
						>
							Try again
						</button>
					</div>
				</div>
			</div>
		);
	}

	return (
		<>
			<div className="min-h-screen bg-muted py-8 md:ml-64">
				<div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
					{notice && (
						<p role="status" className="mb-4 rounded-md border border-border bg-background px-4 py-3 text-sm text-foreground">
							{notice.message}
						</p>
					)}

					<div className="overflow-hidden rounded-lg border border-border bg-background">
						<div className="flex flex-wrap items-center justify-between gap-4 border-b border-border px-6 py-5">
							<div>
								<h1 className="text-2xl font-bold text-foreground">Teachers</h1>
								<p className="mt-1 text-sm text-muted-foreground">
									{activeCount} active · {formerCount} former
								</p>
							</div>

							<div className="flex flex-wrap items-center gap-3">
								<div className="flex items-center gap-2">
									<label htmlFor="teacher-status" className="text-xs font-medium text-muted-foreground">
										Status
									</label>
									<select
										id="teacher-status"
										value={filterStatus}
										onChange={(event) => setFilterStatus(event.target.value)}
										className="rounded-md border border-border bg-background px-3 py-2 text-sm text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
									>
										<option value="all">All teachers ({teachers.length})</option>
										<option value="active">Active ({activeCount})</option>
										<option value="former">Former ({formerCount})</option>
									</select>
								</div>

								<button
									type="button"
									onClick={() => setIsImportOpen(true)}
									className="rounded-md border border-border px-4 py-2 text-sm font-medium text-foreground transition-colors hover:bg-muted"
								>
									Import teachers
								</button>

								<button
									type="button"
									onClick={() => setIsAddOpen(true)}
									className="rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary-hover"
								>
									Add teacher
								</button>
							</div>
						</div>

						{selectedIds.length > 0 && (
							<div
								role="region"
								aria-label="Selected teachers"
								className="flex flex-wrap items-center justify-between gap-3 border-b border-border bg-muted/60 px-6 py-3"
							>
								<p className="text-sm font-medium text-foreground">{selectedIds.length} selected</p>
								<div className="flex flex-wrap items-center gap-3">
									<button
										type="button"
										onClick={() => setSelectedIds([])}
										disabled={isActing}
										className="rounded-md px-3 py-2 text-sm font-medium text-foreground transition-colors hover:bg-background disabled:opacity-50"
									>
										Clear
									</button>
									<button
										type="button"
										onClick={selectAllShown}
										disabled={isActing}
										className="rounded-md px-3 py-2 text-sm font-medium text-foreground transition-colors hover:bg-background disabled:opacity-50"
									>
										Select all
									</button>
									<button
										type="button"
										onClick={handleMarkFormer}
										disabled={isActing}
										className="rounded-md border border-primary px-4 py-2 text-sm font-medium text-primary transition-colors hover:bg-primary/10 disabled:cursor-not-allowed disabled:opacity-50"
									>
										{isActing ? "Working…" : "Mark as former"}
									</button>
									{user?.role === "admin" && (
										<button
											type="button"
											onClick={handleDeleteSelected}
											disabled={isActing}
											className="rounded-md bg-destructive px-4 py-2 text-sm font-medium text-destructive-foreground transition-colors hover:bg-destructive/90 disabled:cursor-not-allowed disabled:opacity-50"
										>
											Delete
										</button>
									)}
								</div>
							</div>
						)}

						{teachers.length === 0 ? (
							<div className="px-6 py-14 text-center">
								<h2 className="text-lg font-semibold text-foreground">No teachers yet</h2>
								<p className="mx-auto mt-2 max-w-md text-sm text-muted-foreground">
									Add a teacher by hand, or import your staff list from a CSV or Excel file.
									Each teacher gets a sign-in link and code at their work and personal email.
								</p>
								<div className="mt-6 flex justify-center gap-3">
									<button
										type="button"
										onClick={() => setIsAddOpen(true)}
										className="rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground hover:bg-primary-hover"
									>
										Add teacher
									</button>
									<button
										type="button"
										onClick={() => setIsImportOpen(true)}
										className="rounded-md border border-border px-4 py-2 text-sm font-medium text-foreground hover:bg-muted"
									>
										Import teachers
									</button>
								</div>
							</div>
						) : (
							<div className="overflow-x-auto">
								<table className="min-w-full divide-y divide-border">
									<thead className="bg-muted">
										<tr>
											{["Teacher", "Status", "Age", "Duty", "Subjects", "Contact", "Started", "Actions"].map((heading) => (
												<th
													key={heading}
													scope="col"
													className="whitespace-nowrap px-6 py-3 text-left text-xs font-medium uppercase tracking-wide text-muted-foreground"
												>
													{heading}
												</th>
											))}
										</tr>
									</thead>
									<tbody className="divide-y divide-border bg-background">
										{filteredTeachers.map((teacher) => {
											const active = teacher.employmentStatus === "active";

											return (
												<tr
												key={teacher.id}
												onClick={() => handleTeacherClick(teacher.id)}
												className={`cursor-pointer transition-colors ${isSelected(teacher.id) ? "bg-primary/5" : "hover:bg-muted/60"}`}
											>
													<td className="whitespace-nowrap px-6 py-4">
														<div className="flex items-center">
																												<button
														type="button"
														aria-pressed={isSelected(teacher.id)}
														aria-label={`${isSelected(teacher.id) ? "Unmark" : "Mark"} ${teacherLabel(teacher)} as selected`}
												onClick={(event) => {
													event.stopPropagation();
													toggleSelected(teacher.id);
												}}
														className={`relative flex h-10 w-10 items-center justify-center rounded-full transition-shadow focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 ${
															active ? "bg-primary/10 text-primary" : "bg-muted text-muted-foreground"
														}`}
													>
														<span className="text-sm font-medium">{initials(teacher)}</span>
														{isSelected(teacher.id) && (
															<span className="absolute -bottom-1 -right-1 flex h-5 w-5 items-center justify-center rounded-full border-2 border-background bg-primary text-primary-foreground">
																<svg className="h-3 w-3" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
																	<path strokeLinecap="round" strokeLinejoin="round" strokeWidth="3" d="M5 13l4 4L19 7" />
																</svg>
															</span>
														)}
													</button>
															<div className="ml-4">
																<div className="text-sm font-medium text-foreground">{teacher.name}</div>
																<div className="text-sm text-muted-foreground">{teacher.workEmail}</div>
															</div>
														</div>
													</td>
													<td className="whitespace-nowrap px-6 py-4">
														<span className="inline-flex items-center rounded-full bg-muted px-2.5 py-0.5 text-xs font-medium text-foreground">
															{STATUS_LABELS[teacher.employmentStatus] || "Active"}
														</span>
													</td>
													<td className="whitespace-nowrap px-6 py-4 text-sm text-foreground">
														{teacher.age ? `${teacher.age} years` : "—"}
													</td>
													<td className="whitespace-nowrap px-6 py-4 text-sm text-foreground">
														{active ? (
													teacher.classroomTeacher ? (
														<div>
															<div>{teacher.assignedClass || "—"}</div>
															<div className="text-muted-foreground">Classroom teacher</div>
														</div>
													) : (
														<span className="text-muted-foreground">Subject teacher</span>
													)
												) : (
													"—"
												)}
													</td>
													<td className="px-6 py-4">
														{active && teacher.subjectsTaught.length > 0 ? (
															<div className="flex flex-wrap gap-1">
																{teacher.subjectsTaught.slice(0, 2).map((subject) => (
																	<span
																		key={subject}
																		className="inline-flex items-center rounded-full bg-primary/10 px-2 py-1 text-xs font-medium text-primary"
																	>
																		{subject}
																	</span>
																))}
																{teacher.subjectsTaught.length > 2 && (
																	<span className="inline-flex items-center rounded-full bg-muted px-2 py-1 text-xs font-medium text-foreground">
																		+{teacher.subjectsTaught.length - 2} more
																	</span>
																)}
															</div>
														) : (
															<span className="text-sm text-muted-foreground">No subjects assigned</span>
														)}
													</td>
													<td className="whitespace-nowrap px-6 py-4">
														<div className="text-sm text-foreground">{teacher.phoneNumber || "—"}</div>
														<div className="text-sm text-muted-foreground">{teacher.workEmail}</div>
													</td>
													<td className="whitespace-nowrap px-6 py-4 text-sm text-foreground">
														<div>
															<div>{formatDateLabel(teacher.hireDate)}</div>
															{!active && teacher.endDate && (
																<div className="text-muted-foreground">Ended {formatDateLabel(teacher.endDate)}</div>
															)}
														</div>
													</td>
													<td className="whitespace-nowrap px-6 py-4 text-sm">
																												{active &&
																(teacher.classroomTeacher ? (
																	<button
																		type="button"
																		onClick={(event) => {
																			event.stopPropagation();
																			handleRelieve(teacher);
																		}}
				disabled={isActing}
				className="mr-4 font-medium text-foreground transition-colors hover:text-primary-hover disabled:opacity-50"
			>
				Relieve
			</button>
		) : (
			<button
				type="button"
																		onClick={(event) => {
															event.stopPropagation();
															setAppointFor(teacher);
														}}
				disabled={isActing}
				className="mr-4 font-medium text-foreground transition-colors hover:text-primary-hover disabled:opacity-50"
			>
				Appoint
			</button>
		))}
		<Link
																			href={`/teachers/${teacher.id}/edit`}
																			onClick={(event) => event.stopPropagation()}
																			className="font-medium text-primary transition-colors hover:text-primary-hover"
																		>
															Edit
														</Link>
													</td>
												</tr>
											);
										})}
									</tbody>
								</table>

								{filteredTeachers.length === 0 && (
									<p className="px-6 py-10 text-center text-sm text-muted-foreground">
										No teachers match this status.
									</p>
								)}
							</div>
						)}
					</div>
				</div>
			</div>

			<AppointClassroomModal
				teacher={appointFor}
				teachers={teachers}
				onClose={() => setAppointFor(null)}
				onDone={handleAppointed}
			/>
			<AddTeacherModal isOpen={isAddOpen} onClose={() => setIsAddOpen(false)} onCreated={handleCreated} />
			<ImportModal
				isOpen={isImportOpen}
				onClose={() => setIsImportOpen(false)}
				onImport={handleImport}
				type="teachers"
			/>
		</>
	);
}

export default function TeachersPage() {
	return (
		<ProtectedRoute>
			<Sidebar />
			<TeachersContent />
		</ProtectedRoute>
	);
}
