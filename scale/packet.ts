// What the board heard, and what it says once it is read.
import { arr, EpochMs, int, lit, nul, obj, oneOf, type Static, str, union } from "@earendil-works/pi-roam/v1";

/** A Bluetooth packet as the board heard it. */
export const Packet = obj({
	/** The sender's Bluetooth address, in upper case. */
	address: str(),
	/** The service data for `fe95`, in lower case hex. */
	data: str(),
	/** In dBm. */
	rssi: int(),
	heardAt: EpochMs,
});
export type Packet = Static<typeof Packet>;

/** What every measurement says of its weigh-in: the scale's own time for it, and the scale's own number for the person. */
const OF_WEIGH_IN = { scaleTime: EpochMs, slot: int() };

const Measured = union([int(), nul()]);

/** What a packet of the scale measured, in its own units: weights in 0.1 kg, impedances in 0.1 Ω. */
export const Measurement = union([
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

/** Why a packet couldn't be read. */
export const Unreadable = oneOf(
	"malformed",
	"otherDevice",
	"noKey",
	/** The key doesn't open it: it is another scale's, or the key is wrong. */
	"notOpened",
	"unknownContent",
);
export type Unreadable = Static<typeof Unreadable>;

export const Reading = union([
	Measurement,
	/** The scale only says that it is there. */
	obj({ kind: lit("idle") }),
	obj({ kind: lit("unreadable"), why: Unreadable }),
]);
export type Reading = Static<typeof Reading>;

export const ReadPacket = obj({ packet: Packet, reading: Reading });
export type ReadPacket = Static<typeof ReadPacket>;

/** The last packets of a scale's board, read with the key as it is now. */
export const Heard = obj({
	/** `null`: not since the Pi started. */
	boardHeardAt: union([EpochMs, nul()]),
	/** The latest first. */
	packets: arr(ReadPacket),
});
export type Heard = Static<typeof Heard>;

export const measurementsOf = (packets: readonly ReadPacket[]): HeardMeasurement[] =>
	packets.flatMap(({ packet: { heardAt }, reading }) =>
		reading.kind === "idle" || reading.kind === "unreadable" ? [] : [{ measurement: reading, heardAt }],
	);

/** What is wrong with the key. */
export const KeyProblem = oneOf("noKey", "notOpened");
export type KeyProblem = Static<typeof KeyProblem>;

/** None once the key opened a packet: the others are a neighbor's. */
export function keyProblemOf(packets: readonly ReadPacket[]): KeyProblem | null {
	if (measurementsOf(packets).length > 0) return null;
	for (const { reading } of packets)
		if (reading.kind === "unreadable" && (reading.why === "noKey" || reading.why === "notOpened")) return reading.why;
	return null;
}
