// The scale: what it is on every host. Its settings and what it measures now; nothing it measures is saved.
import {
	arr,
	bool,
	EpochMs,
	editor,
	type IdOf,
	int,
	lit,
	method,
	nul,
	num,
	obj,
	oneOf,
	type Static,
	str,
	union,
	viewer,
} from "@earendil-works/pi-roam/v1";
import { messages } from "../messages.ts";
import { miscalePlugin } from "../plugin.ts";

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

/** What a packet of the scale measured. */
export const Measurement = union([
	/** `pulse` and `z50` (impedance at 50 kHz, in ohms) are missing where the scale couldn't measure them, as in socks. */
	obj({
		kind: lit("weight"),
		...OF_WEIGH_IN,
		weightKg: num(),
		pulse: union([int(), nul()]),
		z50: union([num(), nul()]),
	}),
	/** Impedance at 250 kHz, in ohms. It comes after the weight, and says nothing else. */
	obj({ kind: lit("secondImpedance"), ...OF_WEIGH_IN, z250: num() }),
	obj({ kind: lit("steppedOff"), ...OF_WEIGH_IN }),
]);
export type Measurement = Static<typeof Measurement>;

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

/** One person's time on the scale. What it hasn't measured, or not yet, is `null`. */
export const WeighIn = obj({
	...OF_WEIGH_IN,
	/** When the board heard the last of it. */
	heardAt: EpochMs,
	weightKg: num(),
	pulse: union([int(), nul()]),
	z50: union([num(), nul()]),
	z250: union([num(), nul()]),
});
export type WeighIn = Static<typeof WeighIn>;

/** What the scale's packets say, read with its settings as they are now. */
export const Live = obj({
	/** `null`: not since the Pi started. */
	boardHeardAt: union([EpochMs, nul()]),
	/** The latest. */
	weighIn: union([WeighIn, nul()]),
	/** The latest first. */
	packets: arr(ReadPacket),
});
export type Live = Static<typeof Live>;

export const ScaleKind = miscalePlugin.thing("scale", {
	version: 1,
	make: { atLeast: editor, for: "people" },
	state: {
		hasKey: bool(),
		hasBoardSecret: bool(),
		/** `null`: the packets aren't read yet. */
		live: union([Live, nul()]),
	},
	methods: {
		/** Replaces the bind key, 32 hex digits. Nothing gives it back. */
		setKey: method(obj({ key: str({ max: 100 }) })),
		/** Answers a new secret for the board, this once. The one before stops working. */
		makeBoardSecret: method(obj({}), str()),
	},
	ticks: {
		read: {
			label: messages.message("tickRead"),
			for: "people",
			gives: ["hasKey", "hasBoardSecret", "live"],
			atLeast: viewer,
		},
		edit: {
			label: messages.message("tickEdit"),
			for: "people",
			gives: ["read", "setKey", "makeBoardSecret"],
			atLeast: editor,
		},
	},
});

export type ScaleId = IdOf<typeof ScaleKind>;
export const ScaleId = str<ScaleId>();

export const ScaleView = miscalePlugin.view("scale");
