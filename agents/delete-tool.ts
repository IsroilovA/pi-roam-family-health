// `delete`: the end of a weigh-in that is nobody's, such as a guest's.
import { described, obj } from "@earendil-works/pi-roam/v1";
import { answered, defineTool } from "@earendil-works/pi-roam/v1/worker/harness";
import { WeighInId } from "../weigh-ins/weigh-in.ts";
import { type AtFamily, nameOf } from "./at-family.ts";

export const deleteTool = (atFamily: AtFamily) =>
	defineTool({
		name: nameOf("delete"),
		description: "Deletes an unassigned weigh-in. Only when a person says so.",
		parameters: obj({ weighIn: described(WeighInId, "From `family`") }),
		structuredOutputSchema: obj({}),
		execute: async (one, _api, context) => {
			await atFamily("delete", (family, ctx) => family.deleteUnassigned(one, ctx), context);
			return answered({});
		},
	});
