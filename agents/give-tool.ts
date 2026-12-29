// `give`: a person's answer to whose a weigh-in is, passed on.
import { described, obj } from "@earendil-works/pi-roam/v1";
import { answered, defineTool } from "@earendil-works/pi-roam/v1/worker/harness";
import { PersonId } from "../people/person.ts";
import { WeighInId, Whose } from "../weigh-ins/weigh-in.ts";
import { type AtFamily, nameOf } from "./at-family.ts";

export const giveTool = (atFamily: AtFamily) =>
	defineTool({
		name: nameOf("give"),
		description: "Sets whose a weigh-in is. Only when a person says so; if it's unclear which one, ask.",
		parameters: obj({
			weighIn: described(WeighInId, "From `family` or `history`"),
			was: described(Whose, "Whose it is now, or null"),
			person: described(PersonId, "From `family`"),
		}),
		structuredOutputSchema: obj({}),
		execute: async (given, _api, context) => {
			await atFamily("give", (family, ctx) => family.giveWeighIn(given, ctx), context);
			return answered({});
		},
	});
