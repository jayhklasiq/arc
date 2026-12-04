"use client";

import { useEffect } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useAuth } from "@/contexts/AuthContext";
import { useSidebar } from "@/contexts/SidebarContext";

const iconClass = "size-5 shrink-0";

const navigation = [
	{
		name: "Dashboard",
		href: "/admin",
		alternateHref: "/teacher",
		icon: (
			<svg className={iconClass} fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
				<path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M3 7v10a2 2 0 002 2h14a2 2 0 002-2V9a2 2 0 00-2-2H5a2 2 0 00-2-2z" />
				<path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M8 5a2 2 0 012-2h4a2 2 0 012 2v6H8V5z" />
			</svg>
		),
		roles: ["admin", "teacher"],
	},
	{
		name: "Teachers",
		href: "/teachers",
		icon: (
			<svg className={iconClass} fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
				<path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M17 20h5v-2a3 3 0 00-5.356-1.857M17 20H7m10 0v-2c0-.656-.126-1.283-.356-1.857M7 20H2v-2a3 3 0 015.356-1.857M7 20v-2c0-.656.126-1.283.356-1.857m0 0a5.002 5.002 0 019.288 0M15 7a3 3 0 11-6 0 3 3 0 016 0zm6 3a2 2 0 11-4 0 2 2 0 014 0zM7 10a2 2 0 11-4 0 2 2 0 014 0z" />
			</svg>
		),
		roles: ["admin"],
	},
	{
		name: "Students",
		href: "/students",
		icon: (
			<svg className={iconClass} fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
				<path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 4.354a4 4 0 110 5.292M15 21H3v-1a6 6 0 0112 0v1zm0 0h6v-1a6 6 0 00-9-5.197m13.5-9a2.5 2.5 0 11-5 0 2.5 2.5 0 015 0z" />
			</svg>
		),
		roles: ["admin", "teacher"],
	},
	{
		name: "Syllabus",
		href: "/syllabus",
		icon: (
			<svg className={iconClass} fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
				<path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 6.253v13m0-13C10.832 5.477 9.246 5 7.5 5S4.168 5.477 3 6.253v13C4.168 18.477 5.754 18 7.5 18s3.332.477 4.5 1.253m0-13C13.168 5.477 14.754 5 16.5 5c1.746 0 3.332.477 4.5 1.253v13C19.832 18.477 18.246 18 16.5 18c-1.746 0-3.332.477-4.5 1.253" />
			</svg>
		),
		roles: ["admin", "teacher"],
	},
	{
		name: "Lesson plans",
		href: "/lesson-plans",
		icon: (
			<svg className={iconClass} fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
				<path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
			</svg>
		),
		roles: ["admin", "teacher"],
	},
	{
		name: "Timetable",
		href: "/timetable",
		icon: (
			<svg className={iconClass} fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
				<path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z" />
			</svg>
		),
		roles: ["admin", "teacher"],
	},
	{
		name: "Attendance",
		href: "/attendance",
		icon: (
			<svg className={iconClass} fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
				<path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
			</svg>
		),
		roles: ["admin", "teacher", "student"],
	},
	{
		name: "Analytics",
		href: "/analytics",
		icon: (
			<svg className={iconClass} fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
				<path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 01-2 2h-2a2 2 0 01-2-2z" />
			</svg>
		),
		roles: ["admin", "teacher"],
	},
	{
		name: "Settings",
		href: "/settings",
		icon: (
			<svg className={iconClass} fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
				<path
					strokeLinecap="round"
					strokeLinejoin="round"
					strokeWidth="2"
					d="M10.325 4.317c.426-1.756 2.924-1.756 3.35 0a1.724 1.724 0 002.573 1.066c1.543-.94 3.31.826 2.37 2.37a1.724 1.724 0 001.065 2.572c1.756.426 1.756 2.924 0 3.35a1.724 1.724 0 00-1.066 2.573c.94 1.543-.826 3.31-2.37 2.37a1.724 1.724 0 00-2.572 1.065c-.426 1.756-2.924 1.756-3.35 0a1.724 1.724 0 00-2.573-1.066c-1.543.94-3.31-.826-2.37-2.37a1.724 1.724 0 00-1.065-2.572c-1.756-.426-1.756-2.924 0-3.35a1.724 1.724 0 001.066-2.573c-.94-1.543.826-3.31 2.37-2.37.996.608 2.296.07 2.572-1.065zM15 12a3 3 0 11-6 0 3 3 0 016 0z"
				/>
			</svg>
		),
		roles: ["admin", "teacher", "student"],
	},
];

export default function Sidebar({ userRole: roleProp }) {
	const { user } = useAuth();
	const { isOpen, close, setIsAvailable } = useSidebar();
	const pathname = usePathname();

	// Tell the header it has a menu to open; it hides the button again on unmount.
	useEffect(() => {
		setIsAvailable(true);
		return () => setIsAvailable(false);
	}, [setIsAvailable]);

	if (!user) {
		return null;
	}

	const userRole = roleProp || user.role || "admin";
	const hrefFor = (item) => (item.href === "/admin" && userRole !== "admin" ? item.alternateHref : item.href);
	const items = navigation.filter((item) => item.roles.includes(userRole));

	return (
		<>
			<aside
				id="sidebar"
				aria-label="Main navigation"
				className={`fixed top-16 left-0 z-40 flex h-[calc(100vh-4rem)] w-64 flex-col border-r border-border bg-white transition-transform duration-300 ease-out motion-reduce:transition-none md:translate-x-0 ${
					isOpen ? "translate-x-0" : "-translate-x-full"
				}`}
			>
				{/* Drawer header: its own row, so the close button never sits on the links. */}
				<div className="flex h-14 shrink-0 items-center justify-between gap-2 border-b border-border px-3">
					<p className="px-1 text-sm font-medium text-gray-500">Menu</p>
					<button
						type="button"
						onClick={close}
						aria-label="Close menu"
						className="grid size-11 place-items-center rounded-md text-gray-500 transition-colors duration-150 hover:bg-gray-50 hover:text-gray-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#037764] focus-visible:ring-offset-2 focus-visible:ring-offset-white md:hidden"
					>
						<svg className="size-5" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
							<path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M6 18L18 6M6 6l12 12" />
						</svg>
					</button>
				</div>

				<nav className="flex-1 space-y-1 overflow-y-auto p-3">
					{items.map((item) => {
						const href = hrefFor(item);
						const isActive = pathname === href || pathname.startsWith(`${href}/`);

						return (
							<Link
								key={item.href}
								href={href}
								aria-current={isActive ? "page" : undefined}
								onClick={close}
								className={`flex items-center gap-3 rounded-md px-3 py-2.5 text-sm font-medium transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#037764] focus-visible:ring-offset-2 focus-visible:ring-offset-white ${
									isActive
										? "bg-[#037764]/10 text-[#037764]"
										: "text-gray-600 hover:bg-gray-50 hover:text-gray-900"
								}`}
							>
								{item.icon}
								<span>{item.name}</span>
							</Link>
						);
					})}
				</nav>
			</aside>

			{/* Scrim behind the drawer on small screens. */}
			<div
				aria-hidden="true"
				onClick={close}
				className={`fixed inset-0 z-30 bg-gray-900/20 transition-opacity duration-200 motion-reduce:transition-none md:hidden ${
					isOpen ? "opacity-100" : "pointer-events-none opacity-0"
				}`}
			/>
		</>
	);
}
