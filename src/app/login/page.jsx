"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import FormInput from "@/components/FormInput";
import { useAuth } from "@/contexts/AuthContext";

export default function LoginPage() {
	const [stage, setStage] = useState("email");
	const [email, setEmail] = useState("");
	const [code, setCode] = useState("");
	const [notice, setNotice] = useState("");
	const [error, setError] = useState("");
	const [isLoading, setIsLoading] = useState(false);
	const { refresh } = useAuth();
	const router = useRouter();

	useEffect(() => {
		const params = new URLSearchParams(window.location.search);

		if (params.get("error") === "link") {
			setError("That sign-in link is no longer valid. Request a new one below.");
		}
	}, []);

	const requestLink = async (event) => {
		event.preventDefault();
		setError("");
		setNotice("");
		setIsLoading(true);

		try {
			const res = await fetch("/api/auth/request", {
				method: "POST",
				headers: { "Content-Type": "application/json" },
				body: JSON.stringify({ email }),
			});
			const data = await res.json().catch(() => ({}));

			if (!res.ok) {
				setError(data.message || "Could not send the sign-in email. Try again.");
				return;
			}

			setNotice(data.message || "Check your email for a sign-in link and a 6-character code.");
			setStage("code");
		} catch (requestError) {
			console.error("Sign-in request error:", requestError);
			setError("Could not reach the server. Check your connection and try again.");
		} finally {
			setIsLoading(false);
		}
	};

	const verifyCode = async (event) => {
		event.preventDefault();
		setError("");
		setIsLoading(true);

		try {
			const res = await fetch("/api/auth/verify", {
				method: "POST",
				headers: { "Content-Type": "application/json" },
				body: JSON.stringify({ email, code }),
			});
			const data = await res.json().catch(() => ({}));

			if (!res.ok) {
				setError(data.message || "Could not sign you in. Try again.");
				return;
			}

			await refresh();
			router.push(data.redirectTo || "/admin");
		} catch (verifyError) {
			console.error("Sign-in verify error:", verifyError);
			setError("Could not reach the server. Check your connection and try again.");
		} finally {
			setIsLoading(false);
		}
	};

	return (
		<main className="min-h-screen bg-background py-16 px-4 sm:px-6 lg:px-8">
			<div className="max-w-md mx-auto">
				<h1 className="text-3xl font-semibold text-foreground">Sign in to Arc Education</h1>
				<p className="mt-2 text-sm text-muted-foreground">
					Enter the email your school knows you by. We email a sign-in link and a 6-character code. There is no
					password.
				</p>

				{error && (
					<div role="alert" className="mt-6 border-l-4 border-destructive bg-destructive/10 p-4">
						<p className="text-sm text-foreground">{error}</p>
					</div>
				)}

				{stage === "email" ? (
					<form className="mt-8 space-y-6" onSubmit={requestLink} noValidate>
						<FormInput
							id="email"
							name="email"
							type="email"
							autoComplete="email"
							required
							label="Email"
							placeholder="you@school.edu"
							value={email}
							onChange={(event) => setEmail(event.target.value)}
						/>

						<button
							type="submit"
							disabled={isLoading}
							className="w-full py-3 px-4 rounded-md text-sm font-medium text-primary-foreground bg-primary hover:opacity-90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-primary disabled:opacity-70"
						>
							{isLoading ? "Sending sign-in link..." : "Email me a sign-in link"}
						</button>
					</form>
				) : (
					<form className="mt-8 space-y-6" onSubmit={verifyCode} noValidate>
						<p role="status" className="text-sm text-muted-foreground">
							{notice}
						</p>

						<FormInput
							id="code"
							name="code"
							type="text"
							inputMode="text"
							autoComplete="one-time-code"
							autoCapitalize="characters"
							spellCheck={false}
							maxLength={6}
							required
							label="6-character code"
							placeholder="e.g. K7M2QX"
							value={code}
							onChange={(event) =>
								setCode(event.target.value.toUpperCase().replace(/[^A-Z0-9]/g, ""))
							}
						/>

						<button
							type="submit"
							disabled={isLoading}
							className="w-full py-3 px-4 rounded-md text-sm font-medium text-primary-foreground bg-primary hover:opacity-90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-primary disabled:opacity-70"
						>
							{isLoading ? "Signing in..." : "Sign in"}
						</button>

						<div className="flex flex-wrap gap-x-4 gap-y-2 text-sm">
							<button
								type="button"
								onClick={requestLink}
								disabled={isLoading}
								className="text-primary underline underline-offset-4 hover:opacity-80 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-primary"
							>
								Send a new link and code
							</button>
							<button
								type="button"
								onClick={() => {
									setStage("email");
									setCode("");
									setNotice("");
								}}
								className="text-muted-foreground underline underline-offset-4 hover:opacity-80 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-primary"
							>
								Use a different email
							</button>
						</div>
					</form>
				)}
			</div>
		</main>
	);
}
