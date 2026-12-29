// The family's tools for a session's agents. They come from the switches in effect at the session's place, as Pi's own
// do, but only while a family is there too: elsewhere there is no trace of them.
import {
	contribute,
	type FacetHost,
	type FacetSelf,
	type PiRoamPrincipal,
	withTicks,
} from "@earendil-works/pi-roam/v1";
import {
	againAll,
	againWhen,
	HeldThings,
	type Holding,
	managedPart,
	switchesTools,
	thingHarness,
} from "@earendil-works/pi-roam/v1/worker/harness";
import { type FamilyId, FamilyKind } from "../family/family.ts";
import { healthPlugin } from "../plugin.ts";
import { atFamilyOf } from "./at-family.ts";
import { familyTool } from "./family-tool.ts";
import { giveTool } from "./give-tool.ts";
import { historyTool } from "./history-tool.ts";
import { HEALTH_TOOLS, HealthToolsKind } from "./tools-kind.ts";

const TOOLS = { family: familyTool, history: historyTool, give: giveTool };

export function familyTools(host: FacetHost<PiRoamPrincipal>, self: FacetSelf): void {
	// Only a kind with a part is held.
	thingHarness(self, FamilyKind, () => ({}));
	contribute(host, healthPlugin.id("agents"), (self) => {
		const held = self.registry(HeldThings);
		thingHarness(self, HealthToolsKind, (things, { here }) => {
			const again = againWhen([held], familiesOf);
			if (familiesOf(held.value) === undefined) return { again, kindTools: "withheld" as const };
			const nearest = things.at(-1);
			const use = nearest && withTicks(nearest.ref, "use");
			if (use === undefined) return { again };
			const off = use.disabled.value;
			const atFamily = atFamilyOf(here, () => familiesOf(held.value)?.at(-1)?.thing as FamilyId | undefined);
			return {
				again: againAll(
					again,
					againWhen([use.disabled], (now) => now.join()),
				),
				tools: HEALTH_TOOLS.filter((tool) => !off.includes(tool)).map((tool) => TOOLS[tool](atFamily)),
				...managedPart(off),
			};
		});
	});
	switchesTools(self, HealthToolsKind, {
		description:
			"Family Health: what everyone in this family weighs, their body values and trends, and whose a weigh-in is.",
		instructions:
			"Body values are Xiaomi's estimates: give no medical advice. Speak of weight kindly and without judging: " +
			"nobody has said what they want to weigh. `visceralFatLevel` goes from 1 to 59; `idealWeightKg` is Xiaomi's, " +
			"from height alone.",
		names: HEALTH_TOOLS,
		seed: "Family Health",
	});
}

/** The families the agents have here, the nearest last; the same list until it changes. */
const familiesOf = (held: Holding | undefined | null) => held?.things.get(FamilyKind.name);
