// `estimate`: a guest's body values.
import { described, obj } from "@earendil-works/pi-roam/v1";
import { answered, defineTool } from "@earendil-works/pi-roam/v1/worker/harness";
import { WeighInId } from "../weigh-ins/weigh-in.ts";
import { type AtFamily, nameOf } from "./at-family.ts";
import { ASKED_ESTIMATE, Estimate } from "./estimate.ts";

export const estimateTool = (atFamily: AtFamily) =>
	defineTool({
		name: nameOf("estimate"),
		description: "Body values of a weigh-in for someone not in the family. Saves nothing.",
		parameters: obj({ ...ASKED_ESTIMATE, weighIn: described(WeighInId, "From `family` or `history`") }),
		structuredOutputSchema: Estimate,
		replay: "safe",
		execute: async (asked, _api, context) =>
			answered(await atFamily("estimate", (family, ctx) => family.estimate(asked, ctx), context)),
	});
