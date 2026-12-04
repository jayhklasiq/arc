"use client";

import { Suspense, useEffect, useState } from "react";
import { useSearchParams, useRouter } from "next/navigation";
import ProtectedRoute from "@/components/ProtectedRoute";
import Sidebar from "@/components/Sidebar";
import { useAuth } from "@/contexts/AuthContext";

const STATUS_STYLES = {
	draft: "bg-muted text-muted-foreground",
	pending: "bg-primary/10 text-primary",
	approved: "bg-primary text-primary-foreground",
	rejected: "bg-destructive/10 text-destructive",
};

function LessonPlanDetail() {
	const { user, loading } = useAuth();
	const router = useRouter();
	const searchParams = useSearchParams();
	const planId = searchParams.get("id");

	const [plan, setPlan] = useState(null);
	const [isLoading, setIsLoading] = useState(true);
	const [notice, setNotice] = useState("");

	const isAdmin = user?.role === "admin";

	useEffect(() => {
		if (!planId) {
			setIsLoading(false);
			return;
		}

		async function load() {
			try {
				const res = await fetch(`/api/lesson-plans/${planId}`, { cache: "no-store" });
				const data = await res.json().catch(() => ({}));

				if (!res.ok || !data.lessonPlan) {
					setNotice(data.message || "Could not load that lesson note.");
					return;
				}

				setPlan(data.lessonPlan);
			} catch (error) {
				console.error("Could not load lesson note:", error);
				setNotice("Could not load that lesson note.");
			} finally {
				setIsLoading(false);
			}
		}

		load();
	}, [planId]);

	if (loading || isLoading) {
		return (
			<div className="flex items-center justify-center py-24">
				<div className="animate-spin rounded-full h-12 w-12 border-t-2 border-b-2 border-primary"></div>
			</div>
		);
	}

	if (!plan) {
		return (
			<div className="mx-auto max-w-3xl rounded-lg border border-border bg-background p-10 text-center">
				<h1 className="text-2xl font-bold text-foreground">Lesson note not found</h1>
				<p className="mt-2 text-sm text-muted-foreground">
					{notice || "Choose a lesson note from the list."}
				</p>
				<Link href="/lesson-plans" className="mt-6 inline-block rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground hover:bg-primary-hover">
					Back to lesson notes
				</Link>
			</div>
		);
	}

	const canEdit =
		isAdmin || (plan.teacherId === user?.id && ["draft", "rejected"].includes(plan.status));

	return (
		<div className="mx-auto max-w-4xl px-4 sm:px-6 lg:px-8">
			<div className="mb-8 flex flex-wrap items-center justify-between gap-4">
				<div>
					<div className="flex flex-wrap items-center gap-3">
						<h1 className="text-3xl font-bold text-foreground">{plan.title}</h1>
						<span className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium capitalize ${STATUS_STYLES[plan.status] || STATUS_STYLES.draft}`}>
							{plan.status}
						</span>
					</div>
					<p className="mt-1 text-sm text-muted-foreground">
						{plan.subject} · {plan.class} · {plan.week ? `Week ${plan.week}` : "No week"} · {plan.duration}
					</p>
				</div>
				<div className="flex items-center gap-3">
					<Link href="/lesson-plans" className="rounded-md border border-border px-4 py-2 text-sm font-medium text-foreground hover:bg-background">
						Back
					</Link>
					{canEdit && (
						<Link href={`/lesson-plans/edit?plan=${plan.id}`} className="rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground hover:bg-primary-hover">
							Edit lesson note
						</Link>
					)}
				</div>
			</div>

			<div className="space-y-6">
				<div className="grid grid-cols-1 gap-4 text-sm md:grid-cols-3">
					{[
						["Topic for the week", plan.topic || "No topic recorded"],
						["Teacher in charge", plan.teacher || "—"],
						["Created", plan.dateCreated || "—"],
						["Last modified", plan.lastModified || "—"],
						["Approved by", plan.approvedBy || "—"],
						["Submitted", plan.submittedDate || "—"],
					].map(([label, value]) => (
						<div key={label} className="rounded-lg border border-border bg-background p-4">
							<h2 className="text-xs font-medium uppercase tracking-wide text-muted-foreground">{label}</h2>
							<p className="mt-1 text-foreground">{value}</p>
						</div>
					))}
				</div>

				<div className="rounded-lg border border-border bg-background p-6">
					<h2 className="mb-3 text-lg font-semibold text-foreground">Learning objectives</h2>
					{plan.objectives?.length ? (
						<ul className="list-disc space-y-2 pl-5 text-sm text-foreground">
							{plan.objectives.map((objective, index) => (
								<li key={index}>{objective}</li>
							))}
						</ul>
					) : (
						<p className="text-sm text-muted-foreground">No objectives recorded.</p>
					)}
				</div>

				<div className="rounded-lg border border-border bg-background p-6">
					<h2 className="mb-3 text-lg font-semibold text-foreground">Materials and resources</h2>
					{plan.materials?.length ? (
						<ul className="list-disc space-y-2 pl-5 text-sm text-foreground">
							{plan.materials.map((material, index) => (
								<li key={index}>{material}</li>
							))}
						</ul>
					) : (
						<p className="text-sm text-muted-foreground">No materials recorded.</p>
					)}
				</div>

				{plan.rejectionReason && (
					<div className="rounded-lg border border-destructive/30 bg-destructive/5 p-6">
						<h2 className="mb-2 text-lg font-semibold text-destructive">Sent back for changes</h2>
						<p className="text-sm text-destructive">{plan.rejectionReason}</p>
					</div>
				)}
			</div>
		</div>
	);
}

// useSearchParams needs a Suspense boundary so the page can still be
// prerendered at build time.
export default function ViewLessonPlanPage() {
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
						<LessonPlanDetail />
					</Suspense>
				</main>
			</div>
		</ProtectedRoute>
	);
}
