// Which of the family's tools a place's agents get, in Pi's own "Agent tools" settings: one switch a tool, all on in
// Pi, and a place may have others. They are given only where a family is too (`part.ts`).
import { switchesValue, toolSwitches } from "@earendil-works/pi-roam/v1/harness";
import { healthPlugin } from "../plugin.ts";

export const HEALTH_TOOLS = ["family", "history", "estimate", "give", "delete"] as const;
export type HealthTool = (typeof HEALTH_TOOLS)[number];

export const HealthToolsKind = healthPlugin.thing("tools", toolSwitches(HEALTH_TOOLS, "Family Health"));
export const HealthSwitches = healthPlugin.thingValue(HealthToolsKind, "switches", switchesValue(HEALTH_TOOLS));
