// A person's weigh-ins over a range, live: what a chart needs and no more, so years of a family's weigh-ins don't make
// the scale slow to open. Whoever may read the scale may hold it.
import { listOf, obj, oneOf, Server, WorkspaceId } from "@earendil-works/pi-roam/v1";
import { PersonId } from "../people/person.ts";
import { miscalePlugin } from "../plugin.ts";
import { ScaleId } from "../scale/scale.ts";
import { Range } from "../trend/trend.ts";
import { WeighIn, Weight } from "./weigh-in.ts";

/** A range, or the one to start with. */
export const AskedRange = oneOf("first", "month", "quarter", "year", "all");

export const History = miscalePlugin.remote("history", {
	version: 1,
	params: { workspace: WorkspaceId, scale: ScaleId, person: PersonId, range: AskedRange },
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
