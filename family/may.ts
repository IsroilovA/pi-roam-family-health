// Who may what of a family, for what is beside it. The rule itself is declared once, by the ticks of `FamilyKind`.
import {
	type Admission,
	type AdmitSelf,
	allow,
	type Context,
	callerKeyOf,
	deny,
	type PiRoamPrincipal,
	type Reference,
	type Watchable,
	type WorkspaceId,
} from "@earendil-works/pi-roam/v1";
import { callerOfPrincipal, givesTo, type Things } from "@earendil-works/pi-roam/v1/server";
import type { AccountId } from "../people/person.ts";
import type { FamilyId } from "./family.ts";

type Place = { readonly workspace: WorkspaceId; readonly family: FamilyId };

const YES: Admission<Record<string, never>> = allow({});
const NO: Admission<never> = deny("health: no access to this family");

/** Admits whoever may read the family there. */
export const admitReader = (
	{ workspace, family }: Place,
	principal: PiRoamPrincipal,
	self: AdmitSelf,
): Watchable<Admission<Record<string, never>>> =>
	self.derive([givesTo(self, workspace, callerOfPrincipal(principal))], ([given]) =>
		Object.hasOwn(given, family) && given[family]!.ticks.includes("read") ? YES : NO,
	);

/** Whether `account` may open the family there. */
export async function mayOpen(
	things: Reference<typeof Things>,
	{ workspace, family }: Place,
	account: AccountId,
	ctx: Context,
): Promise<boolean> {
	const answer = await things.answerOf(
		{ workspace, thing: family, callerKey: callerKeyOf({ kind: "person", person: account }) },
		ctx,
	);
	return answer?.ticks.includes("read") === true;
}
