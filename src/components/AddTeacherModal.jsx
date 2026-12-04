"use client";

import { useEffect, useState } from "react";

const EMPTY_TEACHER = {
	firstName: "",
	middleName: "",
	lastName: "",
	age: "",
	phoneNumber: "",
	workEmail: "",
	personalEmail: "",
	qualifications: "",
	hireDate: "",
	subjectsTaught: "",
};

/**
 * Adds one teacher to the school. The API creates the account and emails a
 * sign-in link and code to the work and personal addresses.
 */
export default function AddTeacherModal({ isOpen, onClose, onCreated }) {
	const [values, setValues] = useState(EMPTY_TEACHER);
	const [errors, setErrors] = useState({});
	const [formError, setFormError] = useState("");
	const [isSubmitting, setIsSubmitting] = useState(false);

	useEffect(() => {
		if (!isOpen) return;

		setValues(EMPTY_TEACHER);
		setErrors({});
		setFormError("");
	}, [isOpen]);

	useEffect(() => {
		if (!isOpen) return;

		const onKeyDown = (event) => {
			if (event.key === "Escape") onClose();
		};

		window.addEventListener("keydown", onKeyDown);
		return () => window.removeEventListener("keydown", onKeyDown);
	}, [isOpen, onClose]);

	if (!isOpen) return null;

	const update = (event) => {
		const { name, value } = event.target;

		setValues((previous) => ({ ...previous, [name]: value }));

		if (errors[name]) {
			setErrors((previous) => ({ ...previous, [name]: "" }));
		}
	};

	const handleSubmit = async (event) => {
		event.preventDefault();

		setIsSubmitting(true);
		setFormError("");
		setErrors({});

		try {
			const res = await fetch("/api/teachers", {
				method: "POST",
				headers: { "Content-Type": "application/json" },
				body: JSON.stringify({ teachers: [values] }),
			});
			const data = await res.json().catch(() => ({}));

			if (!res.ok) {
				const first = data.skipped?.[0];

				if (first?.errors) setErrors(first.errors);

				setFormError(first?.message || data.message || "Could not add the teacher. Please try again.");
				return;
			}

			onCreated(data);
		} catch (error) {
			setFormError(error.message || "Could not add the teacher. Please try again.");
		} finally {
			setIsSubmitting(false);
		}
	};

	return (
		<div className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-gray-900/40 p-4 py-10">
			<div
				role="dialog"
				aria-modal="true"
				aria-labelledby="add-teacher-title"
				className="w-full max-w-2xl rounded-lg border border-border bg-background shadow-lg"
			>
				<div className="flex items-start justify-between gap-4 border-b border-border px-6 py-4">
					<div>
						<h2 id="add-teacher-title" className="text-lg font-semibold text-foreground">
							Add teacher
						</h2>
						<p className="mt-1 text-sm text-muted-foreground">
							They get a sign-in link and code at their work and personal email, and can sign in
							with either address.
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

				<form onSubmit={handleSubmit} className="px-6 py-5" noValidate>
					{formError && (
						<p role="alert" className="mb-4 rounded-md border border-destructive/30 bg-destructive/5 px-3 py-2 text-sm text-destructive">
							{formError}
						</p>
					)}

					<fieldset className="space-y-4">
						<legend className="sr-only">Personal information</legend>

						<div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
							<Field label="First name" name="firstName" value={values.firstName} onChange={update} error={errors.firstName} autoComplete="given-name" required />
							<Field label="Middle name" name="middleName" value={values.middleName} onChange={update} error={errors.middleName} autoComplete="additional-name" />
							<Field label="Last name" name="lastName" value={values.lastName} onChange={update} error={errors.lastName} autoComplete="family-name" required />
						</div>

						<div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
							<Field label="Age" name="age" type="number" min="18" max="100" value={values.age} onChange={update} error={errors.age} />
							<Field label="Phone number" name="phoneNumber" type="tel" value={values.phoneNumber} onChange={update} error={errors.phoneNumber} autoComplete="tel" />
						</div>

						<div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
							<Field label="Work email" name="workEmail" type="email" value={values.workEmail} onChange={update} error={errors.workEmail} autoComplete="email" required />
							<Field label="Personal email" name="personalEmail" type="email" value={values.personalEmail} onChange={update} error={errors.personalEmail} />
						</div>

						<div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
							<Field label="Hire date" name="hireDate" type="date" value={values.hireDate} onChange={update} error={errors.hireDate} />
						</div>

						<Field label="Qualifications" name="qualifications" value={values.qualifications} onChange={update} error={errors.qualifications} placeholder="e.g. B.Ed, M.A. in Mathematics" />

						<Field label="Subjects taught" name="subjectsTaught" value={values.subjectsTaught} onChange={update} error={errors.subjectsTaught} hint="Separate subjects with commas" placeholder="e.g. Mathematics, Science" />
					</fieldset>

					<div className="mt-6 flex justify-end gap-3 border-t border-border pt-5">
						<button
							type="button"
							onClick={onClose}
							disabled={isSubmitting}
							className="rounded-md border border-border px-4 py-2 text-sm font-medium text-foreground transition-colors hover:bg-muted disabled:opacity-50"
						>
							Cancel
						</button>
						<button
							type="submit"
							disabled={isSubmitting}
							className="rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary-hover disabled:cursor-not-allowed disabled:opacity-60"
						>
							{isSubmitting ? "Adding teacher…" : "Add teacher"}
						</button>
					</div>
				</form>
			</div>
		</div>
	);
}

function Field({ label, name, error, hint, required, ...props }) {
	return (
		<div>
			<label htmlFor={name} className="block text-sm font-medium text-foreground">
				{label}
				{required && <span className="text-destructive"> *</span>}
			</label>
			<input
				id={name}
				name={name}
				aria-invalid={error ? "true" : undefined}
				aria-describedby={error ? `${name}-error` : undefined}
				className={`mt-1 w-full rounded-md border bg-background px-3 py-2 text-sm text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring ${
					error ? "border-destructive" : "border-border"
				}`}
				{...props}
			/>
			{hint && !error && <p className="mt-1 text-xs text-muted-foreground">{hint}</p>}
			{error && (
				<p id={`${name}-error`} className="mt-1 text-sm text-destructive">
					{error}
				</p>
			)}
		</div>
	);
}
