"use client";

import { useEffect, useState } from "react";
import { useRouter, useParams } from "next/navigation";
import ProtectedRoute from "@/components/ProtectedRoute";
import FormInput from "@/components/FormInput";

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
	subjectsTaught: [],
	employmentStatus: "active",
	endDate: "",
};

const STATUS_TEXT = { active: "Active Employee", retired: "Retired", resigned: "Resigned" };

function EditTeacherContent() {
	const router = useRouter();
	const params = useParams();
	const teacherId = params.id;

	const [teacher, setTeacher] = useState(null);
	const [isLoading, setIsLoading] = useState(true);
	const [isSaving, setIsSaving] = useState(false);
	const [formData, setFormData] = useState(EMPTY_TEACHER);
	const [errors, setErrors] = useState({});
	const [notice, setNotice] = useState("");

	useEffect(() => {
		async function loadTeacher() {
			try {
				const res = await fetch(`/api/teachers/${teacherId}`, { cache: "no-store" });
				const data = await res.json().catch(() => ({}));
				const found = data.teacher;

				if (!res.ok || !found) return;

				setTeacher(found);
				setFormData({
					firstName: found.firstName || "",
					middleName: found.middleName || "",
					lastName: found.lastName || "",
					age: found.age ?? "",
					phoneNumber: found.phoneNumber || "",
					workEmail: found.workEmail || "",
					personalEmail: found.personalEmail || "",
					qualifications: found.qualifications || "",
					hireDate: found.hireDate || "",
					subjectsTaught: found.subjectsTaught || [],
					employmentStatus: found.employmentStatus || "active",
					endDate: found.endDate || "",
				});
			} catch (error) {
				console.error("Error loading teacher data:", error);
			} finally {
				setIsLoading(false);
			}
		}

		if (teacherId) loadTeacher();
		else setIsLoading(false);
	}, [teacherId]);

	const handleInputChange = (event) => {
		const { name, value } = event.target;

		setFormData((previous) => {
			const next = { ...previous, [name]: value };

			if (name === "employmentStatus" && value === "active") next.endDate = "";

			return next;
		});

		if (errors[name]) {
			setErrors((previous) => ({ ...previous, [name]: "" }));
		}
	};

	const handleSubjectsChange = (event) => {
		const subjects = event.target.value
			.split(",")
			.map((subject) => subject.trim())
			.filter((subject) => subject.length > 0);

		setFormData((previous) => ({ ...previous, subjectsTaught: subjects }));
	};

	const validateForm = () => {
		const nextErrors = {};

		if (!formData.firstName.trim()) nextErrors.firstName = "First name is required";
		if (!formData.lastName.trim()) nextErrors.lastName = "Last name is required";

		if (!formData.workEmail.trim()) {
			nextErrors.workEmail = "Work email is required";
		} else if (!/\S+@\S+\.\S+/.test(formData.workEmail)) {
			nextErrors.workEmail = "Please enter a valid email address";
		}

		if (formData.personalEmail && !/\S+@\S+\.\S+/.test(formData.personalEmail)) {
			nextErrors.personalEmail = "Please enter a valid email address";
		}

		if (formData.age && (isNaN(formData.age) || formData.age < 18 || formData.age > 100)) {
			nextErrors.age = "Please enter a valid age between 18 and 100";
		}

		if (formData.employmentStatus !== "active") {
			if (!formData.endDate.trim()) {
				const statusText = formData.employmentStatus === "retired" ? "retirement" : "resignation";
				nextErrors.endDate = `End date is required when employment status is ${statusText}`;
			} else if (formData.hireDate && new Date(formData.endDate) < new Date(formData.hireDate)) {
				nextErrors.endDate = "End date cannot be before hire date";
			}
		}

		setErrors(nextErrors);
		return Object.keys(nextErrors).length === 0;
	};

	const handleSubmit = async (event) => {
		event.preventDefault();

		if (!validateForm()) return;

		setIsSaving(true);
		setNotice("");

		try {
			const res = await fetch(`/api/teachers/${teacherId}`, {
				method: "PATCH",
				headers: { "Content-Type": "application/json" },
				body: JSON.stringify(formData),
			});
			const data = await res.json().catch(() => ({}));

			if (!res.ok) {
				if (data.errors) setErrors(data.errors);

				setNotice(data.message || "Could not save this profile. Please try again.");
				return;
			}

			router.push("/teachers");
		} catch (error) {
			console.error("Error saving teacher data:", error);
			setNotice("Could not save this profile. Please try again.");
		} finally {
			setIsSaving(false);
		}
	};

	const handleDelete = async () => {
		if (!window.confirm("Are you sure you want to delete this teacher's profile? This removes their access and cannot be undone.")) {
			return;
		}

		try {
			const res = await fetch(`/api/teachers/${teacherId}`, { method: "DELETE" });
			const data = await res.json().catch(() => ({}));

			if (!res.ok) {
				setNotice(data.message || "Could not delete this profile. Please try again.");
				return;
			}

			router.push("/teachers");
		} catch (error) {
			console.error("Error deleting teacher:", error);
			setNotice("Could not delete this profile. Please try again.");
		}
	};

	if (isLoading) {
		return (
			<div className="min-h-screen flex items-center justify-center">
				<div className="animate-spin rounded-full h-12 w-12 border-t-2 border-b-2 border-primary"></div>
			</div>
		);
	}

	if (!teacher) {
		return (
			<div className="min-h-screen bg-muted flex items-center justify-center">
				<div className="text-center">
					<h1 className="text-2xl font-bold text-foreground mb-4">Teacher not found</h1>
					<p className="text-muted-foreground mb-6">This teacher is not on your school's staff.</p>
					<button
						onClick={() => router.push("/teachers")}
						className="rounded-md bg-primary px-6 py-2 text-primary-foreground hover:bg-primary-hover"
					>
						Back to teachers
					</button>
				</div>
			</div>
		);
	}

	return (
		<div className="min-h-screen bg-muted py-8 md:ml-64">
			<div className="mx-auto max-w-4xl px-4 sm:px-6 lg:px-8">
				<div className="mb-8 flex flex-wrap items-center justify-between gap-4">
					<div className="flex items-center space-x-4">
						<button
							onClick={() => router.push("/teachers")}
							className="rounded-md p-2 text-muted-foreground transition-colors hover:bg-background hover:text-foreground"
							aria-label="Back to teachers"
						>
							<svg className="h-5 w-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
								<path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M15 19l-7-7 7-7" />
							</svg>
						</button>
						<div>
							<h1 className="text-3xl font-bold text-foreground">Edit teacher profile</h1>
							<p className="mt-1 text-muted-foreground">
								Update {teacher.firstName} {teacher.lastName}'s information
							</p>
						</div>
					</div>

					<button
						onClick={handleDelete}
						className="rounded-md border border-destructive/40 px-4 py-2 text-sm font-medium text-destructive transition-colors hover:bg-destructive/5"
					>
						Delete teacher
					</button>
				</div>

				{notice && (
					<p role="alert" className="mb-4 rounded-md border border-destructive/30 bg-destructive/5 px-4 py-3 text-sm text-destructive">
						{notice}
					</p>
				)}

				<div className="overflow-hidden rounded-lg border border-border bg-background">
					<form onSubmit={handleSubmit} className="space-y-6 p-6">
						<div>
							<h2 className="mb-4 text-lg font-semibold text-foreground">Employment status</h2>

							<div className="grid grid-cols-1 gap-4 md:grid-cols-2">
								<div>
									<label htmlFor="employmentStatus" className="mb-1 block text-sm font-medium text-foreground">
										Employment status
									</label>
									<select
										id="employmentStatus"
										name="employmentStatus"
										value={formData.employmentStatus}
										onChange={handleInputChange}
										className="w-full rounded-md border border-border bg-background px-3 py-2 text-sm text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
									>
										<option value="active">Active (currently employed)</option>
										<option value="retired">Retired</option>
										<option value="resigned">Resigned</option>
									</select>
								</div>

								{formData.employmentStatus !== "active" && (
									<FormInput
										label={`${formData.employmentStatus === "retired" ? "Retirement" : "Resignation"} date`}
										name="endDate"
										type="date"
										value={formData.endDate}
										onChange={handleInputChange}
										error={errors.endDate}
										required
									/>
								)}
							</div>

							{formData.employmentStatus !== "active" && (
								<div className="mt-2 rounded-md border border-border bg-muted p-3 text-sm text-muted-foreground">
									Assigned class and subjects are cleared when a teacher is no longer active.
								</div>
							)}
						</div>

						<div>
							<h2 className="mb-4 text-lg font-semibold text-foreground">Personal information</h2>

							<div className="grid grid-cols-1 gap-4 md:grid-cols-3">
								<FormInput label="First name" name="firstName" value={formData.firstName} onChange={handleInputChange} error={errors.firstName} required />
								<FormInput label="Middle name" name="middleName" value={formData.middleName} onChange={handleInputChange} />
								<FormInput label="Last name" name="lastName" value={formData.lastName} onChange={handleInputChange} error={errors.lastName} required />
							</div>

							<div className="mt-4 grid grid-cols-1 gap-4 md:grid-cols-2">
								<FormInput label="Age" name="age" type="number" min="18" max="100" value={formData.age} onChange={handleInputChange} error={errors.age} />
								<FormInput label="Phone number" name="phoneNumber" value={formData.phoneNumber} onChange={handleInputChange} error={errors.phoneNumber} />
							</div>
						</div>

						<div>
							<h2 className="mb-4 text-lg font-semibold text-foreground">Contact information</h2>

							<div className="grid grid-cols-1 gap-4 md:grid-cols-2">
								<FormInput label="Work email" name="workEmail" type="email" value={formData.workEmail} onChange={handleInputChange} error={errors.workEmail} required />
								<FormInput label="Personal email" name="personalEmail" type="email" value={formData.personalEmail} onChange={handleInputChange} error={errors.personalEmail} />
							</div>
						</div>

						<div>
							<h2 className="mb-4 text-lg font-semibold text-foreground">Professional information</h2>

							<div className="grid grid-cols-1 gap-4 md:grid-cols-2">
								<FormInput label="Qualifications" name="qualifications" value={formData.qualifications} onChange={handleInputChange} placeholder="e.g. B.Ed, M.A. in Mathematics" />
								<FormInput label="Hire date" name="hireDate" type="date" value={formData.hireDate} onChange={handleInputChange} />
							</div>

							<div className="mt-4 grid grid-cols-1 gap-4 md:grid-cols-2">
<div className="rounded-md border border-border bg-muted/50 p-3">
<p className="text-sm font-medium text-foreground">Classroom duty</p>
<p className="mt-1 text-sm text-muted-foreground">
{formData.employmentStatus !== "active"
? `Not applicable for ${STATUS_TEXT[formData.employmentStatus].toLowerCase()} teachers.`
: teacher.classroomTeacher
? `In charge of ${teacher.assignedClass || "a class"}. Appoint or relieve them on the Teachers page.`
: "Subject teacher. Appoint them as a classroom teacher on the Teachers page."}
</p>
</div>
								<div>
									<label htmlFor="subjectsTaught" className="mb-1 block text-sm font-medium text-foreground">
										Subjects taught
									</label>
									<input
										id="subjectsTaught"
										type="text"
										value={formData.subjectsTaught.join(", ")}
										onChange={handleSubjectsChange}
										placeholder="e.g. Mathematics, Science, English"
										disabled={formData.employmentStatus !== "active"}
										className="w-full rounded-md border border-border bg-background px-3 py-2 text-sm text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:bg-muted disabled:text-muted-foreground"
									/>
									<p className="mt-1 text-xs text-muted-foreground">
										{formData.employmentStatus !== "active"
											? `Subjects are not applicable for ${STATUS_TEXT[formData.employmentStatus].toLowerCase()} teachers`
											: "Separate subjects with commas"}
									</p>
								</div>
							</div>
						</div>

						<div className="flex justify-end space-x-4 border-t border-border pt-6">
							<button
								type="button"
								onClick={() => router.back()}
								className="rounded-md border border-border px-6 py-2 text-sm font-medium text-foreground transition-colors hover:bg-muted"
							>
								Cancel
							</button>
							<button
								type="submit"
								disabled={isSaving}
								className="rounded-md bg-primary px-6 py-2 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary-hover disabled:cursor-not-allowed disabled:opacity-50"
							>
								{isSaving ? "Saving…" : "Save changes"}
							</button>
						</div>
					</form>
				</div>
			</div>
		</div>
	);
}

export default function EditTeacherPage() {
	return (
		<ProtectedRoute>
			<EditTeacherContent />
		</ProtectedRoute>
	);
}
