"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import ProtectedRoute from "@/components/ProtectedRoute";
import Sidebar from "@/components/Sidebar";
import { useAuth } from "@/contexts/AuthContext";

const STATUS_STYLES = {
	draft: "bg-muted text-muted-foreground",
	pending: "bg-primary/10 text-primary",
	approved: "bg-primary text-primary-foreground",
	rejected: "bg-destructive/10 text-destructive",
};

function LessonPlansContent() {
	const { user } = useAuth();
	const [lessonPlans, setLessonPlans] = useState([]);
	const [isLoading, setIsLoading] = useState(true);
	const [loadError, setLoadError] = useState("");
	const [notice, setNotice] = useState("");
	const [deletingId, setDeletingId] = useState(null);
	const [searchTerm, setSearchTerm] = useState("");
	const [filterSubject, setFilterSubject] = useState("all");
	const [filterClass, setFilterClass] = useState("all");
	const [filterStatus, setFilterStatus] = useState("all");

	const isAdmin = user?.role === "admin";
	const isTeacher = user?.role === "teacher";
	const canAddLessonPlans = isAdmin || isTeacher;

	const loadLessonPlans = useCallback(async () => {
		try {
			const res = await fetch("/api/lesson-plans", { cache: "no-store" });
			const data = await res.json().catch(() => ({}));

			if (!res.ok) throw new Error(data.message || "Could not load lesson notes.");

			setLessonPlans(Array.isArray(data.lessonPlans) ? data.lessonPlans : []);
			setLoadError("");
		} catch (error) {
			setLoadError(error.message);
		} finally {
			setIsLoading(false);
		}
	}, []);

	useEffect(() => {
		if (user) loadLessonPlans();
	}, [user, loadLessonPlans]);

	// A teacher's list is their own notes; an administrator sees the school's.
	const visiblePlans = isTeacher
		? lessonPlans.filter((plan) => plan.teacherId === user.id)
		: lessonPlans;

	const filteredLessonPlans = visiblePlans.filter((plan) => {
		const search = searchTerm.toLowerCase();
		const matchesSearch =
			plan.title.toLowerCase().includes(search) ||
			plan.subject.toLowerCase().includes(search) ||
			plan.class.toLowerCase().includes(search) ||
			(plan.topic || "").toLowerCase().includes(search) ||
			plan.teacher.toLowerCase().includes(search);
		const matchesSubject = filterSubject === "all" || plan.subject === filterSubject;
		const matchesClass = filterClass === "all" || plan.class === filterClass;
		const matchesStatus = filterStatus === "all" || plan.status === filterStatus;

		return matchesSearch && matchesSubject && matchesClass && matchesStatus;
	});

	const subjects = [...new Set(visiblePlans.map((plan) => plan.subject))].sort();
	const classes = [...new Set(visiblePlans.map((plan) => plan.class))].sort();
	const statuses = [...new Set(visiblePlans.map((plan) => plan.status))];

	const analytics = {
		total: filteredLessonPlans.length,
		recent: visiblePlans.filter(
			(plan) => new Date(plan.dateCreated) >= new Date(Date.now() - 7 * 24 * 60 * 60 * 1000)
		).length,
		pendingApproval: visiblePlans.filter((plan) => plan.status === "pending").length,
		draft: visiblePlans.filter((plan) => plan.status === "draft").length,
		approved: visiblePlans.filter((plan) => plan.status === "approved").length,
	};

	const canEdit = (plan) =>
		isAdmin || (isTeacher && plan.teacherId === user.id && ["draft", "rejected"].includes(plan.status));

	const canDelete = (plan) =>
		isAdmin || (isTeacher && plan.teacherId === user.id && plan.status === "draft");

	const handleDelete = async (plan) => {
		if (!window.confirm(`Delete "${plan.title}"? This cannot be undone.`)) return;

		setDeletingId(plan.id);
		setNotice("");

		try {
			const res = await fetch(`/api/lesson-plans/${plan.id}`, { method: "DELETE" });
			const data = await res.json().catch(() => ({}));

			if (!res.ok) {
				setNotice(data.message || "Could not delete that lesson note.");
				return;
			}

			setLessonPlans((previous) => previous.filter((entry) => entry.id !== plan.id));
		} catch (error) {
			console.error("Could not delete lesson note:", error);
			setNotice("Could not delete that lesson note.");
		} finally {
			setDeletingId(null);
		}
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

				<main className="flex-1 p-6 transition-all duration-300 md:ml-64">
					<div className="mb-8 flex flex-wrap items-center justify-between gap-4">
						<div>
							<h1 className="text-3xl font-bold text-foreground">Lesson notes</h1>
							<p className="mt-1 text-muted-foreground">
								{isAdmin
									? "Every lesson note in the school, ready for review"
									: "The lesson notes you have written"}
							</p>
						</div>
						<div className="flex items-center gap-3">
							{isAdmin && analytics.pendingApproval > 0 && (
								<span className="rounded-full bg-primary/10 px-3 py-1 text-sm font-medium text-primary">
									{analytics.pendingApproval} waiting for review
								</span>
							)}
							{canAddLessonPlans && (
								<Link
									href="/lesson-plans/add"
									className="rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary-hover"
								>
									New lesson note
								</Link>
							)}
						</div>
					</div>

					{loadError && (
						<div className="mb-6 rounded-md border border-destructive/30 bg-destructive/5 px-4 py-3 text-sm text-destructive">
							<p role="alert">{loadError}</p>
							<button
								onClick={() => {
									setIsLoading(true);
									loadLessonPlans();
								}}
								className="mt-2 rounded-md border border-border px-3 py-1.5 text-foreground hover:bg-background"
							>
								Try again
							</button>
						</div>
					)}

					{notice && (
						<p role="alert" className="mb-6 rounded-md border border-destructive/30 bg-destructive/5 px-4 py-3 text-sm text-destructive">
							{notice}
						</p>
					)}

					<div className="mb-8 grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-4">
						{[
							[isAdmin ? "Lesson notes" : "My lesson notes", analytics.total],
							["Approved", analytics.approved],
							["Added this week", analytics.recent],
							[isAdmin ? "Waiting for review" : "Drafts", isAdmin ? analytics.pendingApproval : analytics.draft],
						].map(([label, value]) => (
							<div key={label} className="rounded-xl border border-border bg-background p-6">
								<p className="text-sm font-medium text-muted-foreground">{label}</p>
								<p className="mt-1 text-2xl font-semibold text-foreground">{value}</p>
							</div>
						))}
					</div>

					<div className="mb-6 rounded-xl border border-border bg-background p-6">
						<div className="grid grid-cols-1 gap-4 md:grid-cols-5">
							<div className="md:col-span-2">
								<label htmlFor="lesson-search" className="mb-1 block text-sm font-medium text-foreground">
									Search
								</label>
								<input
									id="lesson-search"
									type="text"
									placeholder="Search lesson notes…"
									value={searchTerm}
									onChange={(event) => setSearchTerm(event.target.value)}
									className="w-full rounded-md border border-border bg-background px-3 py-2 text-sm text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
								/>
							</div>
							<div>
								<label htmlFor="lesson-subject" className="mb-1 block text-sm font-medium text-foreground">
									Subject
								</label>
								<select
									id="lesson-subject"
									value={filterSubject}
									onChange={(event) => setFilterSubject(event.target.value)}
									className="w-full rounded-md border border-border bg-background px-3 py-2 text-sm text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
								>
									<option value="all">All subjects</option>
									{subjects.map((subject) => (
										<option key={subject} value={subject}>
											{subject}
										</option>
									))}
								</select>
							</div>
							<div>
								<label htmlFor="lesson-class" className="mb-1 block text-sm font-medium text-foreground">
									Class
								</label>
								<select
									id="lesson-class"
									value={filterClass}
									onChange={(event) => setFilterClass(event.target.value)}
									className="w-full rounded-md border border-border bg-background px-3 py-2 text-sm text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
								>
									<option value="all">All classes</option>
									{classes.map((className) => (
										<option key={className} value={className}>
											{className}
										</option>
									))}
								</select>
							</div>
							<div>
								<label htmlFor="lesson-status" className="mb-1 block text-sm font-medium text-foreground">
									Status
								</label>
								<select
									id="lesson-status"
									value={filterStatus}
									onChange={(event) => setFilterStatus(event.target.value)}
									className="w-full rounded-md border border-border bg-background px-3 py-2 text-sm text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
								>
									<option value="all">All statuses</option>
									{statuses.map((status) => (
										<option key={status} value={status}>
											{status.charAt(0).toUpperCase() + status.slice(1)}
										</option>
									))}
								</select>
							</div>
						</div>
						{(searchTerm || filterSubject !== "all" || filterClass !== "all" || filterStatus !== "all") && (
							<button
								onClick={() => {
									setSearchTerm("");
									setFilterSubject("all");
									setFilterClass("all");
									setFilterStatus("all");
								}}
								className="mt-4 rounded-md border border-border px-4 py-2 text-sm font-medium text-foreground hover:bg-muted"
							>
								Clear filters
							</button>
						)}
					</div>

					<div className="overflow-hidden rounded-xl border border-border bg-background">
						<div className="border-b border-border px-6 py-4">
							<h2 className="text-lg font-semibold text-foreground">
								{isAdmin ? "All lesson notes" : "Your lesson notes"} ({filteredLessonPlans.length})
							</h2>
						</div>

						{filteredLessonPlans.length === 0 ? (
							<div className="p-10 text-center">
								<h3 className="text-sm font-medium text-foreground">No lesson notes found</h3>
								<p className="mt-1 text-sm text-muted-foreground">
									{searchTerm || filterSubject !== "all" || filterClass !== "all" || filterStatus !== "all"
										? "Try adjusting your search criteria."
										: isAdmin
											? "Create one, or wait for teachers to send theirs in."
											: "Get started with your first lesson note."}
								</p>
								{canAddLessonPlans && !visiblePlans.length && (
									<Link
										href="/lesson-plans/add"
										className="mt-6 inline-block rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground hover:bg-primary-hover"
									>
										New lesson note
									</Link>
								)}
							</div>
						) : (
							<div className="divide-y divide-border">
								{filteredLessonPlans.map((plan) => (
									<div key={plan.id} className="p-6 transition-colors hover:bg-muted/60">
										<div className="flex flex-wrap items-start justify-between gap-4">
											<div className="flex-1">
												<div className="flex flex-wrap items-center gap-3">
													<h3 className="text-lg font-medium text-foreground">{plan.title}</h3>
													<span className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium capitalize ${STATUS_STYLES[plan.status] || STATUS_STYLES.draft}`}>
														{plan.status}
													</span>
												</div>
												<div className="mt-1 flex flex-wrap items-center gap-2 text-sm text-muted-foreground">
													<span>{plan.subject}</span>
													<span>·</span>
													<span>{plan.class}</span>
													<span>·</span>
													<span>{plan.week ? `Week ${plan.week}` : "No week"}</span>
													<span>·</span>
													<span>{plan.duration}</span>
													{isAdmin && (
														<>
															<span>·</span>
															<span>By {plan.teacher || "—"}</span>
														</>
													)}
												</div>
												{plan.topic && (
													<p className="mt-2 text-sm text-muted-foreground">Topic: {plan.topic}</p>
												)}
												<div className="mt-2 flex flex-wrap items-center gap-4 text-xs text-muted-foreground">
													<span>Created: {plan.dateCreated || "—"}</span>
													<span>Modified: {plan.lastModified || "—"}</span>
													{plan.submittedDate && <span>Submitted: {plan.submittedDate}</span>}
													{plan.approvedDate && <span>Approved: {plan.approvedDate}</span>}
												</div>
											</div>

											<div className="flex items-center gap-2">
												<Link
													href={`/lesson-plans/view?id=${plan.id}`}
													className="rounded-md px-3 py-2 text-sm font-medium text-primary transition-colors hover:bg-primary/10"
												>
													View
												</Link>
												{canEdit(plan) && (
													<Link
														href={`/lesson-plans/edit?plan=${plan.id}`}
														className="rounded-md px-3 py-2 text-sm font-medium text-foreground transition-colors hover:bg-muted"
													>
														Edit
													</Link>
												)}
												{canDelete(plan) && (
													<button
														onClick={() => handleDelete(plan)}
														disabled={deletingId === plan.id}
														className="rounded-md px-3 py-2 text-sm font-medium text-destructive transition-colors hover:bg-destructive/5 disabled:opacity-50"
													>
														{deletingId === plan.id ? "Deleting…" : "Delete"}
													</button>
												)}
											</div>
										</div>
									</div>
								))}
							</div>
						)}
					</div>
				</main>
			</div>
		</div>
	);
}

export default function LessonPlansPage() {
	return (
		<ProtectedRoute>
			<LessonPlansContent />
		</ProtectedRoute>
	);
}
