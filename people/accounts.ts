// The Pi accounts a person of the family could be: whoever may open it. For whoever manages its people.
import { arr, nul, obj, Server, union, WorkspaceId } from "@earendil-works/pi-roam/v1";
import { FamilyId } from "../family/family.ts";
import { healthPlugin } from "../plugin.ts";
import { Account } from "./person.ts";

export const Accounts = healthPlugin.remote(
	"accounts",
	{
		version: 1,
		params: { workspace: WorkspaceId, family: FamilyId },
		hostAddress: () => Server(),
		admission: obj({}),
		/** By name, those who are someone here too. `null`: not known yet. */
		state: { accounts: union([arr(Account), nul()]) },
	},
	// Asked anew each time someone chooses: a role given meanwhile counts.
	{ linger: false },
);
