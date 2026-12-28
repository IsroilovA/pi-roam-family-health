// What the S400 measured, from a frame's decrypted content.
import { epochOf } from "@earendil-works/pi-roam/v1";
import type { Measurement } from "../scale.ts";

/** Xiaomi's numbers for the S400 (MJTZC01YM), as it is sold in different countries. */
export const S400_PRODUCTS: ReadonlySet<number> = new Set([0x30d9, 0x3bd5, 0x48cf, 0x4fc2]);

/** The object the S400 puts its measurements in, and its length. */
const S400_OBJECT = 0x6e16;
const S400_OBJECT_BYTES = 9;

/** Every pulse is sent less this much. */
const PULSE_FROM = 50;
const NO_PULSE = [0, 127];

/** `undefined`: `content` has no measurement, or one that means nothing known. */
export function measurementOf(content: Buffer): Measurement | undefined {
	const object = objectIn(content, S400_OBJECT);
	if (object?.length !== S400_OBJECT_BYTES) return undefined;
	const measured = object.readUInt32LE(1);
	const weight = measured & 0x7ff;
	const pulse = (measured >>> 11) & 0x7f;
	const impedance = measured >>> 18;
	const weighIn = { slot: object.readUInt8(0), scaleTime: epochOf(object.readUInt32LE(5) * 1000) };

	if (weight > 0)
		return {
			kind: "weight",
			...weighIn,
			weightKg: weight / 10,
			pulse: NO_PULSE.includes(pulse) ? null : pulse + PULSE_FROM,
			z50: impedance === 0 ? null : impedance / 10,
		};
	// Never seen: a pulse without a weight. Its impedance could be either one.
	if (pulse > 0) return undefined;
	if (impedance > 0) return { kind: "secondImpedance", ...weighIn, z250: impedance / 10 };
	return { kind: "steppedOff", ...weighIn };
}

/** The first object of type `type`. Each has its type in two bytes, its length in one, and its value. */
function objectIn(content: Buffer, type: number): Buffer | undefined {
	let at = 0;
	while (at + 3 <= content.length) {
		const end = at + 3 + content.readUInt8(at + 2);
		if (end > content.length) return undefined;
		if (content.readUInt16LE(at) === type) return content.subarray(at + 3, end);
		at = end;
	}
	return undefined;
}
