// People's weights as the page needs them: each one's trend, and what everyone weighed last.
import type { EpochMs } from "@earendil-works/pi-roam/v1";
import { useHeld, useHeldEach } from "@earendil-works/pi-roam/v1/web";
import { useMemo } from "react";
import type { Family } from "../../people/page/family.ts";
import type { Person } from "../../people/person.ts";
import type { Point, Range } from "../../trend/trend.ts";
import { History } from "../history.ts";
import type { Known } from "../matching.ts";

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

const first = ({ workspace, id: family }: Family, { person }: Person) =>
	({ workspace, family, person, range: "first" }) as const;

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

export type KnownPerson = Person & Known;

/** Everyone with what they weighed last, in 0.1 kg; `undefined` until all of it is known, as who is asked goes by it. */
export function useKnown(family: Family): readonly KnownPerson[] | undefined {
	const holds = useHeldEach(
		History,
		family.people.map((person) => first(family, person)),
		["weights"],
	);
	return useMemo(() => {
		// Each one that is there is read, also while others are on their way.
		const known = family.people.flatMap((person, i): KnownPerson[] => {
			const hold = holds[i];
			return hold?.kind === "ready" ? [{ ...person, last: hold.held.data.weights.rows.at(-1)?.weight }] : [];
		});
		return known.length === family.people.length ? known : undefined;
	}, [family.people, holds]);
}
