"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { useAuth } from "@/contexts/AuthContext";
import { EMPTY_DEMO_REQUEST, validateDemoRequest } from "@/lib/validation/demo";

const FEATURES = [
	{
		title: "Lesson planning",
		body: "Curriculum-aligned templates and one shared resource library, so every teacher starts from a plan that already works.",
		points: ["Curriculum-aligned templates", "Shared resource library", "Department-wide units"],
		icon: "M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z",
	},
	{
		title: "Student records",
		body: "One record per student, from enrolment through to report cards, with progress visible to the people who need it.",
		points: ["Single student profile", "Progress over time", "Class and year views"],
		icon: "M12 4.354a4 4 0 110 5.292M15 21H3v-1a6 6 0 0112 0v1zm0 0h6v-1a6 6 0 00-9-5.197m13.5-9a2.5 2.5 0 11-5 0 2.5 2.5 0 015 0z",
	},
	{
		title: "Assignments and grading",
		body: "Set work, collect submissions and return feedback without chasing paper or rebuilding spreadsheets each term.",
		points: ["Digital submissions", "Grading and feedback", "Deadline tracking"],
		icon: "M9 5H7a2 2 0 00-2 2v10a2 2 0 002 2h8a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2",
	},
	{
		title: "Communication",
		body: "Announcements, messages and progress updates reach staff and parents in one thread instead of five channels.",
		points: ["Staff announcements", "Parent updates", "Direct messaging"],
		icon: "M8 12h.01M12 12h.01M16 12h.01M21 12c0 4.418-4.03 8-9 8a9.863 9.863 0 01-4.255-.949L3 20l1.395-3.72C3.512 15.042 3 13.574 3 12c0-4.418 4.03-8 9-8s9 3.582 9 8z",
	},
	{
		title: "School-wide analytics",
		body: "See performance, gaps and trends across the whole school, not just in the classroom you happen to be standing in.",
		points: ["Class and school reporting", "Trend analysis", "Exportable reports"],
		icon: "M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 01-2 2h-2a2 2 0 01-2-2z",
	},
	{
		title: "Staff collaboration",
		body: "Share plans and resources across grades, so a teacher joining mid-term inherits what already works.",
		points: ["Shared plans", "Cross-grade coordination", "Handover-friendly records"],
		icon: "M17 20h5v-2a3 3 0 00-5.356-1.857M17 20H7m10 0v-2c0-.656-.126-1.283-.356-1.857M7 20H2v-2a3 3 0 015.356-1.857M7 20v-2c0-.656.126-1.283.356-1.857m0 0a5.002 5.002 0 019.288 0M15 7a3 3 0 11-6 0 3 3 0 016 0zm6 3a2 2 0 11-4 0 2 2 0 014 0zM7 10a2 2 0 11-4 0 2 2 0 014 0z",
	},
];

const STEPS = [
	{
		title: "Book a demo",
		body: "Pick a time that suits your leadership team. The walkthrough takes about 30 minutes and there is nothing to install.",
	},
	{
		title: "We set up your school",
		body: "We create your school profile and admin account using your school name, contact details and school-domain email address.",
	},
	{
		title: "Your team signs in",
		body: "Admins invite teachers and students. Each person gets the dashboard their role needs, on any browser.",
	},
];

const BENEFITS = [
	{
		title: "One place for the whole school",
		body: "Admins, teachers and students each see a dashboard built for their day, backed by the same records.",
	},
	{
		title: "Less admin every week",
		body: "Planning, assignments and reports live together instead of across spreadsheets and group chats.",
	},
	{
		title: "Rolled out with you",
		body: "We onboard your school domain and admin account, so your first term is not a setup scramble.",
	},
	{
		title: "Decisions backed by your own data",
		body: "Class and school-level reporting you can take straight into a staff meeting or a board review.",
	},
];

const inputClasses = (hasError) =>
	`w-full rounded-lg border bg-white px-3.5 py-2.5 text-sm text-gray-900 placeholder:text-gray-400 shadow-sm transition-colors focus:outline-none focus:ring-2 focus:ring-[#037764]/25 ${
		hasError
			? "border-red-400 focus:border-red-400"
			: "border-gray-300 focus:border-[#037764]"
	}`;

function DemoField({ label, name, error, hint, ...props }) {
	return (
		<div>
			<label htmlFor={name} className="mb-1.5 block text-sm font-medium text-gray-700">
				{label}
				{props.required && <span className="text-red-500"> *</span>}
			</label>
			<input id={name} name={name} className={inputClasses(Boolean(error))} {...props} />
			{error ? (
				<p className="mt-1 text-sm text-red-600">{error}</p>
			) : hint ? (
				<p className="mt-1 text-xs text-gray-500">{hint}</p>
			) : null}
		</div>
	);
}

export default function WelcomePage() {
	const { user } = useAuth();
	const router = useRouter();

	const [form, setForm] = useState(EMPTY_DEMO_REQUEST);
	const [errors, setErrors] = useState({});
	const [isSubmitting, setIsSubmitting] = useState(false);
	const [submitError, setSubmitError] = useState("");
	const [confirmation, setConfirmation] = useState(null);

	// Redirect logged-in users to their dashboard
	useEffect(() => {
		if (user) {
			switch (user.role) {
				case "admin":
					router.replace("/admin");
					break;
				case "teacher":
					router.replace("/teacher");
					break;
				case "student":
					router.replace("/student");
					break;
				case "platform-admin":
					router.replace("/platform");
					break;
				default:
					// Fallback to admin dashboard if role is unknown
					router.replace("/admin");
					break;
			}
		}
	}, [user, router]);

	const handleChange = (event) => {
		const { name, value } = event.target;
		setForm((prev) => ({ ...prev, [name]: value }));

		if (errors[name]) {
			setErrors((prev) => ({ ...prev, [name]: "" }));
		}
		if (submitError) setSubmitError("");
	};

	const handleSubmit = async (event) => {
		event.preventDefault();

		const { errors: validationErrors } = validateDemoRequest(form);

		if (Object.keys(validationErrors).length > 0) {
			setErrors(validationErrors);
			return;
		}

		setErrors({});
		setSubmitError("");
		setIsSubmitting(true);

		try {
			const res = await fetch("/api/demo-requests", {
				method: "POST",
				headers: { "Content-Type": "application/json" },
				body: JSON.stringify(form),
			});

			let data = {};
			try {
				data = await res.json();
			} catch (_error) {
				data = {};
			}

			if (!res.ok) {
				if (data.errors) setErrors(data.errors);
				setSubmitError(data.message || "Could not send your request. Please try again.");
				return;
			}

			setConfirmation({
				message: data.message,
				email: form.email,
				schoolName: form.schoolName,
			});
			setForm(EMPTY_DEMO_REQUEST);
		} catch (error) {
			console.error("Demo request error:", error);
			setSubmitError("Could not reach the server. Check your connection and try again.");
		} finally {
			setIsSubmitting(false);
		}
	};

	// Don't render the welcome page content if user is logged in
	if (user) {
		return (
			<div className="min-h-screen bg-[#F9FEFA] flex items-center justify-center">
				<div className="text-center">
					<div className="animate-spin rounded-full h-12 w-12 border-b-2 border-[#037764] mx-auto mb-4"></div>
					<p className="text-gray-600">Redirecting to your dashboard...</p>
				</div>
			</div>
		);
	}

	return (
		<div className="min-h-screen bg-[#F9FEFA]">
			{/* Hero Section */}
			<section className="relative overflow-hidden px-6 pt-20 pb-16 sm:pt-24">
				<div className="pointer-events-none absolute -top-40 left-1/2 h-80 w-[42rem] -translate-x-1/2 rounded-full bg-[#037764]/10 blur-3xl" />

				<div className="relative mx-auto max-w-4xl text-center">
					<h1 className="text-4xl font-bold tracking-tight text-gray-900 sm:text-5xl">
						Run your whole school from
						<span className="text-[#037764]"> ONE PLACE</span>
					</h1>

					<p className="mx-auto mt-5 max-w-2xl text-lg text-gray-600">
						Arc Education brings lesson planning, student records, assignments and parent communication together, set up
						once for every classroom in your school.
					</p>

					<div className="mt-9 flex flex-col justify-center gap-3 sm:flex-row">
						<Link
							href="#book-demo"
							className="rounded-lg bg-[#037764] px-8 py-3 text-center text-lg font-medium text-white transition-colors hover:bg-[#025a4a]"
						>
							Book a demo
						</Link>
						<Link
							href="#features"
							className="rounded-lg border border-[#037764] px-8 py-3 text-center text-lg font-medium text-[#037764] transition-colors hover:bg-[#037764]/5"
						>
							See what&apos;s included
						</Link>
					</div>

					<p className="mt-4 text-sm text-gray-500">
						A 30-minute walkthrough with our team. No signup and no credit card needed.
					</p>
				</div>

				<div className="mx-auto mt-14 grid max-w-4xl grid-cols-1 gap-4 sm:grid-cols-3">
					{[
						["One dashboard per role", "Admins, teachers and students each get their own view."],
						["School-wide, not per class", "Plans, records and reporting stay in one place."],
						["Guided setup", "We onboard your school and admin account with you."],
					].map(([title, body]) => (
						<div key={title} className="rounded-xl border border-gray-200 bg-white/70 px-5 py-4">
							<p className="text-sm font-semibold text-gray-900">{title}</p>
							<p className="mt-1 text-sm text-gray-600">{body}</p>
						</div>
					))}
				</div>
			</section>

			{/* Features Section */}
			<section id="features" className="scroll-mt-24 bg-white px-6 py-20">
				<div className="mx-auto max-w-6xl">
					<div className="mb-16 text-center">
						<h2 className="text-3xl font-bold text-gray-900 mb-4">Everything a school needs, in one system</h2>
						<p className="mx-auto max-w-2xl text-lg text-gray-600">
							Arc Education replaces the mix of spreadsheets, shared drives and chat threads your staff currently keeps in
							step by hand.
						</p>
					</div>

					<div className="grid grid-cols-1 gap-8 md:grid-cols-2 lg:grid-cols-3">
						{FEATURES.map((feature) => (
							<div key={feature.title} className="rounded-xl border border-gray-200 bg-[#F9FEFA] p-8">
								<div className="mb-6 flex h-12 w-12 items-center justify-center rounded-lg bg-[#037764]">
									<svg className="h-6 w-6 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
										<path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d={feature.icon} />
									</svg>
								</div>
								<h3 className="mb-4 text-xl font-semibold text-gray-900">{feature.title}</h3>
								<p className="mb-4 text-gray-600">{feature.body}</p>
								<ul className="space-y-2 text-sm text-gray-600">
									{feature.points.map((point) => (
										<li key={point}>• {point}</li>
									))}
								</ul>
							</div>
						))}
					</div>
				</div>
			</section>

			{/* How the demo works */}
			<section className="px-6 py-20">
				<div className="mx-auto max-w-6xl">
					<div className="mb-14 text-center">
						<h2 className="text-3xl font-bold text-gray-900 mb-4">What happens after you book</h2>
						<p className="mx-auto max-w-2xl text-lg text-gray-600">
							Three steps from first call to your staff logging in.
						</p>
					</div>

					<div className="grid grid-cols-1 gap-6 md:grid-cols-3">
						{STEPS.map((step, index) => (
							<div key={step.title} className="rounded-xl border border-gray-200 bg-white p-8">
								<span className="flex h-10 w-10 items-center justify-center rounded-full bg-[#037764]/10 text-sm font-semibold text-[#037764]">
									{index + 1}
								</span>
								<h3 className="mt-5 text-lg font-semibold text-gray-900">{step.title}</h3>
								<p className="mt-2 text-gray-600">{step.body}</p>
							</div>
						))}
					</div>
				</div>
			</section>

			{/* Benefits Section */}
			<section className="bg-white px-6 py-20">
				<div className="mx-auto max-w-6xl">
					<div className="mb-16 text-center">
						<h2 className="text-3xl font-bold text-gray-900 mb-4">Why school leaders choose Arc Education</h2>
						<p className="mx-auto max-w-2xl text-lg text-gray-600">
							Built for the people responsible for the whole school, not just one classroom.
						</p>
					</div>

					<div className="grid grid-cols-1 items-center gap-12 md:grid-cols-2">
						<div className="space-y-6">
							{BENEFITS.map((benefit) => (
								<div key={benefit.title} className="flex items-start space-x-4">
									<div className="mt-1 flex h-8 w-8 flex-shrink-0 items-center justify-center rounded-full bg-[#037764]">
										<svg className="h-4 w-4 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
											<path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M5 13l4 4L19 7" />
										</svg>
									</div>
									<div>
										<h3 className="mb-2 text-lg font-semibold text-gray-900">{benefit.title}</h3>
										<p className="text-gray-600">{benefit.body}</p>
									</div>
								</div>
							))}
						</div>

						<div className="rounded-xl border border-gray-200 bg-[#F9FEFA] p-8 shadow-lg">
							<h3 className="text-xl font-semibold text-gray-900 mb-3">See it with your own school in mind</h3>
							<p className="text-gray-600 mb-6">
								We will walk through your setup, answer questions about rollout and show what your admin, teacher and
								student views look like.
							</p>
							<Link
								href="#book-demo"
								className="block w-full rounded-lg bg-[#037764] py-3 text-center font-medium text-white transition-colors hover:bg-[#025a4a]"
							>
								Book a demo
							</Link>
							<ul className="mt-6 space-y-2 text-sm text-gray-600">
								<li>• 30 minutes, online</li>
								<li>• Bring your leadership team</li>
								<li>• No signup required</li>
							</ul>
						</div>
					</div>
				</div>
			</section>

			{/* Book a demo */}
			<section id="book-demo" className="scroll-mt-24 px-6 py-20">
				<div className="mx-auto grid max-w-6xl grid-cols-1 items-start gap-12 md:grid-cols-2">
					<div>
						<h2 className="text-3xl font-bold text-gray-900 mb-4">Book a demo</h2>
						<p className="text-lg text-gray-600">
							Tell us about your school and we will get in touch within one business day to confirm a time. No account is
							created until you decide Arc is the right fit.
						</p>

						<ul className="mt-8 space-y-4">
							{[
								"A guided walkthrough of the admin, teacher and student views.",
								"Straight answers on onboarding, staff accounts and moving your existing records.",
								"A follow-up summary you can share with your leadership team.",
							].map((item) => (
								<li key={item} className="flex items-start space-x-3">
									<div className="mt-0.5 flex h-6 w-6 flex-shrink-0 items-center justify-center rounded-full bg-[#037764]/10">
										<svg className="h-3.5 w-3.5 text-[#037764]" fill="none" stroke="currentColor" viewBox="0 0 24 24">
											<path strokeLinecap="round" strokeLinejoin="round" strokeWidth="3" d="M5 13l4 4L19 7" />
										</svg>
									</div>
									<span className="text-gray-600">{item}</span>
								</li>
							))}
						</ul>
					</div>

					<div className="rounded-2xl border border-gray-200 bg-white p-6 shadow-lg sm:p-8">
						{confirmation ? (
							<div>
								<div className="mb-4 flex h-12 w-12 items-center justify-center rounded-full bg-[#037764]/10">
									<svg className="h-6 w-6 text-[#037764]" fill="none" stroke="currentColor" viewBox="0 0 24 24">
										<path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M5 13l4 4L19 7" />
									</svg>
								</div>
								<h3 className="text-xl font-semibold text-gray-900">Request received</h3>
								<p className="mt-2 text-gray-600">
									Thanks for booking a demo for <span className="font-medium text-gray-900">{confirmation.schoolName}</span>.
									We will reply to <span className="font-medium text-gray-900">{confirmation.email}</span> within one
									business day to confirm a time.
								</p>
								<button
									type="button"
									onClick={() => setConfirmation(null)}
									className="mt-6 w-full rounded-lg border border-[#037764] py-3 font-medium text-[#037764] transition-colors hover:bg-[#037764]/5"
								>
									Book another demo
								</button>
							</div>
						) : (
							<form onSubmit={handleSubmit} noValidate className="space-y-4">
								<h3 className="text-xl font-semibold text-gray-900">Request a walkthrough</h3>

								<DemoField
									label="School name"
									name="schoolName"
									value={form.schoolName}
									onChange={handleChange}
									error={errors.schoolName}
									placeholder="Riverside Academy"
									autoComplete="organization"
									required
								/>

								<DemoField
									label="Your name"
									name="fullName"
									value={form.fullName}
									onChange={handleChange}
									error={errors.fullName}
									placeholder="First and last name"
									autoComplete="name"
									required
								/>

								<div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
									<DemoField
										label="Personal email"
										name="email"
										type="email"
										value={form.email}
										onChange={handleChange}
										error={errors.email}
										hint="Any email you check regularly is fine."
										placeholder="you@gmail.com"
										autoComplete="email"
										required
									/>
									<DemoField
										label="Phone"
										name="phone"
										type="tel"
										value={form.phone}
										onChange={handleChange}
										error={errors.phone}
										placeholder="+1 555 123 4567"
										autoComplete="tel"
										required
									/>
								</div>

								<DemoField
									label="Preferred day and time"
									name="preferredTime"
									value={form.preferredTime}
									onChange={handleChange}
									error={errors.preferredTime}
									hint="Optional. We will confirm the closest available slot."
									placeholder="e.g. Tuesday afternoon"
								/>

								<div>
									<label htmlFor="notes" className="mb-1.5 block text-sm font-medium text-gray-700">
										What would you like to see?
									</label>
									<textarea
										id="notes"
										name="notes"
										rows={3}
										value={form.notes}
										onChange={handleChange}
										placeholder="Anything specific about your school we should prepare for."
										className={inputClasses(Boolean(errors.notes))}
									/>
									{errors.notes && <p className="mt-1 text-sm text-red-600">{errors.notes}</p>}
								</div>

								{submitError && (
									<p className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">{submitError}</p>
								)}

								<button
									type="submit"
									disabled={isSubmitting}
									className="w-full rounded-lg bg-[#037764] py-3 font-medium text-white transition-colors hover:bg-[#025a4a] disabled:cursor-not-allowed disabled:opacity-60"
								>
									{isSubmitting ? "Sending request..." : "Book a demo"}
								</button>

								<p className="text-center text-xs text-gray-500">
									We only use these details to arrange your demo.
								</p>
							</form>
						)}
					</div>
				</div>
			</section>
		</div>
	);
}
