// The page's body values (`body/values.ts`) as agents get them: a field each, with its unit in its name.
import { described, num, obj, opt, type Static } from "@earendil-works/pi-roam/v1";
import { type Body, VALUES } from "../body/values.ts";
import type { Unit } from "../trend/trend.ts";

const IN_NAME: Record<Unit, string> = {
	percent: "Percent",
	kg: "Kg",
	kcal: "KcalPerDay",
	bpm: "PerMinute",
	level: "Level",
	index: "",
};

/** The share and what it weighs are one value on the page, and two fields here. */
const FIELDS = VALUES.flatMap(({ name, unit, of, mass }) => [
	{ field: `${name}${IN_NAME[unit]}`, unit, of },
	...(mass === undefined ? [] : [{ field: `${name}Kg`, unit: "kg" as const, of: mass }]),
]);

/** What a name doesn't say. */
const NOTES: Readonly<Record<string, string>> = { visceralFatLevel: "1 to 59", idealWeightKg: "From height alone" };

/** One that wasn't measured, such as a pulse, isn't there. */
export const BODY_VALUES = Object.fromEntries(
	FIELDS.map(({ field }) => [field, opt(NOTES[field] === undefined ? num() : described(num(), NOTES[field]))]),
) as unknown as Record<
	string,
	// Cast: a field that is left out is no value of undefined, as TypeScript has it for fields known by no name.
	ReturnType<typeof num>
>;
/** `title`: agents read it once, however many answers have it. */
export const BodyValues = { ...obj(BODY_VALUES), title: "BodyValues" };
export type BodyValues = Static<typeof BodyValues>;

/** As exact as the page says it. */
export const rounded = (value: number, unit: Unit): number =>
	unit === "kg" || unit === "percent" || unit === "index" ? Math.round(value * 10) / 10 : Math.round(value);

export const average = (values: readonly number[]) => values.reduce((sum, value) => sum + value, 0) / values.length;

/** Of one weigh-in, or the averages of several; `null`: none of them was barefoot. */
export function bodyValues(bodies: readonly Body[]): BodyValues | null {
	if (bodies.length === 0) return null;
	return Object.fromEntries(
		FIELDS.flatMap(({ field, unit, of }) => {
			const measured = bodies.flatMap((body) => of(body) ?? []);
			return measured.length === 0 ? [] : [[field, rounded(average(measured), unit)]];
		}),
	);
}
