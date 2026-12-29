// A person of the family: what the body formulas need of them, their color, and their Pi account if they have one.
import {
	PersonId as AccountId,
	type Brand,
	int,
	lit,
	nul,
	num,
	obj,
	oneOf,
	opt,
	type Static,
	str,
	union,
} from "@earendil-works/pi-roam/v1";

/** A person of a family. Not Pi's own person, which is an account here. */
export type PersonId = Brand<string, "aisroilov.health.person">;
export const PersonId = str<PersonId>();

export { AccountId };

/** An account as people choose one. Its name is Pi's. */
export const Account = obj({ account: AccountId, name: str() });
export type Account = Static<typeof Account>;

/** `null`: none, such as a child's. */
export const AccountOrNone = union([AccountId, nul()]);

export const Sex = oneOf("female", "male");
export type Sex = Static<typeof Sex>;

/** Heights the formulas are asked for, in cm. */
export const HEIGHTS = { min: 50, max: 230 } as const;
/** Ages a guest can have, in whole years. */
export const GUEST_AGES = { min: 1, max: 100 } as const;

const PersonName = str({ pattern: "\\S", max: 100 });

/** The colors there are (`face.module.css`), those furthest apart first. */
export const COLORS: readonly number[] = [1, 2, 3, 4, 5, 6, 7, 8];
export const Color = int({ min: 1, max: COLORS.length });

const DETAILS = {
	sex: Sex,
	/** Year, month and day: `1986-04-12`. */
	bornOn: str({ pattern: "^\\d{4}-\\d{2}-\\d{2}$" }),
	heightCm: num(HEIGHTS),
};
export const Details = obj(DETAILS);
export type Details = Static<typeof Details>;

export const NEW_PERSON = {
	/** An account, or just a name. */
	who: union([obj({ kind: lit("account"), account: AccountId }), obj({ kind: lit("name"), name: PersonName })]),
	...DETAILS,
	color: Color,
};
const NewPerson = obj(NEW_PERSON);
export type NewPerson = Static<typeof NewPerson>;

/** What of a person changes; the rest stays as it is. */
export const PersonChange = obj({
	/** Shown only while they have no account. */
	name: opt(PersonName),
	sex: opt(DETAILS.sex),
	bornOn: opt(DETAILS.bornOn),
	heightCm: opt(DETAILS.heightCm),
	color: opt(Color),
});
export type PersonChange = Static<typeof PersonChange>;

/** Which account a person becomes. Refused if either has changed for whoever says so: `was` and `from` are as they saw it. */
export const Connection = obj({
	person: PersonId,
	/** Their account until now. */
	was: AccountOrNone,
	account: AccountOrNone,
	/** Who has `account` until now, and has none then; `null`: nobody here. */
	from: union([PersonId, nul()]),
});
export type Connection = Static<typeof Connection>;

export const Person = obj({
	person: PersonId,
	account: AccountOrNone,
	/** Their account's, or where there is none, the one given here. */
	name: str(),
	...DETAILS,
	/** It says who, never how. */
	color: Color,
});
export type Person = Static<typeof Person>;

/** A color for one more person: the first nobody of `taken` has, or the one the fewest have. */
export function freeColor(taken: readonly number[]): number {
	const count = (color: number) => taken.filter((one) => one === color).length;
	return COLORS.reduce((best, one) => (count(one) < count(best) ? one : best));
}

/** A day as it is saved: `1986-04-12`. The 31st of a shorter month is its last. */
export function isoDay(year: number, month: number, day: number): string {
	const two = (number: number) => String(number).padStart(2, "0");
	return `${year}-${two(month)}-${two(Math.min(day, daysIn(year, month)))}`;
}

export const daysIn = (year: number, month: number) => new Date(year, month, 0).getDate();

/** A birth date that makes someone `age` on the day of `at`: near enough to start from. */
export function bornOnAt(age: number, at: number): string {
	const [year = 0, month = 0, day = 0] = dayHere(at).split("-").map(Number);
	return isoDay(year - age, month, day);
}

/** The day of `at` where the reader is. */
export function dayHere(at: number): string {
	const day = new Date(at);
	return isoDay(day.getFullYear(), day.getMonth() + 1, day.getDate());
}

/** How old someone born on `bornOn` is on `day`, in whole years. */
export function ageOn(bornOn: string, day: string): number {
	const years = Number(day.slice(0, 4)) - Number(bornOn.slice(0, 4));
	return Math.max(0, day.slice(5) < bornOn.slice(5) ? years - 1 : years);
}
