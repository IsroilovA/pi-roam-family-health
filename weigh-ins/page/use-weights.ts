// People's weights as the page needs them: each one's trend, and what everyone weighed last.
import type { EpochMs } from "@earendil-works/pi-roam/v1";
import { useHeld, useHeldEach } from "@earendil-works/pi-roam/v1/web";
import { useMemo } from "react";
import type { Family } from "../../people/page/family.ts";
import type { Person, PersonId } from "../../people/person.ts";
import type { Point, Range } from "../../trend/trend.ts";
import { History } from "../history.ts";

/** In kg: less is no change, and what a chart's height shows at least. */
export const WEIGHT_STEADY = 0.3;
export const WEIGHT_LEAST = 3;

export const weightPoint = ({ at, weight }: { readonly at: EpochMs; readonly weight: number }): Point => ({
	at,
	value: weight / 10,
});

export type WeightTrend =
	| { readonly kind: "loading" }
	| { readonly kind: "failed"; readonly error: string }
	| { readonly kind: "ready"; readonly range: Range; readonly points: readonly Point[] };

const LOADING: WeightTrend = { kind: "loading" };
const WEIGHTS = ["range", "weights"] as const;

const first = ({ workspace, scale }: Family, { person }: Person) =>
	({ workspace, scale, person, range: "first" }) as const;

/** `person`'s weights over the range to start with. */
export function useWeightTrend(family: Family, person: Person): WeightTrend {
	const hold = useHeld(History, first(family, person), WEIGHTS);
	return useMemo(() => {
		if (hold.kind === "failed") return hold;
		// Who may no longer read it is about to lose the whole page.
		if (hold.kind !== "ready") return LOADING;
		const { range, weights } = hold.held.data;
		return { kind: "ready", range, points: weights.rows.map(weightPoint) };
	}, [hold]);
}

/** Everyone, whoever last weighed the closest to `weight` first, with that weight; those never weighed last. */
export function useNearest(family: Family, weight: number): readonly { person: Person; last: number | undefined }[] {
	const holds = useHeldEach(
		History,
		family.people.map((person) => first(family, person)),
		["weights"],
	);
	return useMemo(() => {
		const last = new Map<PersonId, number>();
		for (const [i, { person }] of family.people.entries()) {
			const hold = holds[i];
			const newest = hold?.kind === "ready" ? hold.held.data.weights.rows.at(-1) : undefined;
			if (newest !== undefined) last.set(person, newest.weight);
		}
		const away = (one: number | undefined) => (one === undefined ? Number.MAX_VALUE : Math.abs(one - weight));
		return family.people
			.map((person) => ({ person, last: last.get(person.person) }))
			.sort((a, b) => away(a.last) - away(b.last));
	}, [family.people, holds, weight]);
}
