// Who may what of a family, for the objects beside it. The rule itself is declared once, by the ticks of `FamilyKind`.
import {
	type Admission,
	type AdmitSelf,
	allow,
	type Ctx,
	callerKeyOf,
	constant,
	deny,
	type PiRoamPrincipal,
	type Reference,
	type Watchable,
	type WorkspaceId,
} from "@earendil-works/pi-roam/v1";
import { callerKey, Gives, type Things } from "@earendil-works/pi-roam/v1/server";
import type { AccountId } from "../people/person.ts";
import { type FamilyId, FamilyKind } from "./family.ts";

type Place = { readonly workspace: WorkspaceId; readonly family: FamilyId };

const YES: Admission<Record<string, never>> = allow({});
const NO: Admission<never> = deny("health: no access to this family");

/** Admits the people to whom the family gives `tick` where they see it. */
export const admitWith =
	(tick: "read" | "correct") =>
	(
		{ workspace, family }: Place,
		principal: PiRoamPrincipal,
		self: AdmitSelf,
	): Watchable<Admission<Record<string, never>>> => {
		if (principal.kind !== "person") return constant(NO);
		const { answers } = self.get(Gives, { workspace, callerKey: callerKey(principal) });
		return self.derive([answers], ([given]) => {
			const answer = Object.hasOwn(given, family) ? given[family] : undefined;
			return answer?.kind === FamilyKind.name && answer.ticks.includes(tick) ? YES : NO;
		});
	};

/** Whether `account` may open the family there. */
export async function mayOpen(
	things: Reference<typeof Things>,
	{ workspace, family }: Place,
	account: AccountId,
	ctx: Ctx<PiRoamPrincipal>,
): Promise<boolean> {
	const answer = await things.answerOf(
		{ workspace, thing: family, callerKey: callerKeyOf({ kind: "person", person: account }) },
		ctx,
	);
	return answer?.ticks.includes("read") === true;
}
