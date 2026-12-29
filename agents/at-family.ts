// The family a tool's call is for. Both conditions are asked of the server at each call: the tool is switched on at this
// place, and the agents may use the family.
import {
	agentTool,
	type Context,
	type Ctx,
	forbidden,
	type PiRoamPrincipal,
	type WithTicks,
	withTicks,
} from "@earendil-works/pi-roam/v1";
import { chord } from "@earendil-works/pi-roam/v1/worker";
import { getThingWith, inEffectAt, type SessionObjects } from "@earendil-works/pi-roam/v1/worker/harness";
import { type FamilyId, FamilyKind } from "../family/family.ts";
import { type HealthTool, HealthToolsKind } from "./tools-kind.ts";

export const nameOf = (tool: HealthTool) => agentTool(HealthToolsKind.name, tool);

type UsedFamily = WithTicks<typeof FamilyKind.contract, ["use"]>;

export type AtFamily = <T>(
	tool: HealthTool,
	call: (family: UsedFamily, ctx: Ctx<PiRoamPrincipal>) => Promise<T>,
	context: Context,
) => Promise<T>;

/** `nearest`: the family here now. */
export const atFamilyOf =
	(here: SessionObjects["here"], nearest: () => FamilyId | undefined): AtFamily =>
	(tool, call, context) =>
		chord(async (ctx) => call(await familyFor(tool, here, nearest(), ctx), ctx), context);

/** `family` as the agents may use it with `tool` now; else refused. */
export async function familyFor(
	tool: HealthTool,
	here: SessionObjects["here"],
	family: FamilyId | undefined,
	ctx: Ctx<PiRoamPrincipal>,
): Promise<UsedFamily> {
	const switches = await inEffectAt(here, undefined, HealthToolsKind, ctx);
	const use = switches && withTicks(switches, "use");
	if (use === undefined || use.disabled.value.includes(tool))
		throw forbidden(`health: ${nameOf(tool)} is switched off here: a person can switch it on in the settings`);
	if (family === undefined) throw forbidden("health: there is no family here any more");
	return getThingWith(FamilyKind, family, "use", ctx);
}
