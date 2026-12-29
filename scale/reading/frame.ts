// A MiBeacon frame, the envelope of Xiaomi's Bluetooth sensors: what is measured, encrypted. Worked out from
// xiaomi-ble; see THIRD_PARTY_NOTICES.md.
import { createDecipheriv } from "node:crypto";

type Sealed = {
	readonly encrypted: Buffer;
	/** The part of the nonce after the address. */
	readonly nonceEnd: Buffer;
	readonly tag: Buffer;
};

/** Bits of the frame's first two bytes; its version is in the highest four. */
const ENCRYPTED = 1 << 3;
const HAS_ADDRESS = 1 << 4;
const HAS_CAPABILITY = 1 << 5;
const HAS_CONTENT = 1 << 6;
const MESH = 1 << 7;

/** In the capability byte: one more byte follows it. */
const HAS_IO = 1 << 5;

const COUNTER_BYTES = 3;
const TAG_BYTES = 4;

/** `undefined`: it is no such frame, it is cut short, or it has no content, which the board doesn't send. */
export function parseFrame(data: Buffer): Sealed | "unsupported" | undefined {
	if (data.length < 5) return undefined;
	const flags = data.readUInt16LE(0);
	const version = flags >> 12;
	let at = 5;
	if (flags & HAS_ADDRESS) at += 6;
	if (flags & HAS_CAPABILITY) at += (data[at] ?? 0) & HAS_IO ? 2 : 1;
	if (!(flags & HAS_CONTENT)) return undefined;
	// Before version 4 it was encrypted in another way. Unencrypted, anyone could have sent it.
	if (version < 4 || flags & MESH || !(flags & ENCRYPTED)) return "unsupported";
	const tagAt = data.length - TAG_BYTES;
	const counterAt = tagAt - COUNTER_BYTES;
	if (counterAt <= at) return undefined;
	return {
		encrypted: data.subarray(at, counterAt),
		nonceEnd: Buffer.concat([data.subarray(2, 5), data.subarray(counterAt, tagAt)]),
		tag: data.subarray(tagAt),
	};
}

/** `address` is the sender's. `undefined`: `key` isn't the sender's. */
export function decrypt({ encrypted, nonceEnd, tag }: Sealed, key: Uint8Array, address: string): Buffer | undefined {
	const nonce = Buffer.concat([Buffer.from(address.replaceAll(":", ""), "hex").reverse(), nonceEnd]);
	const cipher = createDecipheriv("aes-128-ccm", key, nonce, { authTagLength: TAG_BYTES });
	cipher.setAuthTag(tag);
	cipher.setAAD(Buffer.of(0x11), { plaintextLength: encrypted.length });
	try {
		const content = cipher.update(encrypted);
		cipher.final();
		return content;
	} catch {
		// The tag doesn't fit, all this can fail for.
		return undefined;
	}
}
