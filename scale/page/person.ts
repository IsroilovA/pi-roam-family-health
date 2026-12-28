// Who is weighed, as entered on the page: what the body formulas need. It stays in this browser.
import { obj, oneOf, type Static, str } from "@earendil-works/pi-roam/v1";
import { plugin } from "@earendil-works/pi-roam/v1/web";
import type { BodyInput } from "../../body/xiaomi.ts";
import { miscalePlugin } from "../../plugin.ts";

/** As typed; `""`: nothing yet. */
const Entered = obj({ height: str(), age: str(), sex: oneOf("", "female", "male") });
export type Entered = Static<typeof Entered>;

/** By scale. */
export const PersonEntered = plugin(miscalePlugin.name).pageSlot<Entered>("person", {
	initial: { height: "", age: "", sex: "" },
	stored: { version: 1, schema: Entered },
});

/** `undefined` until all of it is there and possible. */
export function personOf({ height, age, sex }: Entered): Pick<BodyInput, "heightCm" | "age" | "sex"> | undefined {
	const heightCm = numberOf(height);
	const years = numberOf(age);
	if (sex === "" || !(heightCm >= 50 && heightCm <= 250) || !(years >= 1 && years <= 120)) return undefined;
	return { heightCm, age: Math.floor(years), sex };
}

const numberOf = (typed: string) => (typed.trim() === "" ? Number.NaN : Number(typed.replace(",", ".")));
