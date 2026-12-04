"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import ProtectedRoute from "@/components/ProtectedRoute";
import Sidebar from "@/components/Sidebar";
import { useAuth } from "@/contexts/AuthContext";

function SyllabusContent() {
	const { user } = useAuth();
	const [syllabi, setSyllabi] = useState([]);
	const [isLoading, setIsLoading] = useState(true);
	const [loadError, setLoadError] = useState("");
	const [notice, setNotice] = useState("");
	const [searchTerm, setSearchTerm] = useState("");
	const [filterSubject, setFilterSubject] = useState("all");
	const [filterTerm, setFilterTerm] = useState("all");
	const [deletingId, setDeletingId] = useState(null);

	const isAdmin = user?.role === "admin";
	const isTeacher = user?.role === "teacher";

	const loadSyllabi = useCallback(async () => {
		try {
			const res = await fetch("/api/syllabi", { cache: "no-store" });
			const data = await res.json().catch(() => ({}));

			if (!res.ok) throw new Error(data.message || "Could not load syllabi.");

			let list = Array.isArray(data.syllabi) ? data.syllabi : [];

			// Teachers only see the subjects they teach.
			if (isTeacher && user?.subjectsTaught) {
				list = list.filter((syllabus) => user.subjectsTaught.includes(syllabus.subject));
			}

			setSyllabi(list);
			setLoadError("");
		} catch (error) {
			setLoadError(error.message);
		} finally {
			setIsLoading(false);
		}
	}, [isTeacher, user]);

	useEffect(() => {
		if (user) loadSyllabi();
	}, [user, loadSyllabi]);

	const subjects = [...new Set(syllabi.map((syllabus) => syllabus.subject))];
	const terms = [...new Set(syllabi.map((syllabus) => syllabus.term))];

	const filteredSyllabi = syllabi.filter((syllabus) => {
		const matchesSearch =
			syllabus.title.toLowerCase().includes(searchTerm.toLowerCase()) ||
			syllabus.subject.toLowerCase().includes(searchTerm.toLowerCase());
		const matchesSubject = filterSubject === "all" || syllabus.subject === filterSubject;
		const matchesTerm = filterTerm === "all" || syllabus.term === filterTerm;

		return matchesSearch && matchesSubject && matchesTerm;
	});

	const handleDeleteSyllabus = async (syllabus) => {
		if (!window.confirm(`Delete "${syllabus.title}"? This cannot be undone.`)) return;

		setDeletingId(syllabus.id);
		setNotice("");

		try {
			const res = await fetch(`/api/syllabi/${syllabus.id}`, { method: "DELETE" });
			const data = await res.json().catch(() => ({}));

			if (!res.ok) {
				setNotice(data.message || "Could not delete that syllabus.");
				return;
			}

			setSyllabi((previous) => previous.filter((entry) => entry.id !== syllabus.id));
		} catch (error) {
			console.error("Could not delete syllabus:", error);
			setNotice("Could not delete that syllabus.");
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
							<h1 className="text-3xl font-bold text-foreground">Syllabus management</h1>
							<p className="mt-1 text-muted-foreground">
								{isAdmin ? "Manage and oversee all syllabi" : "View syllabi for your subjects"}
							</p>
						</div>
						{isAdmin && (
							<Link
								href="/syllabus/add"
								className="rounded-md bg-primary px-6 py-2 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary-hover"
							>
								Add new syllabus
							</Link>
						)}
					</div>

					{loadError && (
						<div className="mb-6 rounded-md border border-destructive/30 bg-destructive/5 px-4 py-3 text-sm text-destructive">
							<p role="alert">{loadError}</p>
							<button
								onClick={() => {
									setIsLoading(true);
									loadSyllabi();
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

					<div className="mb-8 grid grid-cols-1 gap-6 md:grid-cols-3">
						{[
							["Total syllabi", syllabi.length],
							["Subjects covered", subjects.length],
							["Terms available", terms.length],
						].map(([label, value]) => (
							<div key={label} className="rounded-xl border border-border bg-background p-6">
								<p className="text-sm font-medium text-muted-foreground">{label}</p>
								<p className="mt-1 text-2xl font-semibold text-foreground">{value}</p>
							</div>
						))}
					</div>

					<div className="mb-6 rounded-xl border border-border bg-background p-6">
						<div className="grid grid-cols-1 gap-4 md:grid-cols-4">
							<div className="md:col-span-2">
								<label htmlFor="syllabus-search" className="mb-1 block text-sm font-medium text-foreground">
									Search
								</label>
								<input
									id="syllabus-search"
									type="text"
									placeholder="Search syllabi…"
									value={searchTerm}
									onChange={(event) => setSearchTerm(event.target.value)}
									className="w-full rounded-md border border-border bg-background px-3 py-2 text-sm text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
								/>
							</div>
							<div>
								<label htmlFor="syllabus-subject" className="mb-1 block text-sm font-medium text-foreground">
									Subject
								</label>
								<select
									id="syllabus-subject"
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
								<label htmlFor="syllabus-term" className="mb-1 block text-sm font-medium text-foreground">
									Term
								</label>
								<select
									id="syllabus-term"
									value={filterTerm}
									onChange={(event) => setFilterTerm(event.target.value)}
									className="w-full rounded-md border border-border bg-background px-3 py-2 text-sm text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
								>
									<option value="all">All terms</option>
									{terms.map((term) => (
										<option key={term} value={term}>
											{term}
										</option>
									))}
								</select>
							</div>
						</div>
						{(searchTerm || filterSubject !== "all" || filterTerm !== "all") && (
							<button
								onClick={() => {
									setSearchTerm("");
									setFilterSubject("all");
									setFilterTerm("all");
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
								{isAdmin ? "All syllabi" : "Available syllabi"} ({filteredSyllabi.length})
							</h2>
						</div>

						{filteredSyllabi.length === 0 ? (
							<div className="p-10 text-center">
								<h3 className="text-sm font-medium text-foreground">No syllabi found</h3>
								<p className="mt-1 text-sm text-muted-foreground">
									{searchTerm || filterSubject !== "all" || filterTerm !== "all"
										? "Try adjusting your search criteria."
										: isAdmin
											? "Get started by adding your first syllabus."
											: "No syllabi are available for your subjects yet."}
								</p>
								{isAdmin && !syllabi.length && (
									<Link
										href="/syllabus/add"
										className="mt-6 inline-block rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground hover:bg-primary-hover"
									>
										Add syllabus
									</Link>
								)}
							</div>
						) : (
							<div className="divide-y divide-border">
								{filteredSyllabi.map((syllabus) => (
									<div key={syllabus.id} className="p-6 transition-colors hover:bg-muted/60">
										<div className="flex flex-wrap items-start justify-between gap-4">
											<div className="flex-1">
												<div className="flex flex-wrap items-center gap-3">
													<h3 className="text-lg font-medium text-foreground">{syllabus.title}</h3>
													<span className="inline-flex items-center rounded-full bg-primary/10 px-2.5 py-0.5 text-xs font-medium capitalize text-primary">
														{syllabus.status}
													</span>
												</div>
												<div className="mt-1 flex flex-wrap items-center gap-2 text-sm text-muted-foreground">
													<span>{syllabus.subject}</span>
													<span>·</span>
													<span>{syllabus.term}</span>
													<span>·</span>
													<span>{syllabus.class || "No class"}</span>
													<span>·</span>
													<span>{syllabus.weeks} {syllabus.weeks === 1 ? "week" : "weeks"}</span>
												</div>
												{syllabus.description && (
													<p className="mt-2 text-sm text-muted-foreground">{syllabus.description}</p>
												)}
												<div className="mt-2 flex flex-wrap items-center gap-4 text-xs text-muted-foreground">
													<span>Created: {syllabus.dateCreated}</span>
													<span>Modified: {syllabus.lastModified}</span>
												</div>
											</div>

											<div className="flex items-center gap-2">
												<Link
													href={`/syllabus/view?id=${syllabus.id}`}
													className="rounded-md px-3 py-2 text-sm font-medium text-primary transition-colors hover:bg-primary/10"
												>
													View
												</Link>
												{isAdmin && (
													<>
														<Link
															href={`/syllabus/edit?id=${syllabus.id}`}
															className="rounded-md px-3 py-2 text-sm font-medium text-foreground transition-colors hover:bg-muted"
														>
															Edit
														</Link>
														<button
															onClick={() => handleDeleteSyllabus(syllabus)}
															disabled={deletingId === syllabus.id}
															className="rounded-md px-3 py-2 text-sm font-medium text-destructive transition-colors hover:bg-destructive/5 disabled:opacity-50"
														>
															{deletingId === syllabus.id ? "Deleting…" : "Delete"}
														</button>
													</>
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

export default function SyllabusPage() {
	return (
		<ProtectedRoute>
			<SyllabusContent />
		</ProtectedRoute>
	);
}
