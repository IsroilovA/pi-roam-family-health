// Reads a scale's last packets with its key, anew when either changes, once for everyone who looks.
import { type FacetHost, nul, type PiRoamPrincipal, union } from "@earendil-works/pi-roam/v1";
import { Secrets } from "@earendil-works/pi-roam/v1/server/secrets";
import { miscalePlugin } from "../plugin.ts";
import { ScaleId } from "../scale/scale.ts";
import { ScaleSettings } from "../scale/settings.ts";
import { Heard } from "./packet.ts";
import { readPackets } from "./read-packets.ts";
import { RecentPackets } from "./recent-packets.ts";

export const HeardPackets = miscalePlugin.local("heard-packets", {
	version: 1,
	params: { scale: ScaleId },
	members: {
		/** `null` until they are read the first time. */
		heard: union([Heard, nul()]),
	},
});

export function serveHeardPackets(host: FacetHost<PiRoamPrincipal>): void {
	host.serve(HeardPackets, ({ scale }, self) => {
		const settings = self.get(ScaleSettings, {}).settings.at(scale);
		const recent = self.get(RecentPackets, {}).recent.at(scale);
		const secrets = self.get(Secrets, {});
		const heard = self.writable<Heard | null>(null);
		self.on(
			self.derive([settings, recent], ([{ keyToken }, { boardHeardAt, packets }]) => ({
				keyToken,
				boardHeardAt,
				packets,
			})),
			async ({ value: { keyToken, boardHeardAt, packets } }, ctx) =>
				heard.set({ boardHeardAt, packets: await readPackets(secrets, { scale, keyToken, packets }, ctx) }),
		);
		return { heard: self.derive([heard], ([now]) => now) };
	});
}
