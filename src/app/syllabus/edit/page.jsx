"use client";

import { Suspense } from "react";
import { useSearchParams } from "next/navigation";
import ProtectedRoute from "@/components/ProtectedRoute";
import Sidebar from "@/components/Sidebar";
import SyllabusForm from "@/components/SyllabusForm";

function EditSyllabusContent() {
	const searchParams = useSearchParams();
	const syllabusId = searchParams.get("id");

	return <SyllabusForm syllabusId={syllabusId} />;
}

export default function EditSyllabusPage() {
	return (
		<ProtectedRoute requiredRole="admin">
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
						<EditSyllabusContent />
					</Suspense>
				</main>
			</div>
		</ProtectedRoute>
	);
}
