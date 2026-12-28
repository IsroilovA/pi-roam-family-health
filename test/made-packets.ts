// Packets as an S400 would send them, for what the real ones don't show and for trying the page without a scale.
import { createCipheriv } from "node:crypto";
import type { TestScale } from "./real-packets.ts";

export type Measured = {
	/** In seconds. */
	readonly time: number;
	readonly weightKg?: number;
	readonly pulse?: number;
	readonly ohm?: number;
};

/** What a scale would send for `measured`, as its packet number `count`. */
export function packetData({ address, key }: TestScale, count: number, measured: Measured): string {
	const { time, weightKg = 0, pulse = 50, ohm = 0 } = measured;
	const content = Buffer.from("166e09010000000000000000", "hex");
	const bits = Math.round(weightKg * 10) + (pulse - 50) * 2 ** 11 + Math.round(ohm * 10) * 2 ** 18;
	content.writeUInt32LE(bits, 4);
	content.writeUInt32LE(time, 8);
	return sealed({ address, key }, count, content);
}

export function sealed({ address, key }: TestScale, count: number, content: Buffer): string {
	const head = Buffer.from("4859d53b", "hex");
	const counter = Buffer.of(count % 256, Math.floor(count / 256) % 256, 0, 0);
	const nonce = Buffer.concat([Buffer.from(address.replaceAll(":", ""), "hex").reverse(), head.subarray(2), counter]);
	const cipher = createCipheriv("aes-128-ccm", Buffer.from(key, "hex"), nonce, { authTagLength: 4 });
	cipher.setAAD(Buffer.of(0x11), { plaintextLength: content.length });
	const encrypted = Buffer.concat([cipher.update(content), cipher.final()]);
	return Buffer.concat([head, counter.subarray(0, 1), encrypted, counter.subarray(1), cipher.getAuthTag()]).toString(
		"hex",
	);
}
