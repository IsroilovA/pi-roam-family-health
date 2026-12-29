// A weigh-in as it is saved and read: what the scale measured, in whole numbers of its own units. What follows from it
// (body values, trends, sentences, who is asked) is worked out by whoever shows it.
import { type Brand, EpochMs, int, nul, obj, type Static, union } from "@earendil-works/pi-roam/v1";
import { PersonId } from "../people/person.ts";
import type { Point } from "../trend/trend.ts";

/**
 * A weigh-in is known by the scale's own time for it. All its packets have the same one, and packets that come again too,
 * so nothing is saved twice. It is no time to show: the scale's clock may be off.
 */
export type WeighInId = Brand<number, "aisroilov.health.weigh-in">;
export const WeighInId = int<WeighInId>();

/** Whose it is; `null`: nobody has said yet. */
export const Whose = union([PersonId, nul()]);

/** A weigh-in, and whose it was for whoever says something of it: refused where someone else was quicker. */
export const SEEN = { weighIn: WeighInId, was: Whose };
export const SeenWeighIn = obj(SEEN);
export type SeenWeighIn = Static<typeof SeenWeighIn>;

const Measured = union([int(), nul()]);

/** What it couldn't measure, or hasn't yet, is `null`. */
export const WeighIn = obj({
	weighIn: WeighInId,
	person: Whose,
	/** When the board heard it, by the Pi's clock. A board says how long ago it heard what it sends late. */
	at: EpochMs,
	/** In 0.1 kg. */
	weight: int(),
	/** In beats a minute. */
	pulse: Measured,
	/** Impedance at 50 kHz and at 250 kHz, in 0.1 Ω. */
	z50: Measured,
	z250: Measured,
});
export type WeighIn = Static<typeof WeighIn>;

/** In kg: a move of less is none, and what a chart's height shows at least. */
export const WEIGHT_STEADY = 0.3;
export const WEIGHT_LEAST = 3;

export const weightPoint = ({ at, weight }: WeighIn): Point => ({ at, value: weight / 10 });
