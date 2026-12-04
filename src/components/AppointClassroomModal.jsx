"use client";

import { useEffect, useMemo, useState } from "react";
import { classOptionsFor } from "@/lib/classes";

/**
 * Appoints one teacher as the classroom teacher of a class. An administrator
 * does this from the teachers list; relieving them happens there too. A teacher
 * keeps the subjects they teach either way.
 */
export default function AppointClassroomModal({ teacher, teachers = [], onClose, onDone }) {
	const [assignedClass, setAssignedClass] = useState("");
	const [errors, setErrors] = useState({});
	const [notice, setNotice] = useState("");
	const [isSaving, setIsSaving] = useState(false);

	const options = useMemo(() => classOptionsFor(teachers), [teachers]);

	useEffect(() => {
		if (!teacher) return;

		setAssignedClass(teacher.assignedClass || "");
		setErrors({});
		setNotice("");
	}, [teacher]);

	useEffect(() => {
		if (!teacher) return;

		const onKeyDown = (event) => {
			if (event.key === "Escape") onClose();
		};

		window.addEventListener("keydown", onKeyDown);
		return () => window.removeEventListener("keydown", onKeyDown);
	}, [teacher, onClose]);

	if (!teacher) return null;

	const submit = async (event) => {
		event.preventDefault();

		if (!assignedClass) {
			setErrors({ class: "Choose the class they will be in charge of" });
			return;
		}

		setIsSaving(true);
		setErrors({});
		setNotice("");

		try {
			const res = await fetch(`/api/teachers/${teacher.id}/classroom`, {
				method: "POST",
				headers: { "Content-Type": "application/json" },
				body: JSON.stringify({ class: assignedClass }),
			});
			const data = await res.json().catch(() => ({}));

			if (!res.ok) {
				setNotice(data.message || "Could not appoint that teacher. Please try again.");
				return;
			}

			onDone(data);
		} catch (error) {
			console.error("Could not appoint classroom teacher:", error);
			setNotice("Could not appoint that teacher. Please try again.");
		} finally {
			setIsSaving(false);
		}
	};

	return (
		<div className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-gray-900/40 p-4 py-10">
			<div
				role="dialog"
				aria-modal="true"
				aria-labelledby="appoint-classroom-title"
				className="w-full max-w-lg rounded-lg border border-border bg-background shadow-lg"
			>
				<div className="flex items-start justify-between gap-4 border-b border-border px-6 py-4">
					<div>
						<h2 id="appoint-classroom-title" className="text-lg font-semibold text-foreground">
							Appoint as classroom teacher
						</h2>
						<p className="mt-1 text-sm text-muted-foreground">
							{teacher.name} stays a subject teacher and also becomes the classroom teacher, or
							facilitator, of one class.
						</p>
					</div>
					<button
						type="button"
						onClick={onClose}
						className="rounded-md p-2 text-muted-foreground transition-colors hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
						aria-label="Close"
					>
						<svg className="h-5 w-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
							<path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M6 18L18 6M6 6l12 12" />
						</svg>
					</button>
				</div>

				<form onSubmit={submit} className="space-y-4 px-6 py-5" noValidate>
					{notice && (
						<p
							role="alert"
							className="rounded-md border border-destructive/30 bg-destructive/5 px-3 py-2 text-sm text-destructive"
						>
							{notice}
						</p>
					)}

					<div>
						<label htmlFor="classroom-class" className="mb-1 block text-sm font-medium text-foreground">
							Class they are in charge of <span className="text-destructive">*</span>
						</label>
						<select
							id="classroom-class"
							value={assignedClass}
							onChange={(event) => {
								setAssignedClass(event.target.value);
								setErrors({});
							}}
							aria-invalid={errors.class ? "true" : undefined}
							aria-describedby={errors.class ? "classroom-class-error" : undefined}
							className={`w-full rounded-md border bg-background px-3 py-2 text-sm text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring ${
								errors.class ? "border-destructive" : "border-border"
							}`}
						>
							<option value="">Select a class</option>
							{options.map((name) => (
								<option key={name} value={name}>
									{name}
								</option>
							))}
						</select>
						{errors.class ? (
							<p id="classroom-class-error" className="mt-1 text-sm text-destructive">
								{errors.class}
							</p>
						) : (
							<p className="mt-1 text-xs text-muted-foreground">
								Each class has one classroom teacher, and they need the subjects they teach first.
							</p>
						)}
					</div>

					<div className="flex justify-end gap-3 border-t border-border pt-5">
						<button
							type="button"
							onClick={onClose}
							disabled={isSaving}
							className="rounded-md border border-border px-4 py-2 text-sm font-medium text-foreground transition-colors hover:bg-muted disabled:opacity-50"
						>
							Cancel
						</button>
						<button
							type="submit"
							disabled={isSaving}
							className="rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary-hover disabled:cursor-not-allowed disabled:opacity-60"
						>
							{isSaving ? "Appointing…" : "Appoint"}
						</button>
					</div>
				</form>
			</div>
		</div>
	);
}
