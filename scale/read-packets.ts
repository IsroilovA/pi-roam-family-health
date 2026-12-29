// Reads packets with their scale's key, out of Pi's vault only for as long as that takes.
import type { Context, Reference } from "@earendil-works/pi-roam/v1";
import { type Secrets, valueUnavailable, withSecret } from "@earendil-works/pi-roam/v1/server/secrets";
import type { FamilyId } from "../family/family.ts";
import type { Packet, ReadPacket } from "./packet.ts";
import { readPacket } from "./reading/read-packet.ts";

/** `keyToken`: where the key is in the vault, or `""`. */
export async function readPackets(
	secrets: Reference<typeof Secrets>,
	{ family, keyToken, packets }: { family: FamilyId; keyToken: string; packets: readonly Packet[] },
	ctx: Context,
): Promise<ReadPacket[]> {
	const read = (key?: Uint8Array) => packets.map((packet) => ({ ...packet, reading: readPacket(packet, key) }));
	if (keyToken === "") return read();
	return withSecret(secrets, { thing: family, token: keyToken }, read, ctx).catch((error) => {
		// A Pi restored without its vault's key has lost it for good: as if none were entered.
		if (valueUnavailable(error)) return read();
		throw error;
	});
}
