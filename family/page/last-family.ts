// Which family the reader opened last on this device, for Pi's home to open.
import { str } from "@earendil-works/pi-roam/v1";
import { plugin, usePageSlot } from "@earendil-works/pi-roam/v1/web";
import { useEffect } from "react";
import { healthPlugin } from "../../plugin.ts";
import type { FamilyId } from "../family.ts";

/** `""`: none yet. */
export const LastFamily = plugin(healthPlugin.name).pageSlot<string>("last-family", {
	initial: "",
	stored: { version: 1, schema: str() },
});

/** There is one of it, for all families. */
export const EVERY = "families";

export function useRememberFamily(family: FamilyId): void {
	const [last, setLast] = usePageSlot(LastFamily, EVERY);
	useEffect(() => {
		if (last !== family) setLast(family);
	}, [last, family, setLast]);
}
