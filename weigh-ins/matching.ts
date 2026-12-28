// Whose a weigh-in is, worked out once, as its weight comes. A person's own word stands above it and is never undone.
import type { PersonId } from "../people/person.ts";

/** In 0.1 kg, as everywhere a weight is saved. Further away it is someone else. */
const NEAR = 30;

export type LastWeight = { readonly person: PersonId; readonly weight: number };

/** The one person who last weighed about `weight`; `undefined` where that is nobody or several: then people say. */
export function matched(last: readonly LastWeight[], weight: number): PersonId | undefined {
	const near = last.filter((one) => Math.abs(one.weight - weight) <= NEAR);
	return near.length === 1 ? near[0]!.person : undefined;
}
