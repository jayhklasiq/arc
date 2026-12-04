import Link from "next/link";
import { redirect } from "next/navigation";
import { dashboardPath, getSessionUser } from "@/lib/server/auth";
import { listPlatformSchools } from "@/lib/server/platform";

export const dynamic = "force-dynamic";

export const metadata = {
	title: "Onboarded schools - Arc Education",
};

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

	const adminCount = schools.reduce((total, school) => total + school.admins.length, 0);

	return (
		<main className="min-h-screen bg-background py-10 px-4 sm:px-6 lg:px-8">
			<div className="max-w-4xl mx-auto">
				<div className="flex flex-wrap items-start justify-between gap-4">
					<div>
						<h1 className="text-2xl font-semibold text-foreground">Schools you onboarded</h1>
						<p className="mt-1 text-sm text-muted-foreground">
							Every school here was onboarded while signed in as {user.email}. Each row shows the admin that was
							emailed access.
						</p>
					</div>
					<Link
						href="/institution-setup"
						className="px-4 py-2 rounded-md text-sm font-medium text-primary-foreground bg-primary hover:opacity-90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-primary"
					>
						Onboard a school
					</Link>
				</div>

				<dl className="mt-8 grid grid-cols-1 sm:grid-cols-2 gap-4">
					<div className="border border-border rounded-lg p-4">
						<dt className="text-sm text-muted-foreground">Schools</dt>
						<dd className="mt-1 text-2xl font-semibold text-foreground">{schools.length}</dd>
					</div>
					<div className="border border-border rounded-lg p-4">
						<dt className="text-sm text-muted-foreground">Admins with access</dt>
						<dd className="mt-1 text-2xl font-semibold text-foreground">{adminCount}</dd>
					</div>
				</dl>

				{failed && (
					<p role="alert" className="mt-8 border-l-4 border-destructive bg-destructive/10 p-4 text-sm text-foreground">
						Could not read your schools right now. Reload to try again.
					</p>
				)}

				{!failed && schools.length === 0 && (
					<div className="mt-8 border border-border rounded-lg p-6">
						<p className="text-sm text-muted-foreground">
							No school has been onboarded by you yet. Onboard one and it appears here, with its admin&apos;s access
							addresses.
						</p>
					</div>
				)}

				<ul className="mt-8 space-y-4">
					{schools.map((school) => (
						<li key={school.id} className="border border-border rounded-lg p-6">
							<div className="flex flex-wrap items-start justify-between gap-2">
								<div>
									<h2 className="text-lg font-semibold text-foreground">{school.name}</h2>
									<p className="text-sm text-muted-foreground">
										@{school.emailDomain} · onboarded {new Date(school.createdAt).toLocaleDateString()}
									</p>
								</div>
								<p className="text-xs text-muted-foreground">Institution ID {school.id}</p>
							</div>

							{school.admins.length === 0 ? (
								<p className="mt-4 text-sm text-muted-foreground">No administrator on file.</p>
							) : (
								school.admins.map((admin) => (
									<dl key={admin.id} className="mt-4 divide-y divide-border border border-border rounded-md">
										<div className="flex flex-wrap justify-between gap-2 px-4 py-2">
											<dt className="text-sm text-muted-foreground">Administrator</dt>
											<dd className="text-sm font-medium text-foreground">{admin.name}</dd>
										</div>
										<div className="flex flex-wrap justify-between gap-2 px-4 py-2">
											<dt className="text-sm text-muted-foreground">Phone</dt>
											<dd className="text-sm text-foreground">{admin.phone || "Not given"}</dd>
										</div>
										<div className="flex flex-wrap justify-between gap-2 px-4 py-2">
											<dt className="text-sm text-muted-foreground">School email</dt>
											<dd className="text-sm text-foreground break-all">{admin.email}</dd>
										</div>
										<div className="flex flex-wrap justify-between gap-2 px-4 py-2">
											<dt className="text-sm text-muted-foreground">Personal email</dt>
											<dd className="text-sm text-foreground break-all">
												{admin.personalEmail || "Not given"}
											</dd>
										</div>
										<div className="flex flex-wrap justify-between gap-2 px-4 py-2">
											<dt className="text-sm text-muted-foreground">Access</dt>
											<dd className="text-sm text-foreground">
												{admin.onboardingStatus === "completed"
													? "Invited, not signed in yet"
													: admin.onboardingStatus || "Invited"}
											</dd>
										</div>
									</dl>
								))
							)}
						</li>
					))}
				</ul>
			</div>
		</main>
	);
}
