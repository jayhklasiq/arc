"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { usePathname } from "next/navigation";

const SidebarContext = createContext(null);

/**
 * Owns the mobile drawer state so the header's menu button and the sidebar can
 * share it. The sidebar registers itself while it is mounted, which keeps the
 * menu button off pages that have no sidebar.
 */
export function SidebarProvider({ children }) {
	const [isOpen, setIsOpen] = useState(false);
	const [isAvailable, setIsAvailable] = useState(false);
	const pathname = usePathname();

	const close = useCallback(() => setIsOpen(false), []);
	const toggle = useCallback(() => setIsOpen((open) => !open), []);

	// A drawer never carries over into the next page.
	useEffect(() => {
		setIsOpen(false);
	}, [pathname]);

	// The drawer only exists below md; close it when the window grows past that.
	useEffect(() => {
		const query = window.matchMedia("(min-width: 768px)");
		const handleChange = () => {
			if (query.matches) setIsOpen(false);
		};

		query.addEventListener("change", handleChange);
		return () => query.removeEventListener("change", handleChange);
	}, []);

	// While the drawer covers the page, Escape closes it and the page stays put.
	useEffect(() => {
		if (!isOpen) return undefined;

		const handleKeyDown = (event) => {
			if (event.key === "Escape") setIsOpen(false);
		};
		const previousOverflow = document.body.style.overflow;

		document.body.style.overflow = "hidden";
		document.addEventListener("keydown", handleKeyDown);

		return () => {
			document.body.style.overflow = previousOverflow;
			document.removeEventListener("keydown", handleKeyDown);
		};
	}, [isOpen]);

	const value = useMemo(
		() => ({ isOpen, isAvailable, toggle, close, setIsAvailable }),
		[isOpen, isAvailable, toggle, close]
	);

	return <SidebarContext.Provider value={value}>{children}</SidebarContext.Provider>;
}

export function useSidebar() {
	const context = useContext(SidebarContext);

	if (!context) {
		throw new Error("useSidebar must be used inside SidebarProvider");
	}

	return context;
}
