// Which page of the family is shown, by where the reader is and who they are here.
import type { Person } from "../../people/person.ts";
import type { Spot } from "./route.ts";

export type Page =
	| { readonly at: "notSetUp" | "whichIsYou" | "family" }
	/** The reader's own, or another's. */
	| { readonly at: "me" | "person"; readonly person: Person };

type Reader = {
	readonly people: readonly Person[];
	/** The one of `people` the reader is. */
	readonly me: Person | undefined;
	readonly isSetUp: boolean;
	/** They may say who they are. */
	readonly canAnswer: boolean;
	/** They have said that they are nobody here. */
	readonly isNotHere: boolean;
};

export function pageOf(spot: Spot, { people, me, isSetUp, canAnswer, isNotHere }: Reader): Page {
	if (!isSetUp && people.length === 0) return { at: "notSetUp" };
	if (spot.at === "family") return { at: "family" };
	if (spot.at === "person") {
		const person = people.find((one) => one.person === spot.person);
		// Gone, perhaps just now.
		if (person === undefined) return { at: "family" };
		return { at: person === me ? "me" : "person", person };
	}
	if (me !== undefined) return { at: "me", person: me };
	return { at: canAnswer && (spot.at === "me" || !isNotHere) ? "whichIsYou" : "family" };
}
