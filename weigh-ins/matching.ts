// Whose a weigh-in is, and who is asked where that isn't clear. A person's own word stands above both.
import type { PersonId } from "../people/person.ts";
import type { WeighIn } from "./weigh-in.ts";

/** In 0.1 kg, as everywhere a weight is saved. Further away it is someone else. */
const NEAR = 30;

export type Known = {
	readonly person: PersonId;
	/** What they weighed last; `undefined`: never. */
	readonly last: number | undefined;
};

/** Those of `family` it could be, who are asked: whoever last weighed about as much, and whoever never did. */
export const possible = <K extends Known>(family: readonly K[], weight: number): K[] =>
	family.filter(({ last }) => last === undefined || Math.abs(last - weight) <= NEAR);

/**
 * Who `weight` is given to by itself, worked out once, as it comes: the only one it could be. Where they were never weighed
 * it could be a guest too, unless nobody else is here. `undefined`: people say.
 */
export function matched(family: readonly Known[], weight: number): PersonId | undefined {
	const [one, ...others] = possible(family, weight);
	if (one === undefined || others.length > 0) return undefined;
	return one.last !== undefined || family.length === 1 ? one.person : undefined;
}

/** `family` by how close they last weighed to `weight`; those never weighed last. */
export function nearestFirst<K extends Known>(family: readonly K[], weight: number): K[] {
	const away = ({ last }: Known) => (last === undefined ? Number.MAX_VALUE : Math.abs(last - weight));
	return family.toSorted((a, b) => away(a) - away(b));
}

/** Whether the family's `latest` is told in passing: it isn't the reader's, and they aren't `asked` whose it is. */
export const isNews = (latest: WeighIn, me: PersonId | undefined, asked: readonly WeighIn[]): boolean =>
	latest.person === null ? !asked.some(({ weighIn }) => weighIn === latest.weighIn) : latest.person !== me;
