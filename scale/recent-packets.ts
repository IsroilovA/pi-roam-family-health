// The last packets of each family's board and what they say, in memory only: they show an Admin whether the scale is heard
// and the key fits.
import { arr, type FacetHost, keyed, method, obj, type PiRoamPrincipal } from "@earendil-works/pi-roam/v1";
import { FamilyId } from "../family/family.ts";
import { healthPlugin } from "../plugin.ts";
import { ReadPacket } from "./packet.ts";

const MOST = 40;

/** The latest first. */
const Recent = obj({ packets: arr(ReadPacket) });

const InMemory = healthPlugin.document("recent-packets", {
	schema: Recent,
	version: 1,
	keyed: true,
	initial: () => ({ packets: [] }),
});

export const RecentPackets = healthPlugin.local("recent-packets", {
	version: 1,
	params: {},
	members: {
		/** By family. */
		recent: keyed(Recent),
		/** Adds those that are new. One that is there already is taken as it is read now. */
		add: method(obj({ family: FamilyId, packets: arr(ReadPacket) })),
		remove: method(obj({ family: FamilyId })),
	},
});

export function serveRecentPackets(host: FacetHost<PiRoamPrincipal>): void {
	host.serve(RecentPackets, (_params, self) => {
		const recent = self.document(InMemory);
		return {
			recent,
			add: async ({ family, packets }, ctx) => {
				await recent.change(
					family,
					(draft) => {
						draft.packets = keptPackets([...draft.packets, ...packets]);
					},
					ctx,
				);
				return null;
			},
			remove: async ({ family }, ctx) => {
				await recent.retire(family, ctx);
				return null;
			},
		};
	});
}

/** The latest of `packets`, each once, the latest first. Of one that is there twice, the later reading counts. */
export function keptPackets(packets: readonly ReadPacket[]): ReadPacket[] {
	const once = new Map<string, ReadPacket>();
	for (const packet of packets) {
		const name = `${packet.address} ${packet.data}`;
		// Sent once more, or heard once more: it was heard when it was heard first.
		const heardAt = Math.min(packet.heardAt, once.get(name)?.heardAt ?? packet.heardAt) as ReadPacket["heardAt"];
		once.set(name, { ...packet, heardAt });
	}
	return [...once.values()].sort((a, b) => b.heardAt - a.heardAt).slice(0, MOST);
}
