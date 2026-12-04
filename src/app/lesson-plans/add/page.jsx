"use client";

import ProtectedRoute from "@/components/ProtectedRoute";
import Sidebar from "@/components/Sidebar";
import LessonPlanForm from "@/components/LessonPlanForm";

export default function AddLessonPlanPage() {
	return (
		<ProtectedRoute>
			<div className="min-h-screen bg-muted">
				<Sidebar />
				<main className="py-8 md:ml-64">
					<LessonPlanForm />
				</main>
			</div>
		</ProtectedRoute>
	);
}
