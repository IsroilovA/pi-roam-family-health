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

const PersonName = str({ pattern: "\\S", max: 100 });

const DETAILS = {
	sex: Sex,
	/** Year, month and day: `1986-04-12`. */
	bornOn: str({ pattern: "^\\d{4}-\\d{2}-\\d{2}$" }),
	heightCm: num(HEIGHTS),
};
export const Details = obj(DETAILS);
export type Details = Static<typeof Details>;

export const NewPerson = obj({
	/** An account, or just a name. */
	who: union([obj({ kind: lit("account"), account: AccountId }), obj({ kind: lit("name"), name: PersonName })]),
	...DETAILS,
});
export type NewPerson = Static<typeof NewPerson>;

/** What of a person changes; the rest stays as it is. */
export const PersonChange = obj({
	/** Shown only while they have no account. */
	name: opt(PersonName),
	sex: opt(DETAILS.sex),
	bornOn: opt(DETAILS.bornOn),
	heightCm: opt(DETAILS.heightCm),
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
	/** From 1 to `COLORS`. It says who, never how. */
	color: int(),
});
export type Person = Static<typeof Person>;

/** How many colors there are (`people.module.css`), those furthest apart first. */
const COLORS = 8;

/** A color for one more person: the first nobody of `taken` has, or the one the fewest have. */
export function freeColor(taken: readonly number[]): number {
	const count = (color: number) => taken.filter((one) => one === color).length;
	return Array.from({ length: COLORS }, (_, i) => i + 1).reduce((best, one) =>
		count(one) < count(best) ? one : best,
	);
}

/** How old someone born on `bornOn` is on the day of `at`, in whole years, where the reader is. */
export function ageAt(bornOn: string, at: number): number {
	const [year = 0, month = 0, day = 0] = bornOn.split("-").map(Number);
	const then = new Date(at);
	const hadBirthday = then.getMonth() + 1 > month || (then.getMonth() + 1 === month && then.getDate() >= day);
	return Math.max(0, then.getFullYear() - year - (hadBirthday ? 0 : 1));
}
