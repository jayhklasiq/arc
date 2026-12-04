"use client";

import { Suspense, useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import Link from "next/link";
import ProtectedRoute from "@/components/ProtectedRoute";
import Sidebar from "@/components/Sidebar";
import { useAuth } from "@/contexts/AuthContext";

function SyllabusDetail() {
	const { user } = useAuth();
	const searchParams = useSearchParams();
	const syllabusId = searchParams.get("id");

	const [syllabus, setSyllabus] = useState(null);
	const [isLoading, setIsLoading] = useState(true);
	const [notice, setNotice] = useState("");
	const isAdmin = user?.role === "admin";

	useEffect(() => {
		if (!syllabusId) {
			setIsLoading(false);
			return;
		}

		async function load() {
			try {
				const res = await fetch(`/api/syllabi/${syllabusId}`, { cache: "no-store" });
				const data = await res.json().catch(() => ({}));

				if (!res.ok || !data.syllabus) {
					setNotice(data.message || "Could not load that syllabus.");
					return;
				}

				setSyllabus(data.syllabus);
			} catch (error) {
				console.error("Could not load syllabus:", error);
				setNotice("Could not load that syllabus.");
			} finally {
				setIsLoading(false);
			}
		}

		load();
	}, [syllabusId]);

	if (isLoading) {
		return (
			<div className="flex items-center justify-center py-24">
				<div className="animate-spin rounded-full h-12 w-12 border-t-2 border-b-2 border-primary"></div>
			</div>
		);
	}

	if (!syllabus) {
		return (
			<div className="mx-auto max-w-3xl rounded-lg border border-border bg-background p-10 text-center">
				<h1 className="text-2xl font-bold text-foreground">Syllabus not found</h1>
				<p className="mt-2 text-sm text-muted-foreground">{notice || "Choose a syllabus from the list."}</p>
				<Link href="/syllabus" className="mt-6 inline-block rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground hover:bg-primary-hover">
					Back to syllabus management
				</Link>
			</div>
		);
	}

	const weekTopics = syllabus.weekTopics || [];
	const sections = [
		["Description", syllabus.description],
		["Learning outcomes", syllabus.learningOutcomes],
		["Resources", syllabus.resources],
	];

	return (
		<div className="mx-auto max-w-4xl px-4 sm:px-6 lg:px-8">
			<div className="mb-8 flex flex-wrap items-center justify-between gap-4">
				<div>
					<div className="flex items-center space-x-3">
						<h1 className="text-3xl font-bold text-foreground">{syllabus.title}</h1>
						<span className="inline-flex items-center rounded-full bg-primary/10 px-2.5 py-0.5 text-xs font-medium capitalize text-primary">
							{syllabus.status}
						</span>
					</div>
					<p className="mt-1 text-muted-foreground">
						{syllabus.subject} · {syllabus.class || "No class"} · {syllabus.term} · {syllabus.weeks} weeks
					</p>
				</div>
				<div className="flex items-center gap-3">
					<Link href="/syllabus" className="rounded-md border border-border px-4 py-2 text-sm font-medium text-foreground hover:bg-background">
						Back
					</Link>
					{isAdmin && (
						<Link href={`/syllabus/edit?id=${syllabus.id}`} className="rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground hover:bg-primary-hover">
							Edit syllabus
						</Link>
					)}
				</div>
			</div>

			<div className="space-y-6">
				{sections.map(([label, value]) => {
					const items = Array.isArray(value) ? value : null;

					return (
						<div key={label} className="rounded-lg border border-border bg-background p-6">
							<h2 className="mb-3 text-lg font-semibold text-foreground">{label}</h2>
							{items ? (
								items.length > 0 ? (
									<ul className="list-disc space-y-2 pl-5 text-sm text-foreground">
										{items.map((item, index) => (
											<li key={index}>{item}</li>
										))}
									</ul>
								) : (
									<p className="text-sm text-muted-foreground">Nothing recorded.</p>
								)
							) : value ? (
								<p className="whitespace-pre-wrap text-sm text-foreground">{value}</p>
							) : (
								<p className="text-sm text-muted-foreground">Nothing recorded.</p>
							)}
						</div>
					);
				})}

				<div className="rounded-lg border border-border bg-background p-6">
					<div className="mb-3 flex flex-wrap items-baseline justify-between gap-2">
						<h2 className="text-lg font-semibold text-foreground">Week plan</h2>
						<p className="text-sm text-muted-foreground">{syllabus.weeks} weeks</p>
					</div>
					<ol className="space-y-2 text-sm text-foreground">
						{weekTopics.map((topic, index) => (
							<li key={index} className="flex gap-4 border-b border-border pb-2 last:border-0 last:pb-0">
								<span className="w-16 shrink-0 text-xs font-medium uppercase tracking-wide text-muted-foreground">
									Week {index + 1}
								</span>
								<span className={topic ? "" : "text-muted-foreground"}>
									{topic || "No topic set"}
								</span>
							</li>
						))}
					</ol>
				</div>

				<div className="grid grid-cols-1 gap-4 text-sm md:grid-cols-3">
					<div className="rounded-lg border border-border bg-background p-4">
						<h3 className="text-xs font-medium uppercase tracking-wide text-muted-foreground">Created by</h3>
						<p className="mt-1 text-foreground">{syllabus.createdBy || "—"}</p>
					</div>
					<div className="rounded-lg border border-border bg-background p-4">
						<h3 className="text-xs font-medium uppercase tracking-wide text-muted-foreground">Created</h3>
						<p className="mt-1 text-foreground">{syllabus.dateCreated || "—"}</p>
					</div>
					<div className="rounded-lg border border-border bg-background p-4">
						<h3 className="text-xs font-medium uppercase tracking-wide text-muted-foreground">Last modified</h3>
						<p className="mt-1 text-foreground">{syllabus.lastModified || "—"}</p>
					</div>
				</div>
			</div>
		</div>
	);
}

export default function ViewSyllabusPage() {
	return (
		<ProtectedRoute>
			<div className="min-h-screen bg-muted">
				<Sidebar />
				<main className="py-8 md:ml-64">
					<Suspense
						fallback={
							<div className="flex items-center justify-center py-24">
								<div className="animate-spin rounded-full h-12 w-12 border-t-2 border-b-2 border-primary"></div>
							</div>
						}
					>
						<SyllabusDetail />
					</Suspense>
				</main>
			</div>
		</ProtectedRoute>
	);
}
