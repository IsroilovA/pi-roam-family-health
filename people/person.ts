// A person of the family: what the body formulas need of them, and their color.
import { type Brand, int, num, obj, oneOf, opt, type Static, str } from "@earendil-works/pi-roam/v1";

export type PersonId = Brand<string, "aisroilov.miscale.person">;
export const PersonId = str<PersonId>();

export const Sex = oneOf("female", "male");
export type Sex = Static<typeof Sex>;

/** What people enter. */
export const PersonFields = {
	name: str({ pattern: "\\S", max: 100 }),
	sex: Sex,
	/** Year, month and day: `1986-04-12`. */
	bornOn: str({ pattern: "^\\d{4}-\\d{2}-\\d{2}$" }),
	/** In centimeters. Not meters or inches by mistake. */
	heightCm: num({ min: 50, max: 250 }),
};

export const NewPerson = obj(PersonFields);
export type NewPerson = Static<typeof NewPerson>;

/** What of a person changes; the rest stays as it is. */
export const PersonChange = obj({
	name: opt(PersonFields.name),
	sex: opt(PersonFields.sex),
	bornOn: opt(PersonFields.bornOn),
	heightCm: opt(PersonFields.heightCm),
});
export type PersonChange = Static<typeof PersonChange>;

export const Person = obj({
	person: PersonId,
	...PersonFields,
	/** Which of Elanor's colors for a message's sender. It says who, never how. */
	color: int(),
});
export type Person = Static<typeof Person>;

/** Elanor's sender colors, those furthest apart first, without 2: it is red, and nobody is a warning. */
const COLORS = [1, 4, 6, 3, 5] as const;

/** A color for one more person: one nobody of `taken` has, while there is one. */
export const freeColor = (taken: readonly number[]): number =>
	COLORS.find((color) => !taken.includes(color)) ?? COLORS[taken.length % COLORS.length]!;

/** How old someone born on `bornOn` is on the day of `at`, in whole years, where the reader is. */
export function ageAt(bornOn: string, at: number): number {
	const [year = 0, month = 0, day = 0] = bornOn.split("-").map(Number);
	const then = new Date(at);
	const hadBirthday = then.getMonth() + 1 > month || (then.getMonth() + 1 === month && then.getDate() >= day);
	return Math.max(0, then.getFullYear() - year - (hadBirthday ? 0 : 1));
}
