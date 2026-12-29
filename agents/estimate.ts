// The body values of a weigh-in for someone who isn't in the family, as the app shows them to a guest.
import { int, nul, num, obj, type Static, str, union } from "@earendil-works/pi-roam/v1";
import { bodyOf } from "../body/values.ts";
import { GUEST_AGES, HEIGHTS, Sex } from "../people/person.ts";
import { type WeighIn, WeighInId } from "../weigh-ins/weigh-in.ts";
import { BodyValues, bodyValues } from "./body-values.ts";
import { momentOf } from "./time.ts";

/** All of it is required, so that an agent asks instead of guessing. */
export const ASKED_ESTIMATE = { weighIn: WeighInId, sex: Sex, age: int(GUEST_AGES), heightCm: num(HEIGHTS) };
const AskedEstimate = obj(ASKED_ESTIMATE);
export type AskedEstimate = Static<typeof AskedEstimate>;

export const Estimate = obj({ at: str(), weightKg: num(), body: union([BodyValues, nul()]) });
export type Estimate = Static<typeof Estimate>;

export function estimateOf(weighIn: WeighIn, guest: Omit<AskedEstimate, "weighIn">, timeZone: string): Estimate {
	const body = bodyOf(guest, weighIn);
	return {
		at: momentOf(weighIn.at, timeZone),
		weightKg: weighIn.weight / 10,
		body: bodyValues(body === undefined ? [] : [body]),
	};
}
