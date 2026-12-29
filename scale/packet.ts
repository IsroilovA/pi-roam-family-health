// What the board heard, and what it says once it is read.
import { EpochMs, int, lit, nul, obj, oneOf, type Static, str, union } from "@earendil-works/pi-roam/v1";

const PACKET = {
	/** The sender's Bluetooth address, in upper case. */
	address: str(),
	/** The service data for `fe95`, in lower case hex. */
	data: str(),
	/** In dBm. */
	rssi: int(),
	heardAt: EpochMs,
};
/** A Bluetooth packet as the board heard it. */
const Packet = obj(PACKET);
export type Packet = Static<typeof Packet>;

/** What every measurement says of its weigh-in: the scale's own time for it, and the scale's own number for the person. */
const OF_WEIGH_IN = { scaleTime: EpochMs, slot: int() };

const Measured = union([int(), nul()]);

/** What a packet of the scale measured, in its own units: weights in 0.1 kg, impedances in 0.1 Ω. */
const Measurement = union([
	/** `pulse` and `z50` (impedance at 50 kHz) are missing where the scale couldn't measure them, as in socks. */
	obj({ kind: lit("weight"), ...OF_WEIGH_IN, weight: int(), pulse: Measured, z50: Measured }),
	/** Impedance at 250 kHz. It comes after the weight, and says nothing else. */
	obj({ kind: lit("secondImpedance"), ...OF_WEIGH_IN, z250: int() }),
	obj({ kind: lit("steppedOff"), ...OF_WEIGH_IN }),
]);
export type Measurement = Static<typeof Measurement>;

/** A measurement, and when the board heard it. */
export const HeardMeasurement = obj({ measurement: Measurement, heardAt: EpochMs });
export type HeardMeasurement = Static<typeof HeardMeasurement>;

/** What is wrong with the key. */
export const KeyProblem = oneOf(
	"noKey",
	/** It doesn't open the packet: it is another scale's, or the key is wrong. */
	"notOpened",
);
export type KeyProblem = Static<typeof KeyProblem>;

/** Why a packet couldn't be read. */
const Unreadable = union([KeyProblem, oneOf("malformed", "unknownContent")]);
export type Unreadable = Static<typeof Unreadable>;

const Reading = union([Measurement, obj({ kind: lit("unreadable"), why: Unreadable })]);
export type Reading = Static<typeof Reading>;

/** A packet, and what it says with the key as it is now. */
export const ReadPacket = obj({ ...PACKET, reading: Reading });
export type ReadPacket = Static<typeof ReadPacket>;

export const measurementsOf = (packets: readonly ReadPacket[]): HeardMeasurement[] =>
	packets.flatMap(({ heardAt, reading }) =>
		reading.kind === "unreadable" ? [] : [{ measurement: reading, heardAt }],
	);

/** By the latest that `packets`, the latest first, say of each sender: with one it opens the key is right, and the others are a neighbor's. */
export function keyProblemOf(packets: readonly ReadPacket[]): KeyProblem | null {
	const latest = new Map<string, KeyProblem | null>();
	for (const { address, reading } of packets) {
		if (latest.has(address)) continue;
		if (reading.kind !== "unreadable") latest.set(address, null);
		else if (reading.why === "noKey" || reading.why === "notOpened") latest.set(address, reading.why);
	}
	const problems = [...latest.values()];
	return problems.includes(null) ? null : (problems[0] ?? null);
}
