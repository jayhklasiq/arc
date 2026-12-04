"use client";

import ProtectedRoute from "@/components/ProtectedRoute";
import Sidebar from "@/components/Sidebar";
import SyllabusForm from "@/components/SyllabusForm";

export default function AddSyllabusPage() {
	return (
		<ProtectedRoute requiredRole="admin">
			<div className="min-h-screen bg-muted">
				<Sidebar />
				<main className="py-8 md:ml-64">
					<SyllabusForm />
				</main>
			</div>
		</ProtectedRoute>
	);
}
