// Class options shared by syllabi and lesson notes. A syllabus is tied to a
// class, and the teacher in charge of that class gets a lesson note written for
// it, so both forms build their list of classes the same way.

/** The classes the school runs, in the order they take. */
export const BASE_CLASSES = [
	"Creche",
	"Kindergarten 1",
	"Kindergarten 2",
	"Nursery 1",
	"Nursery 2",
	"Primary 1",
	"Primary 2",
	"Primary 3",
	"Primary 4",
	"Primary 5",
	"Primary 6",
	"Junior high school (JHS) 1",
	"Junior high school (JHS) 2",
	"Junior high school (JHS) 3",
	"Senior high school (SHS) 1",
	"Senior high school (SHS) 2",
	"Senior high school (SHS) 3",
];

/** The short names staff type for a stage, and the class they mean. */
const STAGES = [
	{ pattern: /^(jhs|junior high school)\s*/i, name: "Junior high school (JHS)", short: "JHS" },
	{ pattern: /^(shs|senior high school)\s*/i, name: "Senior high school (SHS)", short: "SHS" },
];

const cleanName = (value) => (typeof value === "string" ? value.trim().replace(/\s+/g, " ") : "");

/**
 * The class as the school spells it. "JHS 2" and "Junior high school 2" are the
 * same class as "Junior high school (JHS) 2", so a list of classes holds it once.
 */
export function canonicalClass(value) {
	const name = cleanName(value);

	for (const stage of STAGES) {
		const match = stage.pattern.exec(name);

		if (!match) continue;

		const number = name.slice(match[0].length).replace(/^\((?:jhs|shs)\)/i, "").trim();

		return number ? `${stage.name} ${number}` : stage.name;
	}

	// "creche" is the same class as "Creche", so the school's spelling wins.
	const known = BASE_CLASSES.find((entry) => entry.toLowerCase() === name.toLowerCase());

	return known || name;
}

/**
 * Every spelling of a class that should find the same teacher in charge: the
 * name as it was typed, the full spelling, and the short one ("JHS 2").
 */
export function classAliases(value) {
	const name = cleanName(value);
	const canonical = canonicalClass(name);
	const aliases = new Set([name, canonical, name.toLowerCase(), canonical.toLowerCase()].filter(Boolean));

	for (const stage of STAGES) {
		if (!canonical.toLowerCase().startsWith(stage.name.toLowerCase())) continue;

		const number = canonical.slice(stage.name.length).trim();

		aliases.add(number ? `${stage.short} ${number}` : stage.short);
	}

	return [...aliases];
}

/** Where a class sits in that order; a class that is not one of them comes last. */
const rankOf = (name) => {
	const key = name.toLowerCase();
	const index = BASE_CLASSES.findIndex((entry) => entry.toLowerCase() === key);

	return index === -1 ? BASE_CLASSES.length : index;
};

/**
 * The classes above plus every class a member of staff is in charge of, without
 * repeats, in teaching order. A class that is not one of the defaults follows
 * them, sorted by name.
 */
export function classOptionsFor(teachers = []) {
	const seen = new Set();
	const classes = [];

	for (const value of [...BASE_CLASSES, ...teachers.map((teacher) => teacher.assignedClass)]) {
		const name = canonicalClass(value);
		const key = name.toLowerCase();

		if (!name || seen.has(key)) continue;

		seen.add(key);
		classes.push(name);
	}

	return classes.sort(
		(left, right) => rankOf(left) - rankOf(right) || left.localeCompare(right, undefined, { numeric: true }),
	);
}
