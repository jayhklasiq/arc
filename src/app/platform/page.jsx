import Link from "next/link";
import { redirect } from "next/navigation";
import { dashboardPath, getSessionUser } from "@/lib/server/auth";
import { listPlatformSchools } from "@/lib/server/platform";

export const dynamic = "force-dynamic";

export const metadata = {
	title: "Onboarded schools - Arc Education",
};

const formatDate = (value) => {
	if (!value) return "Not recorded";

	const date = new Date(value);

	return Number.isNaN(date.getTime())
		? "Not recorded"
		: date.toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" });
};

function SchoolSection({ school }) {
	return (
		<section aria-labelledby={`school-${school.id}`} className="border-t border-border pt-10">
			<div className="flex flex-wrap items-baseline justify-between gap-x-6 gap-y-1">
				<h2 id={`school-${school.id}`} className="text-2xl font-semibold tracking-tight text-foreground">
					{school.name}
				</h2>
				<p className="text-sm text-muted-foreground">Onboarded {formatDate(school.createdAt)}</p>
			</div>

			<dl className="mt-6 grid grid-cols-1 gap-x-12 gap-y-4 sm:grid-cols-2">
				<div className="flex flex-wrap justify-between gap-2">
					<dt className="text-sm text-muted-foreground">School email domain</dt>
					<dd className="text-sm text-foreground">@{school.emailDomain}</dd>
				</div>
				<div className="flex flex-wrap justify-between gap-2">
					<dt className="text-sm text-muted-foreground">Institution ID</dt>
					<dd className="font-mono text-xs text-foreground break-all">{school.id}</dd>
				</div>
			</dl>

			<h3 className="mt-8 text-sm font-medium text-muted-foreground">
				{school.admins.length === 1 ? "Administrator" : "Administrators"}
			</h3>

			{school.admins.length === 0 ? (
				<p className="mt-2 text-sm text-foreground">No administrator on file.</p>
			) : (
				<div className="mt-2 space-y-4">
					{school.admins.map((admin) => (
						<dl
							key={admin.id}
							className="grid grid-cols-1 gap-x-12 gap-y-2 border-t border-border pt-4 sm:grid-cols-2"
						>
							<div className="flex flex-wrap justify-between gap-2">
								<dt className="text-sm text-muted-foreground">Name</dt>
								<dd className="text-sm font-medium text-foreground">{admin.name}</dd>
							</div>
							<div className="flex flex-wrap justify-between gap-2">
								<dt className="text-sm text-muted-foreground">Phone</dt>
								<dd className="text-sm text-foreground">{admin.phone || "Not given"}</dd>
							</div>
							<div className="flex flex-wrap justify-between gap-2">
								<dt className="text-sm text-muted-foreground">School email</dt>
								<dd className="text-sm text-foreground break-all">{admin.email}</dd>
							</div>
							<div className="flex flex-wrap justify-between gap-2">
								<dt className="text-sm text-muted-foreground">Personal email</dt>
								<dd className="text-sm text-foreground break-all">
									{admin.personalEmail || "Not given"}
								</dd>
							</div>
							<div className="flex flex-wrap justify-between gap-2">
								<dt className="text-sm text-muted-foreground">Access</dt>
								<dd className="text-sm text-foreground">
									{admin.onboardingStatus === "completed"
										? "Invited, not signed in yet"
										: admin.onboardingStatus || "Invited"}
								</dd>
							</div>
						</dl>
					))}
				</div>
			)}

			<p className="mt-6">
				<Link
					href={`/platform/analytics/${school.slug}`}
					className="inline-flex min-h-11 items-center text-sm font-medium text-primary underline-offset-4 hover:underline focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background focus-visible:outline-none"
				>
					Full analytics
					<span className="sr-only"> for {school.name}</span>
				</Link>
			</p>
		</section>
	);
}

export default async function PlatformPage() {
	const user = await getSessionUser();

	if (!user) {
		redirect("/login");
	}

	if (user.role !== "platform-admin") {
		redirect(dashboardPath(user.role));
	}

	let schools = [];
	let failed = false;

	try {
		schools = await listPlatformSchools(user.id);
	} catch (error) {
		console.error("Could not read onboarded schools:", error);
		failed = true;
	}

	return (
		<main className="min-h-screen bg-background px-6 py-12 md:py-16">
			<div className="mx-auto w-full max-w-6xl">
				<div className="flex flex-wrap items-start justify-between gap-6">
					<div className="max-w-prose">
						<h1 className="text-3xl font-semibold tracking-tight text-foreground md:text-4xl">
							Schools you onboarded
						</h1>
						<p className="mt-2 text-sm text-muted-foreground">
							Every school here was onboarded while signed in as {user.email}. Each one shows its
							administrator&apos;s access details and links to its records.
						</p>
					</div>
					<Link
						href="/institution-setup"
						className="rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground hover:bg-primary-hover focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background focus-visible:outline-none"
					>
						Onboard a school
					</Link>
				</div>

				{failed && (
					<p role="alert" className="mt-8 border-l-4 border-destructive bg-destructive/10 p-4 text-sm text-foreground">
						Could not read your schools right now. Reload to try again.
					</p>
				)}

				{!failed && schools.length === 0 && (
					<p className="mt-10 max-w-prose text-sm text-muted-foreground">
						No school has been onboarded by you yet. Onboard one and it appears here, with its
						admin&apos;s access addresses.
					</p>
				)}

				<div className="mt-10 space-y-12">
					{schools.map((school) => (
						<SchoolSection key={school.id} school={school} />
					))}
				</div>
			</div>
		</main>
	);
}
