// Puts the packets of one weigh-in together.
import type { EpochMs } from "@earendil-works/pi-roam/v1";
import type { Measurement, ReadPacket, WeighIn } from "../scale.ts";

type Heard = Measurement & { readonly heardAt: EpochMs };

/**
 * The weigh-in heard last, from `packets` in any order.
 *
 * Packets with the same time of the scale are one weigh-in: in all known ones, that time stays the same from the weight
 * to the second impedance. Not yet confirmed with a real scale. The scale's clock may be wrong, so the latest is the
 * one heard last.
 */
export function latestWeighIn(packets: readonly ReadPacket[]): WeighIn | null {
	const heard = packets
		.flatMap(({ packet, reading }) => (isMeasurement(reading) ? [{ ...reading, heardAt: packet.heardAt }] : []))
		.sort((a, b) => a.heardAt - b.heardAt);
	const weighIns = [...Map.groupBy(heard, ({ scaleTime }) => scaleTime).values()].flatMap(
		(all) => weighInOf(all) ?? [],
	);
	return weighIns.reduce<WeighIn | null>((last, one) => (last && last.heardAt > one.heardAt ? last : one), null);
}

/** `undefined` while its weight wasn't heard. `all` is in the order heard: what is measured again counts. */
function weighInOf(all: readonly Heard[]): WeighIn | undefined {
	const weights = all.filter((one) => one.kind === "weight");
	const weight = weights.at(-1);
	if (weight === undefined) return undefined;
	const seconds = all.filter((one) => one.kind === "secondImpedance");
	const { slot, scaleTime, weightKg } = weight;
	const { heardAt } = [weight, ...seconds].reduce((last, one) => (one.heardAt > last.heardAt ? one : last));
	return {
		slot,
		scaleTime,
		heardAt,
		weightKg,
		pulse: weights.findLast(({ pulse }) => pulse !== null)?.pulse ?? null,
		z50: weights.findLast(({ z50 }) => z50 !== null)?.z50 ?? null,
		z250: seconds.at(-1)?.z250 ?? null,
	};
}

const isMeasurement = (reading: ReadPacket["reading"]): reading is Measurement =>
	reading.kind !== "idle" && reading.kind !== "unreadable";
