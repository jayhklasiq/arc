"use client";

import { Suspense } from "react";
import { useSearchParams } from "next/navigation";
import ProtectedRoute from "@/components/ProtectedRoute";
import Sidebar from "@/components/Sidebar";
import LessonPlanForm from "@/components/LessonPlanForm";

function EditLessonPlanContent() {
	const searchParams = useSearchParams();

	return <LessonPlanForm planId={searchParams.get("plan")} />;
}

// useSearchParams needs a Suspense boundary so the page can still be
// prerendered at build time.
export default function EditLessonPlanPage() {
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
						<EditLessonPlanContent />
					</Suspense>
				</main>
			</div>
		</ProtectedRoute>
	);
}
