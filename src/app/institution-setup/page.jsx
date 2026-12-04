"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import FormInput from "@/components/FormInput";
import { validateOnboardingPayload } from "@/lib/validation/onboarding";

const EMPTY_FORM = {
	schoolName: "",
	adminFirstName: "",
	adminLastName: "",
	adminPhone: "",
	adminEmailPersonal: "",
	adminEmailSchool: "",
};

function InstitutionSetupContent() {
	const [formData, setFormData] = useState(EMPTY_FORM);
	const [errors, setErrors] = useState({});
	const [submitError, setSubmitError] = useState("");
	const [isLoading, setIsLoading] = useState(false);
	const [onboarded, setOnboarded] = useState(null);
	const [access, setAccess] = useState(null);
	const router = useRouter();

	const handleChange = (e) => {
		const { name, value } = e.target;
		setFormData((prev) => ({ ...prev, [name]: value }));

		if (errors[name]) {
			setErrors((prev) => ({ ...prev, [name]: "" }));
		}
		if (submitError) setSubmitError("");
	};

	const handleSubmit = async (e) => {
		e.preventDefault();

		const { errors: validationErrors } = validateOnboardingPayload(formData);

		if (Object.keys(validationErrors).length > 0) {
			setErrors(validationErrors);
			return;
		}

		setErrors({});
		setSubmitError("");
		setIsLoading(true);

		try {
			const res = await fetch("/api/onboarding", {
				method: "POST",
				headers: { "Content-Type": "application/json" },
				body: JSON.stringify(formData),
			});

			let data = {};
			try {
				data = await res.json();
			} catch (_error) {
				data = {};
			}

			if (!res.ok) {
				if (data.errors) setErrors(data.errors);
				setSubmitError(data.message || "Onboarding failed. Please try again.");
				return;
			}

			// No session is created here: the admin signs in from the email we
			// send, so onboarding never lands anyone in the school dashboard.
			setAccess(data.access || null);
			setOnboarded({
				institution: data.institution,
				admin: data.admin,
				onboardedBy: data.institution.onboardedBy || null,
			});
		} catch (error) {
			console.error("Onboarding error:", error);
			setSubmitError("Could not reach the server. Check your connection and try again.");
		} finally {
			setIsLoading(false);
		}
	};

	if (onboarded) {
		const { institution, admin, onboardedBy } = onboarded;

		return (
			<div className="min-h-screen bg-gray-50 py-12 px-4 sm:px-6 lg:px-8">
				<div className="max-w-2xl mx-auto bg-white shadow-lg rounded-lg overflow-hidden">
					<div className="bg-[#037764] px-6 py-8 text-white">
						<div className="w-12 h-12 bg-white/15 rounded-full flex items-center justify-center mb-4">
							<svg className="w-7 h-7" fill="none" stroke="currentColor" viewBox="0 0 24 24">
								<path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
							</svg>
						</div>
						<h1 className="text-2xl font-bold">{institution.name} is onboarded</h1>
						<p className="text-white/80 mt-1">
							A sign-in link and a 6-character code were emailed to the administrator addresses below.
						</p>
					</div>

					<div className="px-6 py-8 space-y-6">
						<div>
							<h2 className="text-lg font-semibold text-gray-900 mb-4">School</h2>
							<dl className="divide-y divide-gray-100 border border-gray-200 rounded-lg">
								<div className="flex justify-between gap-4 px-4 py-3">
									<dt className="text-sm text-gray-500">School name</dt>
									<dd className="text-sm font-medium text-gray-900 text-right">{institution.name}</dd>
								</div>
								<div className="flex justify-between gap-4 px-4 py-3">
									<dt className="text-sm text-gray-500">School email domain</dt>
									<dd className="text-sm font-medium text-gray-900 text-right">@{institution.emailDomain}</dd>
								</div>
								<div className="flex justify-between gap-4 px-4 py-3">
									<dt className="text-sm text-gray-500">Institution ID</dt>
									<dd className="text-xs font-mono text-gray-700 text-right break-all">{institution.id}</dd>
								</div>
							</dl>
						</div>

						<div>
							<h2 className="text-lg font-semibold text-gray-900 mb-4">Administrator</h2>
							<dl className="divide-y divide-gray-100 border border-gray-200 rounded-lg">
								<div className="flex justify-between gap-4 px-4 py-3">
									<dt className="text-sm text-gray-500">Name</dt>
									<dd className="text-sm font-medium text-gray-900 text-right">{admin.name}</dd>
								</div>
								<div className="flex justify-between gap-4 px-4 py-3">
									<dt className="text-sm text-gray-500">School email</dt>
									<dd className="text-sm font-medium text-gray-900 text-right break-all">{admin.email}</dd>
								</div>
								<div className="flex justify-between gap-4 px-4 py-3">
									<dt className="text-sm text-gray-500">Personal email</dt>
									<dd className="text-sm font-medium text-gray-900 text-right break-all">{admin.personalEmail}</dd>
								</div>
								<div className="flex justify-between gap-4 px-4 py-3">
									<dt className="text-sm text-gray-500">Phone</dt>
									<dd className="text-sm font-medium text-gray-900 text-right">{admin.phone}</dd>
								</div>
							</dl>
						</div>

						<div>
							<h2 className="text-lg font-semibold text-gray-900 mb-4">Access</h2>
							<ul className="divide-y divide-gray-100 border border-gray-200 rounded-lg">
								{(access?.recipients || []).map((recipient) => (
									<li key={recipient.email} className="flex justify-between gap-4 px-4 py-3">
										<span className="text-sm text-gray-900 break-all">{recipient.email}</span>
										<span className="text-xs font-medium text-gray-500">
											{recipient.delivered ? "Sent" : "Not sent"}
										</span>
									</li>
								))}
								{!access?.recipients?.length && (
									<li className="px-4 py-3 text-sm text-gray-900 break-all">
										{admin.personalEmail} and {admin.email}
									</li>
								)}
							</ul>
							<p className="text-xs text-gray-500 mt-2">
								The link and code expire in 15 minutes and work once. There is no password — sign in
								with either address.
							</p>
							{access && !access.delivered && (
								<p className="text-xs text-gray-500 mt-1">
									Email delivery is not set up yet. In development the link and code are printed in
									the terminal running the server.
								</p>
							)}
						</div>

						<div className="flex flex-col sm:flex-row gap-3 pt-2">
							{onboardedBy && (
								<button
									type="button"
									onClick={() => router.push("/platform")}
									className="flex-1 flex justify-center py-3 px-4 rounded-md shadow-sm text-sm font-medium text-white bg-[#037764] hover:bg-[#025a4a] focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-[#037764]"
								>
									View onboarded schools
								</button>
							)}
							<button
								type="button"
								onClick={() => router.push("/login")}
								className={`flex-1 flex justify-center py-3 px-4 rounded-md text-sm font-medium focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-[#037764] ${
									onboardedBy
										? "border border-gray-300 text-gray-700 bg-white hover:bg-gray-50"
										: "shadow-sm text-white bg-[#037764] hover:bg-[#025a4a]"
								}`}
							>
								Go to sign in
							</button>
							<button
								type="button"
								onClick={() => {
									setOnboarded(null);
									setAccess(null);
									setFormData(EMPTY_FORM);
								}}
								className="flex-1 flex justify-center py-3 px-4 rounded-md border border-gray-300 text-sm font-medium text-gray-700 bg-white hover:bg-gray-50"
							>
								Onboard another school
							</button>
						</div>
					</div>
				</div>
			</div>
		);
	}

	return (
		<div className="min-h-screen bg-gray-50 py-12 px-4 sm:px-6 lg:px-8">
			<div className="max-w-2xl mx-auto">
				<div className="bg-white shadow-lg rounded-lg overflow-hidden">
					<div className="bg-[#037764] px-6 py-4">
						<h1 className="text-2xl font-bold text-white">Onboard your school</h1>
						<p className="text-white/80 mt-1">Tell us about the school and its first administrator</p>
					</div>

					<form onSubmit={handleSubmit} className="px-6 py-8 space-y-8" noValidate>
						{submitError && (
							<div className="bg-red-50 border-l-4 border-red-400 p-4">
								<p className="text-sm text-red-700">{submitError}</p>
							</div>
						)}

						{/* School */}
						<div>
							<h2 className="text-lg font-semibold text-gray-900 mb-1">School</h2>
							<p className="text-sm text-gray-600 mb-4">The name the school uses in Arc Education.</p>

							<FormInput
								id="schoolName"
								name="schoolName"
								type="text"
								required
								label="School name"
								placeholder="e.g. Accra Grammar School"
								value={formData.schoolName}
								onChange={handleChange}
								error={errors.schoolName}
								autoComplete="organization"
							/>
						</div>

						{/* Administrator */}
						<div className="border-t border-gray-200 pt-6">
							<h2 className="text-lg font-semibold text-gray-900 mb-1">Administrator</h2>
							<p className="text-sm text-gray-600 mb-4">The first admin account for this school.</p>

							<div className="grid grid-cols-1 md:grid-cols-2 gap-4">
								<FormInput
									id="adminFirstName"
									name="adminFirstName"
									type="text"
									required
									label="First name"
									placeholder="Enter first name"
									value={formData.adminFirstName}
									onChange={handleChange}
									error={errors.adminFirstName}
									autoComplete="given-name"
								/>

								<FormInput
									id="adminLastName"
									name="adminLastName"
									type="text"
									required
									label="Last name"
									placeholder="Enter last name"
									value={formData.adminLastName}
									onChange={handleChange}
									error={errors.adminLastName}
									autoComplete="family-name"
								/>
							</div>

							<FormInput
								id="adminPhone"
								name="adminPhone"
								type="tel"
								required
								label="Phone number"
								placeholder="e.g. +233 20 123 4567"
								value={formData.adminPhone}
								onChange={handleChange}
								error={errors.adminPhone}
								autoComplete="tel"
							/>
						</div>

						{/* Emails */}
						<div className="border-t border-gray-200 pt-6">
							<h2 className="text-lg font-semibold text-gray-900 mb-1">Administrator emails</h2>
							<p className="text-sm text-gray-600 mb-4">
								Two emails are required: a personal one for account recovery, and one issued by the school.
							</p>

							<FormInput
								id="adminEmailPersonal"
								name="adminEmailPersonal"
								type="email"
								required
								label="Personal email"
								placeholder="e.g. kwame.mensah@gmail.com"
								value={formData.adminEmailPersonal}
								onChange={handleChange}
								error={errors.adminEmailPersonal}
								autoComplete="email"
							/>

							<FormInput
								id="adminEmailSchool"
								name="adminEmailSchool"
								type="email"
								required
								label="School email"
								placeholder="e.g. kwame.mensah@accragrammar.edu.gh"
								value={formData.adminEmailSchool}
								onChange={handleChange}
								error={errors.adminEmailSchool}
								autoComplete="off"
							/>

							<p className="text-xs text-gray-500 -mt-2">
								The school email must use the school&apos;s own domain. Free providers such as gmail.com
								cannot be used, and it must differ from the personal email. This domain identifies the
								school and will be used for future staff accounts.
							</p>
						</div>

						<div>
							<button
								type="submit"
								disabled={isLoading}
								className={`w-full flex justify-center py-3 px-4 border border-transparent rounded-md shadow-sm text-sm font-medium text-white bg-[#037764] hover:bg-[#025a4a] focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-[#037764] transition-colors ${
									isLoading ? "opacity-70 cursor-not-allowed" : ""
								}`}
							>
								{isLoading ? (
									<span className="flex items-center">
										<svg className="animate-spin -ml-1 mr-3 h-5 w-5 text-white" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
											<circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
											<path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
										</svg>
										Onboarding school...
									</span>
								) : (
									"Onboard school"
								)}
							</button>
						</div>
					</form>
				</div>
			</div>
		</div>
	);
}

export default function InstitutionSetupPage() {
	// Onboarding happens before an account exists, so this page cannot require a
	// signed-in user; it creates the session on completion instead.
	return <InstitutionSetupContent />;
}
