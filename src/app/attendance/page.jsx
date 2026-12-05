"use client";

import { useEffect, useMemo, useState } from "react";
import ProtectedRoute from "@/components/ProtectedRoute";
import { useAuth } from "@/contexts/AuthContext";
import Sidebar from "@/components/Sidebar";

function AttendanceContent() {
	const { user } = useAuth();
	const role = user?.role;
	const isAdmin = role === "admin";
	const isTeacher = role === "teacher";

	// Check if user has appropriate role to access attendance
	if (!isAdmin && !isTeacher) {
		return (
			<div className="min-h-screen bg-gray-50 py-8 md:ml-64">
				<div className="max-w-3xl mx-auto px-4 sm:px-6 lg:px-8">
					<div className="bg-white rounded-lg shadow-sm border border-gray-200 p-6">
						<p className="text-gray-700">Attendance marking is available for Administrators and Teachers only.</p>
					</div>
				</div>
			</div>
		);
	}

	const [date, setDate] = useState(() => new Date().toISOString().slice(0, 10));
	const [people, setPeople] = useState([]);
	const [statuses, setStatuses] = useState({}); // id -> present|absent|late
	const [isSaving, setIsSaving] = useState(false);
	// "loading" | "ready" | "error" — Save stays off until the selected date loads.
	const [statusesState, setStatusesState] = useState("loading");
	const [statusesError, setStatusesError] = useState("");
	const [reloadCount, setReloadCount] = useState(0);
	// "loading" | "ready" | "error" — an empty list must never pass for a day
	// where nobody is enrolled, so marking stays off until this loads.
	const [peopleState, setPeopleState] = useState("loading");
	const [peopleError, setPeopleError] = useState("");
	const [peopleReloadCount, setPeopleReloadCount] = useState(0);

	// Load the people this role marks: teachers for an admin, students for a teacher.
	useEffect(() => {
		let cancelled = false;

		async function loadPeople() {
			const list = isAdmin ? "teachers" : "students";
			setPeopleState("loading");
			setPeopleError("");

			try {
				const res = await fetch(`/api/${list}`, { cache: "no-store" });
				const data = await res.json().catch(() => ({}));

				if (!res.ok) throw new Error(data.message || `Could not load ${list}.`);

				if (cancelled) return;
				setPeople(Array.isArray(data[list]) ? data[list] : []);
				setPeopleState("ready");
			} catch (error) {
				console.error("Could not load the attendance list:", error);

				if (cancelled) return;
				setPeople([]);
				setPeopleError(error.message || `Could not load ${list}.`);
				setPeopleState("error");
			}
		}

		if (isAdmin || isTeacher) loadPeople();

		return () => {
			cancelled = true;
		};
	}, [isAdmin, isTeacher, peopleReloadCount]);

	// Load the statuses already recorded for the selected date. Until they arrive
	// the table is not trustworthy, so marking and saving stay disabled.
	useEffect(() => {
		let cancelled = false;

		async function loadStatuses() {
			setStatusesState("loading");
			setStatusesError("");

			try {
				const res = await fetch(`/api/attendance?date=${encodeURIComponent(date)}`, {
					cache: "no-store",
				});
				const data = await res.json().catch(() => ({}));

				if (!res.ok) throw new Error(data.message || "The server did not return this date's records.");

				if (cancelled) return;
				setStatuses(data.records || {});
				setStatusesState("ready");
			} catch (error) {
				console.error("Could not load attendance:", error);

				if (cancelled) return;
				setStatuses({});
				setStatusesError(error.message || "The server did not return this date's records.");
				setStatusesState("error");
			}
		}

		if (isAdmin || isTeacher) loadStatuses();

		return () => {
			cancelled = true;
		};
	}, [date, isAdmin, isTeacher, reloadCount]);

	const statusesReady = statusesState === "ready";
	const peopleReady = peopleState === "ready";
	const markingReady = statusesReady && peopleReady;
	const canSave = markingReady && !isSaving && people.length > 0;

	const totals = useMemo(() => {
		const total = people.length;
		let present = 0;
		let absent = 0;
		let late = 0;
		for (const person of people) {
			const id = person.id;
			switch (statuses[id]) {
				case "present":
					present++;
					break;
				case "absent":
					absent++;
					break;
				case "late":
					late++;
					break;
				default:
					break;
			}
		}
		return { total, present, absent, late };
	}, [people, statuses]);

	const setAll = (value) => {
		if (!markingReady) return;

		const next = {};
		for (const p of people) next[p.id] = value;
		setStatuses(next);
	};

	const handleSave = async () => {
		if (!markingReady) return;

		setIsSaving(true);

		try {
			const res = await fetch("/api/attendance", {
				method: "POST",
				headers: { "Content-Type": "application/json" },
				body: JSON.stringify({ date, records: statuses }),
			});
			const data = await res.json().catch(() => ({}));

			if (!res.ok) throw new Error(data.message || "Could not save attendance.");

			alert(data.message || "Attendance saved.");
		} catch (error) {
			console.error("Could not save attendance:", error);
			alert(error.message);
		} finally {
			setIsSaving(false);
		}
	};

	return (
		<div className="min-h-screen bg-[#F9FEFA] py-8 md:ml-64">
			<div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8">
				<div className="bg-white rounded-lg shadow-sm border border-gray-200 p-6 mb-6">
					<div className="flex items-center justify-between">
						<div>
							<h1 className="text-2xl font-bold text-gray-900">{isAdmin ? "Mark Teachers' Attendance" : "Mark Students' Attendance"}</h1>
							<p className="text-gray-600 mt-1">Select a date and update statuses for each {isAdmin ? "teacher" : "student"}.</p>
						</div>
						<label
							htmlFor="attendance-date"
							className="flex items-center gap-2 text-sm text-gray-700"
						>
							Date
							<input
								id="attendance-date"
								type="date"
								value={date}
								onChange={(e) => setDate(e.target.value)}
								className="px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-[#037764]"
							/>
						</label>
					</div>
				</div>

				{peopleState === "error" && (
					<div role="alert" className="mb-6 rounded-lg border border-[#b42318]/40 bg-white p-4">
						<p className="text-sm font-medium text-[#b42318]">
							Could not load the {isAdmin ? "teacher" : "student"} list.
						</p>
						<p className="mt-1 text-sm text-gray-700">
							{peopleError} Without this list there is no one to mark, so marking and saving are turned off until it loads.
						</p>
						<button
							type="button"
							onClick={() => setPeopleReloadCount((count) => count + 1)}
							className="mt-3 min-h-11 px-4 py-2 rounded-md border border-gray-300 text-sm font-medium text-gray-900 hover:bg-gray-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#037764]"
						>
							Try again
						</button>
					</div>
				)}

				{statusesState === "error" && (
					<div role="alert" className="mb-6 rounded-lg border border-[#b42318]/40 bg-white p-4">
						<p className="text-sm font-medium text-[#b42318]">Could not load attendance for {date}.</p>
						<p className="mt-1 text-sm text-gray-700">
							{statusesError} Records may already exist for this date, so marking and saving are turned off until they load.
						</p>
						<button
							type="button"
							onClick={() => setReloadCount((count) => count + 1)}
							className="mt-3 min-h-11 px-4 py-2 rounded-md border border-gray-300 text-sm font-medium text-gray-900 hover:bg-gray-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#037764]"
						>
							Try again
						</button>
					</div>
				)}

				{statusesState === "loading" && (
					<p role="status" className="mb-6 text-sm text-gray-600">
						Loading saved attendance for {date}…
					</p>
				)}

				<div className="grid grid-cols-1 lg:grid-cols-3 gap-6 mb-6">
					<div className="bg-white rounded-lg shadow-sm border border-gray-200 p-4">
						<p className="text-sm text-gray-600">Total</p>
						<p className="text-2xl font-semibold text-gray-900">{totals.total}</p>
					</div>
					<div className="bg-white rounded-lg shadow-sm border border-gray-200 p-4">
						<p className="text-sm text-gray-600">Present</p>
						<p className="text-2xl font-semibold text-green-700">{totals.present}</p>
					</div>
					<div className="bg-white rounded-lg shadow-sm border border-gray-200 p-4">
						<p className="text-sm text-gray-600">Absent</p>
						<p className="text-2xl font-semibold text-red-700">{totals.absent}</p>
					</div>
				</div>

				<div className="bg-white rounded-lg shadow-sm border border-gray-200">
					<div className="flex items-center justify-between px-4 py-3 border-b border-gray-200">
						<div className="flex gap-2">
							<button onClick={() => setAll("present")} disabled={!markingReady} className="px-3 py-2 bg-green-600 text-white rounded-md text-sm hover:bg-green-700 disabled:opacity-60 disabled:cursor-not-allowed">
								Mark all Present
							</button>
							<button onClick={() => setAll("absent")} disabled={!markingReady} className="px-3 py-2 bg-red-600 text-white rounded-md text-sm hover:bg-red-700 disabled:opacity-60 disabled:cursor-not-allowed">
								Mark all Absent
							</button>
							<button onClick={() => setAll("late")} disabled={!markingReady} className="px-3 py-2 bg-yellow-500 text-white rounded-md text-sm hover:bg-yellow-600 disabled:opacity-60 disabled:cursor-not-allowed">
								Mark all Late
							</button>
						</div>
						<button onClick={handleSave} disabled={!canSave} className="px-4 py-2 bg-[#037764] text-white rounded-md text-sm hover:bg-[#025a4a] disabled:opacity-60 disabled:cursor-not-allowed">
							{isSaving ? "Saving…" : "Save"}
						</button>
					</div>

					<div className="overflow-x-auto">
						<table className="min-w-full divide-y divide-gray-200">
							<thead className="bg-gray-50">
								<tr>
									<th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Name</th>
									<th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Status</th>
								</tr>
							</thead>
							<tbody className="bg-white divide-y divide-gray-200">
								{(people || []).map((p) => {
									const displayName = isAdmin ? `${p.firstName || ""} ${p.middleName ? p.middleName + " " : ""}${p.lastName || ""}`.trim() : `${p.firstName || ""} ${p.middleName ? p.middleName + " " : ""}${p.lastName || ""}`.trim();
									const current = statuses[p.id] || "";
									return (
										<tr key={p.id} className="hover:bg-gray-50">
											<td className="px-6 py-3 whitespace-nowrap">
												<div className="text-sm font-medium text-gray-900">{displayName || "Unnamed"}</div>
											</td>
											<td className="px-6 py-3 whitespace-nowrap">
												<div className="flex items-center gap-2">
													<button onClick={() => setStatuses((s) => ({ ...s, [p.id]: "present" }))} disabled={!markingReady} className={`px-3 py-1 rounded-md text-xs disabled:opacity-60 disabled:cursor-not-allowed ${current === "present" ? "bg-green-600 text-white" : "bg-green-50 text-green-700 hover:bg-green-100"}`}>
														Present
													</button>
													<button onClick={() => setStatuses((s) => ({ ...s, [p.id]: "absent" }))} disabled={!markingReady} className={`px-3 py-1 rounded-md text-xs disabled:opacity-60 disabled:cursor-not-allowed ${current === "absent" ? "bg-red-600 text-white" : "bg-red-50 text-red-700 hover:bg-red-100"}`}>
														Absent
													</button>
													<button onClick={() => setStatuses((s) => ({ ...s, [p.id]: "late" }))} disabled={!markingReady} className={`px-3 py-1 rounded-md text-xs disabled:opacity-60 disabled:cursor-not-allowed ${current === "late" ? "bg-yellow-500 text-white" : "bg-yellow-50 text-yellow-700 hover:bg-yellow-100"}`}>
														Late
													</button>
												</div>
											</td>
										</tr>
									);
								})}
							</tbody>
						</table>
					</div>
				</div>
			</div>
		</div>
	);
}

export default function AttendancePage() {
	return (
		<ProtectedRoute>
			<Sidebar />
			<AttendanceContent />
		</ProtectedRoute>
	);
}
