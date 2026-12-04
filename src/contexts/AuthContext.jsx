"use client";

import { createContext, useCallback, useContext, useEffect, useState } from "react";
import { useRouter } from "next/navigation";

const AuthContext = createContext();

/**
 * Reads the signed-in user from the server session (the httpOnly cookie) and
 * exposes it to client components. There is no client-side copy of the session.
 */
export function AuthProvider({ children }) {
	const [user, setUser] = useState(null);
	const [loading, setLoading] = useState(true);
	const router = useRouter();

	const refresh = useCallback(async () => {
		try {
			const res = await fetch("/api/auth/session", { cache: "no-store" });
			const data = res.ok ? await res.json() : { user: null };
			setUser(data.user || null);
		} catch (error) {
			console.error("Could not read the session:", error);
			setUser(null);
		} finally {
			setLoading(false);
		}
	}, []);

	useEffect(() => {
		refresh();
	}, [refresh]);

	const logout = async () => {
		try {
			await fetch("/api/auth/logout", { method: "POST" });
		} catch (error) {
			console.error("Could not end the session:", error);
		}

		setUser(null);
		router.push("/login");
	};

	const value = {
		user,
		loading,
		refresh,
		logout,
		isAuthenticated: !!user,
	};

	return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export const useAuth = () => {
	const context = useContext(AuthContext);
	if (context === undefined) {
		throw new Error("useAuth must be used within an AuthProvider");
	}
	return context;
};
