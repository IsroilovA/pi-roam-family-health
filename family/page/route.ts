// The family's piece of the page's address: where it starts, one of its tabs, or whose page it is.
import { checkValue } from "@earendil-works/pi-roam/v1";
import type { RouteShape } from "@earendil-works/pi-roam/v1/web";
import { PersonId } from "../../people/person.ts";

/** `start`: the reader's own page if they are someone here, else what they have to be asked or the family. */
export type Spot = { readonly at: "start" | "me" | "family" } | { readonly at: "person"; readonly person: PersonId };

export const START: Spot = { at: "start" };
export const FAMILY: Spot = { at: "family" };

export const FamilyRoute: RouteShape<Spot> = {
	parse: (segments) => {
		const [spot, ...rest] = segments;
		if (rest.length > 0) return undefined;
		if (spot === undefined) return { value: START, inner: [] };
		if (spot === "me" || spot === "family") return { value: { at: spot }, inner: [] };
		if (checkValue(PersonId, spot) !== undefined) return undefined;
		// Cast: checked, as far as an id can be; whether there is one, the page sees.
		return { value: { at: "person", person: spot as PersonId }, inner: [] };
	},
	format: (spot) => (spot.at === "start" ? [] : [spot.at === "person" ? spot.person : spot.at]),
};
