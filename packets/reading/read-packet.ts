// Reads one packet, or says why it can't.
import type { Packet, Reading, Unreadable } from "../packet.ts";
import { decrypt, parseFrame } from "./frame.ts";
import { measurementOf, S400_PRODUCTS } from "./measurement.ts";

/** `key`: the scale's, where it is entered. What it opens is from that scale. */
export function readPacket({ address, data }: Packet, key: Uint8Array | undefined): Reading {
	const frame = parseFrame(Buffer.from(data, "hex"));
	if (frame === undefined) return unreadable("malformed");
	if (!S400_PRODUCTS.has(frame.product)) return unreadable("otherDevice");
	if (frame.content === "none") return { kind: "idle" };
	if (frame.content === "unsupported") return unreadable("unknownContent");
	if (key === undefined) return unreadable("noKey");
	const content = decrypt(frame.content, key, address);
	if (content === undefined) return unreadable("notOpened");
	return measurementOf(content) ?? unreadable("unknownContent");
}

/** Whether a packet may hold a measurement of an S400, whosever it is. */
export function mayMeasure({ data }: Packet): boolean {
	const frame = parseFrame(Buffer.from(data, "hex"));
	return frame !== undefined && S400_PRODUCTS.has(frame.product) && frame.content !== "none";
}

const unreadable = (why: Unreadable): Reading => ({ kind: "unreadable", why });
