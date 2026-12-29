// `give`: a person's answer to whose a weigh-in is, passed on.
import { described, obj } from "@earendil-works/pi-roam/v1";
import { answered, defineTool } from "@earendil-works/pi-roam/v1/worker/harness";
import { PersonId } from "../people/person.ts";
import { WeighInId, Whose } from "../weigh-ins/weigh-in.ts";
import { type AtFamily, nameOf } from "./at-family.ts";

export const giveTool = (atFamily: AtFamily) =>
	defineTool({
		name: nameOf("give"),
		description:
			"Says whose a weigh-in is, or moves it to someone else, only once a person has told you so: never by your own " +
			"guess, however likely. If they could mean more than one weigh-in, ask which.",
		parameters: obj({
			weighIn: described(WeighInId, "From `family` or `history`"),
			was: described(Whose, "Whose it was when you read it: a `person`, or null for an unanswered one"),
			person: described(PersonId, "Whose it is, from `family`"),
		}),
		structuredOutputSchema: obj({}),
		execute: async (given, _api, context) => {
			await atFamily("give", (family, ctx) => family.giveWeighIn(given, ctx), context);
			return answered({});
		},
	});
