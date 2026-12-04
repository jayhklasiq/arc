"use client";

import Link from "next/link";
import { useAuth } from "@/contexts/AuthContext";
import { useSidebar } from "@/contexts/SidebarContext";

export default function Header() {
	const { user, logout, loading } = useAuth();
	const { isOpen, isAvailable, toggle } = useSidebar();

	// Helper function to get user role based on login context
	const getUserRoleInfo = () => {
		if (!user) return { role: null, title: "", icon: "U" };

		// Determine role based on login context - this should come from the auth context
		// For now, we'll use a simple approach based on the current implementation
		// In a real app, this would be stored in the user object during login

		// Check if user has a role property (set during login)
		if (user.role) {
			switch (user.role) {
				case "admin":
					return { role: "admin", title: "School Administrator", icon: "A" };
				case "teacher":
					return { role: "teacher", title: "Class Teacher", icon: "T" };
				case "student":
					return { role: "student", title: "Grade 8 Student", icon: "S" };
				case "platform-admin":
					return { role: "platform-admin", title: "Platform admin", icon: "P" };
				default:
					return { role: "user", title: "User", icon: "U" };
			}
		}

		// Fallback to name-based detection for demo purposes
		const firstLetter = user.name?.charAt(0)?.toUpperCase() || "U";
		if (firstLetter === "A" || user.email?.includes("admin")) {
			return { role: "admin", title: "School Administrator", icon: "A" };
		} else if (firstLetter === "T" || user.email?.includes("teacher")) {
			return { role: "teacher", title: "Class Teacher", icon: "T" };
		} else if (firstLetter === "S" || user.email?.includes("student")) {
			return { role: "student", title: "Grade 8 Student", icon: "S" };
		} else {
			return { role: "user", title: "User", icon: firstLetter };
		}
	};

	const userRoleInfo = getUserRoleInfo();

	if (loading) {
		return (
			<header className="bg-white shadow-sm border-b border-gray-200 sticky top-0 z-40">
				<div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-4">
					<div className="flex justify-between items-center">
						<div className="flex gap-2.5 items-center">
							<div className="w-8 h-8 bg-[#037764] rounded-lg flex items-center justify-center">
								<span className="text-white font-bold text-lg">A</span>
							</div>
							<span className="text-xl font-semibold text-gray-900">Arc Education</span>
						</div>
						<div className="h-8 w-48 bg-gray-200 rounded animate-pulse"></div>
					</div>
				</div>
			</header>
		);
	}

	return (
		<header className="bg-white shadow-sm border-b border-gray-200 sticky top-0 z-40">
			<div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-4">
				<div className="flex justify-between items-center">
					<div className="flex min-w-0 items-center gap-2">
						{/* Opens the sidebar drawer. Hidden once the sidebar is always visible. */}
						{user && isAvailable && (
							<button
								type="button"
								onClick={toggle}
								aria-label={isOpen ? "Close menu" : "Open menu"}
								aria-controls="sidebar"
								aria-expanded={isOpen}
								className="-ml-2 grid size-11 shrink-0 place-items-center rounded-md text-muted-foreground transition-colors duration-150 hover:bg-muted hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background md:hidden"
							>
								<svg className="size-5" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
									<path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M4 6h16M4 12h16M4 18h16" />
								</svg>
							</button>
						)}

						<Link href="/" className="flex gap-2.5 items-center">
							<div className="w-8 h-8 bg-[#037764] rounded-lg flex items-center justify-center">
								<span className="text-white font-bold text-lg">A</span>
							</div>
							<span className="text-xl font-semibold text-gray-900">Arc Education</span>
						</Link>
					</div>

					<nav className="flex items-center space-x-4">
						{user ? (
							<>
								{/* User Profile */}
								<div className="flex items-center space-x-3">
									<div className="w-8 h-8 bg-[#037764] rounded-full flex items-center justify-center">
										<span className="text-white text-sm font-medium">{userRoleInfo.icon}</span>
									</div>
									<div className="hidden md:block">
										<p className="text-sm font-medium text-gray-900">{user?.name || "User"}</p>
										<p className="text-xs text-gray-500">{userRoleInfo.role?.charAt(0)?.toUpperCase() + userRoleInfo.role?.slice(1) || "User"}</p>
									</div>

									{/* User Dropdown */}
									<div className="relative group">
										<button className="flex items-center text-sm font-medium text-gray-700 hover:text-[#037764] focus:outline-none">
											<svg className="h-4 w-4" fill="currentColor" viewBox="0 0 20 20">
												<path fillRule="evenodd" d="M5.293 7.293a1 1 0 011.414 0L10 10.586l3.293-3.293a1 1 0 111.414 1.414l-4 4a1 1 0 01-1.414 0l-4-4a1 1 0 010-1.414z" clipRule="evenodd" />
											</svg>
										</button>
										<div className="absolute right-0 mt-2 w-48 rounded-md shadow-lg bg-white ring-1 ring-black ring-opacity-5 opacity-0 invisible group-hover:opacity-100 group-hover:visible transition-all duration-200">
																							<div className="py-1">
													{user.role === "platform-admin" && (
														<Link href="/platform" className="block px-4 py-2 text-sm text-gray-700 hover:bg-gray-100">
															Onboarded schools
														</Link>
													)}
													<Link href="/profile" className="block px-4 py-2 text-sm text-gray-700 hover:bg-gray-100">
													Your Profile
												</Link>
												<Link href="/settings" className="block px-4 py-2 text-sm text-gray-700 hover:bg-gray-100">
													Settings
												</Link>
												<button onClick={logout} className="w-full text-left px-4 py-2 text-sm text-gray-700 hover:bg-gray-100">
													Sign out
												</button>
											</div>
										</div>
									</div>
								</div>
							</>
						) : (
							<>
								{/* Public navigation - only show when not logged in */}
								<Link href="/#book-demo" className="bg-[#037764] text-white px-4 py-2 rounded-md text-sm font-medium hover:bg-[#025a4a] transition-colors">
									Book a demo
								</Link>
							</>
						)}
					</nav>
				</div>
			</div>
		</header>
	);
}
