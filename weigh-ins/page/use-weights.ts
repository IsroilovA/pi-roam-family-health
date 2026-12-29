// People's weights as the page needs them: each one's trend, and what everyone weighed last.
import { useHeld, useHeldEach } from "@earendil-works/pi-roam/v1/web";
import { useMemo } from "react";
import type { Family } from "../../people/page/family.ts";
import type { Person } from "../../people/person.ts";
import type { Point, Range } from "../../trend/trend.ts";
import { useKept } from "../../ui/use-kept.ts";
import { History } from "../history.ts";
import type { Known } from "../matching.ts";
import { weightPoint } from "../weigh-in.ts";

type WeightTrend =
	| { readonly kind: "loading" }
	| { readonly kind: "failed"; readonly error: string }
	| { readonly kind: "ready"; readonly range: Range; readonly points: readonly Point[] };

const LOADING: WeightTrend = { kind: "loading" };

const first = ({ workspace, id: family }: Family, { person }: Person) =>
	({ workspace, family, person, range: "first" }) as const;

/** `person`'s weights over the range to start with. */
export function useWeightTrend(family: Family, person: Person): WeightTrend {
	const hold = useHeld(History, first(family, person), ["range", "weighIns"]);
	return useMemo(() => {
		if (hold.kind === "failed") return hold;
		// Who may no longer read it is about to lose the whole page.
		if (hold.kind !== "ready") return LOADING;
		const { range, weighIns } = hold.held.data;
		return { kind: "ready", range, points: weighIns.rows.map(weightPoint) };
	}, [hold]);
}

export type KnownPerson = Person & Known;

/**
 * Everyone with what they weighed last, in 0.1 kg; `undefined` until all of it is known, as who is asked goes by it. Someone
 * new is among them once theirs is known too.
 */
export function useKnown(family: Family): readonly KnownPerson[] | undefined {
	const holds = useHeldEach(
		History,
		family.people.map((person) => first(family, person)),
		["weighIns"],
	);
	const known = useMemo(() => {
		// Each one that is there is read, also while others are on their way.
		const known = family.people.flatMap((person, i): KnownPerson[] => {
			const hold = holds[i];
			return hold?.kind === "ready" ? [{ ...person, last: hold.held.data.weighIns.rows.at(-1)?.weight }] : [];
		});
		return known.length === family.people.length ? known : undefined;
	}, [family.people, holds]);
	return useKept(known);
}
