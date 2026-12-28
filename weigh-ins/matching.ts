// Whose a weigh-in is, and who is asked where that isn't clear. A person's own word stands above both.
import type { PersonId } from "../people/person.ts";

/** In 0.1 kg, as everywhere a weight is saved. Further away it is someone else. */
const NEAR = 30;

export type Known = {
	readonly person: PersonId;
	/** What they weighed last; `undefined`: never. */
	readonly last: number | undefined;
};

const isNear = (weight: number, { last }: Known) => last !== undefined && Math.abs(last - weight) <= NEAR;

/**
 * Who `weight` is given to by itself, worked out once, as it comes: the one person who last weighed about as much, or the
 * only one there is, for their first. `undefined`: people say.
 */
export function matched(family: readonly Known[], weight: number): PersonId | undefined {
	const near = family.filter((one) => isNear(weight, one));
	if (near.length === 1) return near[0]!.person;
	const [only, ...others] = family;
	return only !== undefined && others.length === 0 && only.last === undefined ? only.person : undefined;
}

/** Those of `family` it could be, who are asked: whoever last weighed about as much, and whoever never did. */
export const possible = <K extends Known>(family: readonly K[], weight: number): K[] =>
	family.filter((one) => one.last === undefined || isNear(weight, one));

/** `family` by how close they last weighed to `weight`; those never weighed last. */
export function nearestFirst<K extends Known>(family: readonly K[], weight: number): K[] {
	const away = ({ last }: Known) => (last === undefined ? Number.MAX_VALUE : Math.abs(last - weight));
	return family.toSorted((a, b) => away(a) - away(b));
}
