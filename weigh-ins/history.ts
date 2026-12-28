// A person's weigh-ins over a range, live: what a chart needs and no more, so years of a family's weigh-ins don't make
// the page slow to open. Whoever may see the family may hold it.
import { listOf, obj, oneOf, Server, WorkspaceId } from "@earendil-works/pi-roam/v1";
import { FamilyId } from "../family/family.ts";
import { PersonId } from "../people/person.ts";
import { healthPlugin } from "../plugin.ts";
import { Range } from "../trend/trend.ts";
import { WeighIn, Weight } from "./weigh-in.ts";

/** A range, or the one to start with. */
export const AskedRange = oneOf("first", "month", "quarter", "year", "all");

export const History = healthPlugin.remote("history", {
	version: 1,
	params: { workspace: WorkspaceId, family: FamilyId, person: PersonId, range: AskedRange },
	hostAddress: () => Server(),
	admission: obj({}),
	state: {
		range: Range,
		/**
		 * The oldest first, from somewhat before the range, as the trend at its start needs, and the one before those,
		 * which tells whether there was a gap. Followed only by who shows them: the weights alone are a quarter of it.
		 */
		weights: listOf(Weight),
		weighIns: listOf(WeighIn),
	},
});
