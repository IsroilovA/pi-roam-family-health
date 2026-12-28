// The scale's piece of the page's address: nothing for the family, or whose page it is.
import { checkValue } from "@earendil-works/pi-roam/v1";
import type { RouteShape } from "@earendil-works/pi-roam/v1/web";
import { PersonId } from "../../people/person.ts";

/** `null`: the family. */
export const ScaleRoute: RouteShape<PersonId | null> = {
	parse: (segments) => {
		const [person, ...rest] = segments;
		if (rest.length > 0) return undefined;
		if (person === undefined) return { value: null, inner: [] };
		// Cast: checked, as far as an id can be; whether there is one, the page sees.
		return checkValue(PersonId, person) === undefined ? { value: person as PersonId, inner: [] } : undefined;
	},
	format: (person) => (person === null ? [] : [person]),
};
