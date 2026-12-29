// `family`: everyone at a glance.
import { obj } from "@earendil-works/pi-roam/v1";
import { answered, defineTool } from "@earendil-works/pi-roam/v1/worker/harness";
import { type AtFamily, nameOf } from "./at-family.ts";
import { Overview } from "./overview.ts";

export const familyTool = (atFamily: AtFamily) =>
	defineTool({
		name: nameOf("family"),
		description:
			"Everyone in the family with their latest weigh-in, body values and trend, and the weigh-ins still unanswered. " +
			"Who asks you is the one whose `account` is the `person` in their <sender>; if nobody is, ask who they are.",
		parameters: obj({}),
		structuredOutputSchema: Overview,
		replay: "safe",
		execute: async (_args, _api, context) =>
			answered(await atFamily("family", (family, ctx) => family.overview({}, ctx), context)),
	});
