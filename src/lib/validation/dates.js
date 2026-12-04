// One place that reads dates from forms, CSV files and Excel sheets, and prints
// them. Everything becomes a plain "YYYY-MM-DD" string, so a stored date never
// depends on a timezone.
//
// Spreadsheets hand out day counts: 42114 is 2015-04-16 in Excel's 1900 date
// system, but `new Date("42114")` reads it as the year 42114 — that is how an
// imported student ended up born in the year 42114, aged "-40886 years".

const DAY_MS = 24 * 60 * 60 * 1000;
// Excel's day 1 is 1900-01-01; its epoch is 1899-12-30 (1990-02-29 is a bug
// Excel keeps, so day 60 is one day off, which no school record will hit).
const EXCEL_EPOCH_UTC = Date.UTC(1899, 11, 30);
const MIN_YEAR = 1900;
const MAX_YEAR = 2100;
// Day counts below five digits cover 1900–1927, so a short number is far more
// likely a mistyped year ("2015") than a real date. Refuse it, do not guess.
const MIN_EXCEL_SERIAL = 10000;
const MAX_EXCEL_SERIAL = Math.round((Date.UTC(MAX_YEAR, 11, 31) - EXCEL_EPOCH_UTC) / DAY_MS);

const pad = (value) => String(value).padStart(2, "0");

const plausibleYear = (year) => Number.isInteger(year) && year >= MIN_YEAR && year <= MAX_YEAR;

/** "YYYY-MM-DD" for a real calendar date, null for anything else. */
const isoFromParts = (year, month, day) => {
	if (!plausibleYear(year)) return null;
	if (!Number.isInteger(month) || month < 1 || month > 12) return null;
	if (!Number.isInteger(day) || day < 1 || day > 31) return null;

	const date = new Date(Date.UTC(year, month - 1, day));

	// 31 February and friends roll over; checking the parts catches that.
	if (date.getUTCMonth() !== month - 1 || date.getUTCDate() !== day) return null;

	return `${year}-${pad(month)}-${pad(day)}`;
};

/** An Excel day count → "YYYY-MM-DD", or null when it is out of range. */
const isoFromExcelSerial = (serial) => {
	if (!Number.isFinite(serial)) return null;

	const days = Math.round(serial);

	if (days < MIN_EXCEL_SERIAL || days > MAX_EXCEL_SERIAL) return null;

	const date = new Date(EXCEL_EPOCH_UTC + days * DAY_MS);

	return isoFromParts(date.getUTCFullYear(), date.getUTCMonth() + 1, date.getUTCDate());
};

const isoFromDate = (date) => {
	if (Number.isNaN(date.getTime())) return null;

	// A Date keeps its local calendar day (spreadsheet readers build local
	// dates); UTC parts cover dates built from a UTC midnight.
	const parts = [
		[date.getFullYear(), date.getMonth() + 1, date.getDate()],
		[date.getUTCFullYear(), date.getUTCMonth() + 1, date.getUTCDate()],
	];

	for (const [year, month, day] of parts) {
		const iso = isoFromParts(year, month, day);

		if (iso) return iso;
	}

	// Records written before this parser: the year is really a day count, so
	// the date is already normalised with the misleading "01-01".
	for (const [year, month, day] of parts) {
		if (month === 1 && day === 1) {
			const iso = isoFromExcelSerial(year);

			if (iso) return iso;
		}
	}

	return null;
};

// "2015-04-16" or "2015/4/16": a four-digit year first is never ambiguous.
const YEAR_FIRST = /^(\d{4})[-/.](\d{1,2})[-/.](\d{1,2})$/;
// "16/04/2015": day first, the order this app prints dates in.
const DAY_FIRST = /^(\d{1,2})[-/.](\d{1,2})[-/.](\d{4})$/;

const isoFromNumericText = (text) => {
	const yearFirst = YEAR_FIRST.exec(text);

	if (yearFirst) {
		return isoFromParts(Number(yearFirst[1]), Number(yearFirst[2]), Number(yearFirst[3]));
	}

	const dayFirst = DAY_FIRST.exec(text);

	if (!dayFirst) return null;

	const first = Number(dayFirst[1]);
	const second = Number(dayFirst[2]);
	// Day first unless only the second number can be a month ("04/16/2015").
	const [month, day] = first <= 12 && second > 12 ? [first, second] : [second, first];

	return isoFromParts(Number(dayFirst[3]), month, day);
};

/**
 * Normalises one date value into "YYYY-MM-DD".
 * Returns "" when the value is blank and null when it is not a real date.
 */
export function toIsoDate(value) {
	if (value instanceof Date) return isoFromDate(value);

	// A number in a spreadsheet date column is an Excel day count, not a year.
	if (typeof value === "number") return isoFromExcelSerial(value);

	if (typeof value !== "string") return "";

	const text = value.trim();

	if (!text) return "";

	// "42114" is Excel's day count for 2015-04-16, never the year 42114.
	if (/^\d+$/.test(text)) return text.length < 5 ? null : isoFromExcelSerial(Number(text));

	const numeric = isoFromNumericText(text);

	if (numeric !== null) return numeric;

	const date = new Date(text);

	if (Number.isNaN(date.getTime())) return null;

	// Rejects a five-digit year ("42114-01-01") and anything outside 1900–2100.
	return isoFromDate(date);
}

/** "2015-04-16" → "16 Apr 2015"; never shifts the day to another timezone. */
export function formatDateLabel(value) {
	const iso = toIsoDate(value);

	if (!iso) return "Not set";

	const [year, month, day] = iso.split("-").map(Number);

	return new Date(Date.UTC(year, month - 1, day)).toLocaleDateString("en-GB", {
		day: "numeric",
		month: "short",
		year: "numeric",
		timeZone: "UTC",
	});
}
