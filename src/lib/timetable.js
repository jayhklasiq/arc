// The school day and its timetable grid, shared by the timetable page and the
// API. Lessons last 40 minutes; the day starts at 7:30, has a 30-minute break
// and a 40-minute lunch, and ends at 16:00.

export const SCHOOL_DAY = { start: "07:30", end: "16:00" };
export const LESSON_MINUTES = 40;
export const BREAK_MINUTES = 30;
export const LUNCH_MINUTES = 40;

/** Monday to Friday: the days a timetable covers. */
export const TIMETABLE_DAYS = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday"];

const minutesOf = (clock) => {
	const [hours, minutes] = clock.split(":").map(Number);

	return hours * 60 + minutes;
};

const clockOf = (minutes) =>
	`${String(Math.floor(minutes / 60)).padStart(2, "0")}:${String(minutes % 60).padStart(2, "0")}`;

/** A stored 24-hour time as it is shown: "7:30 am". */
const displayClock = (clock) => {
	const [hours, minutes] = clock.split(":").map(Number);
	const hour = hours % 12 === 0 ? 12 : hours % 12;

	return `${hour}:${String(minutes).padStart(2, "0")} ${hours < 12 ? "am" : "pm"}`;
};

// The day in order: two lessons, a break, three lessons, lunch, then the rest.
// The blocks add up to the 8 and a half hours between 7:30 and 16:00.
const BLOCKS = [
	{ kind: "lesson", count: 2 },
	{ kind: "break", count: 1 },
	{ kind: "lesson", count: 3 },
	{ kind: "lunch", count: 1 },
	{ kind: "lesson", count: 6 },
];

const MINUTES_BY_KIND = {
	lesson: LESSON_MINUTES,
	break: BREAK_MINUTES,
	lunch: LUNCH_MINUTES,
};

const LABELS_BY_KIND = { break: "Break", lunch: "Lunch" };

/** Every slot of the school day, in order, with its start and end time. */
export const TIMETABLE_SLOTS = (() => {
	const slots = [];
	let clock = minutesOf(SCHOOL_DAY.start);
	let period = 0;

	for (const block of BLOCKS) {
		for (let index = 0; index < block.count; index += 1) {
			const start = clock;
			const end = start + MINUTES_BY_KIND[block.kind];

			if (block.kind === "lesson") period += 1;

			slots.push({
				id: block.kind === "lesson" ? `period-${period}` : block.kind,
				kind: block.kind,
				period: block.kind === "lesson" ? period : null,
				label: block.kind === "lesson" ? `Period ${period}` : LABELS_BY_KIND[block.kind],
				start: clockOf(start),
				end: clockOf(end),
				time: `${displayClock(clockOf(start))} – ${displayClock(clockOf(end))}`,
			});

			clock = end;
		}
	}

	return slots;
})();

/** The school day as it is shown: "7:30 am – 4:00 pm". */
export const SCHOOL_DAY_LABEL = `${displayClock(SCHOOL_DAY.start)} – ${displayClock(SCHOOL_DAY.end)}`;

/** A subject name compared without case or repeated spaces. */
export const subjectKey = (value) =>
	typeof value === "string" ? value.trim().toLowerCase().replace(/\s+/g, " ") : "";

const lessonSlots = TIMETABLE_SLOTS.filter((slot) => slot.kind === "lesson");

// A time cell from a CSV file or hand typing, and from a spreadsheet, where a
// time is a fraction of a day (7:30 am is 0.3125). A date reads as its clock.
const cleanTimeCell = (value) => {
	if (value instanceof Date) {
		return displayClock(clockOf(value.getHours() * 60 + value.getMinutes()));
	}

	if (typeof value === "number") {
		if (value > 0 && value < 1) return displayClock(clockOf(Math.round(value * 1440)));

		return String(value);
	}

	return typeof value === "string" ? value.trim().toLowerCase().replace(/\s+/g, " ") : "";
};

const minutesOfClock = (text) => {
	const match = /^(\d{1,2})(?:[:.](\d{2}))?\s*(am|pm)?$/.exec(text);

	if (!match) return null;

	let hours = Number(match[1]);
	const minutes = match[2] ? Number(match[2]) : 0;

	if (minutes > 59) return null;

	if (match[3]) {
		if (hours < 1 || hours > 12) return null;

		hours = (hours % 12) + (match[3] === "pm" ? 12 : 0);
	} else if (hours > 23) {
		return null;
	}

	return hours * 60 + minutes;
};

/**
 * The lesson a timetable import's time cell means: "7:30 am", "07:30", a whole
 * slot such as "7:30 am – 8:10 am" (its start decides), or the period itself:
 * "Period 3", "period-3" or "3".
 * Returns { slot } or { error }, the reason a row is skipped.
 */
export function slotForTimeText(value) {
	const text = cleanTimeCell(value);

	if (!text) {
		return { error: "Write the lesson time, e.g. 7:30 am or Period 1" };
	}

	const named = /^(?:period|p)\s*-?\s*(\d{1,2})$|^(\d{1,2})$/.exec(text);
	const period = named ? Number(named[1] ?? named[2]) : null;
	const start = named ? null : minutesOfClock(text.split(/\s*(?:–|—|-|\bto\b)\s*/)[0]);
	const slot = named
		? lessonSlots.find((entry) => entry.period === period) || null
		: TIMETABLE_SLOTS.find((entry) => minutesOf(entry.start) === start) || null;

	if (named && !slot) {
		return { error: `The school day has ${lessonSlots.length} lessons, not ${period}` };
	}

	if (!named && start === null) {
		return { error: `"${text}" is not a time — write it like 7:30 am or Period 1` };
	}

	if (!slot) {
		return { error: `No lesson starts then — lessons run ${SCHOOL_DAY_LABEL}` };
	}

	if (slot.kind !== "lesson") {
		return { error: `${slot.label} (${slot.time}) is not a lesson period` };
	}

	return { slot };
}
