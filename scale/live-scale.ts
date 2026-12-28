// Reads a scale's last packets with its settings, anew when either changes, once for everyone who looks.
import { type FacetHost, nul, type PiRoamPrincipal, union } from "@earendil-works/pi-roam/v1";
import { Secrets, valueUnavailable, withSecret } from "@earendil-works/pi-roam/v1/server/secrets";
import { miscalePlugin } from "../plugin.ts";
import { readPacket } from "./reading/packet.ts";
import { latestWeighIn } from "./reading/weigh-in.ts";
import { RecentPackets } from "./recent-packets.ts";
import { Live, ScaleId } from "./scale.ts";
import { ScaleSettings } from "./settings.ts";

export const LiveScale = miscalePlugin.local("live-scale", {
	version: 1,
	params: { scale: ScaleId },
	members: {
		/** `null` until they are read the first time. */
		live: union([Live, nul()]),
	},
});

export function serveLiveScale(host: FacetHost<PiRoamPrincipal>): void {
	host.serve(LiveScale, ({ scale }, self) => {
		const settings = self.get(ScaleSettings, {}).settings.at(scale);
		const recent = self.get(RecentPackets, {}).recent.at(scale);
		const secrets = self.get(Secrets, {});
		const live = self.writable<Live | null>(null);
		self.on(
			self.derive([settings, recent], ([{ keyToken }, heard]) => ({ keyToken, heard })),
			async ({ value: { keyToken, heard } }, ctx) => {
				const read = (key?: Uint8Array) =>
					heard.packets.map((packet) => ({ packet, reading: readPacket(packet, key) }));
				const packets =
					keyToken === ""
						? read()
						: await withSecret(secrets, { thing: scale, token: keyToken }, read, ctx).catch((error) => {
								// A Pi restored without its vault's key has lost it for good: as if none were entered.
								if (valueUnavailable(error)) return read();
								throw error;
							});
				live.set({ boardHeardAt: heard.boardHeardAt, weighIn: latestWeighIn(packets), packets });
			},
		);
		return { live: self.derive([live], ([now]) => now) };
	});
}
