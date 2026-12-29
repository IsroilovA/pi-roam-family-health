// Reads one packet, or says why it can't.
import type { Packet, Reading, Unreadable } from "../packet.ts";
import { decrypt, parseFrame } from "./frame.ts";
import { measurementOf } from "./measurement.ts";

/** `key`: the scale's, where it is entered. What it opens is from that scale. */
export function readPacket({ address, data }: Packet, key: Uint8Array | undefined): Reading {
	const frame = parseFrame(Buffer.from(data, "hex"));
	if (frame === undefined) return unreadable("malformed");
	if (frame === "unsupported") return unreadable("unknownContent");
	if (key === undefined) return unreadable("noKey");
	const content = decrypt(frame, key, address);
	if (content === undefined) return unreadable("notOpened");
	return measurementOf(content) ?? unreadable("unknownContent");
}

const unreadable = (why: Unreadable): Reading => ({ kind: "unreadable", why });
