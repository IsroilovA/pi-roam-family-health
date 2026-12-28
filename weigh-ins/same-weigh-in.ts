// Which weigh-in a packet belongs to. This is the only place that decides it.
import type { EpochMs } from "@earendil-works/pi-roam/v1";

/**
 * A weigh-in's packets are heard within seconds of each other, whenever the board gets to send them. This leaves room for
 * a slow connection, as the board can't count the time a request is on its way.
 */
const TOGETHER_MS = 60_000;

/** A weigh-in the packet may belong to: it has the packet's time of the scale. */
export type Candidate = {
	readonly at: EpochMs;
	/** 0: not heard yet, or deleted, which leaves only its times. */
	readonly weight: number;
	readonly z250: number;
};

/**
 * The weigh-in `measured` belongs to, of those with its time of the scale; `undefined`: a new one.
 *
 * That time stays the same from the weight to the second impedance, in others' recordings and on the one real scale
 * tried. Whether two weigh-ins always have different ones isn't confirmed, and a clock may stand still, or repeat itself
 * after new batteries. So the time alone isn't enough: they are heard together too, and neither says something else than
 * the other. A weigh-in has one weight and one second impedance: another one is another weigh-in's.
 *
 * What is left: with a clock that stands still, two within a minute with the same weight are taken for one, and so is one
 * within a minute of a deleted one.
 */
export function sameWeighIn<C extends Candidate>(
	candidates: readonly C[],
	measured: { readonly at: EpochMs } & ({ readonly weight: number } | { readonly z250: number }),
): C | undefined {
	const away = ({ at }: Candidate) => Math.abs(at - measured.at);
	const agrees = ({ weight, z250 }: Candidate) =>
		"weight" in measured ? weight === 0 || weight === measured.weight : z250 === 0 || z250 === measured.z250;
	return candidates
		.filter((one) => away(one) <= TOGETHER_MS && agrees(one))
		.sort((a, b) => away(a) - away(b))
		.at(0);
}
