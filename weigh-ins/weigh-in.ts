// A weigh-in as it is saved and read: what the scale measured, in whole numbers of its own units. What follows from it
// (body values, trends, sentences) is worked out by whoever shows it.
import { type Brand, EpochMs, int, nul, obj, type Static, str, union } from "@earendil-works/pi-roam/v1";
import { PersonId } from "../people/person.ts";

export type WeighInId = Brand<string, "aisroilov.miscale.weigh-in">;
export const WeighInId = str<WeighInId>();

const Measured = union([int(), nul()]);

/** What it couldn't measure, or hasn't yet, is `null`. */
export const WeighIn = obj({
	weighIn: WeighInId,
	/**
	 * When it was, by when the board heard the weight. Not the scale's own time: its clock may be off, stand still or
	 * start over with new batteries, while the Pi's is right, and a board says how long ago it heard what it sends late.
	 */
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

/** Whose it is; `null`: nobody has said yet. */
export const Whose = union([PersonId, nul()]);

export const OwnedWeighIn = obj({ weighIn: WeighIn, person: Whose });
export type OwnedWeighIn = Static<typeof OwnedWeighIn>;

/** A weigh-in's weight alone, in 0.1 kg: enough for a trend. */
export const Weight = obj({ at: EpochMs, weight: int() });
export type Weight = Static<typeof Weight>;
