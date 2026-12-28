// Each scale's last packets, in memory only and unread: what they say is worked out from them, so a corrected key
// also reads the ones that came before.
import {
	arr,
	EpochMs,
	epochNow,
	type FacetHost,
	keyed,
	method,
	nul,
	obj,
	type PiRoamPrincipal,
	union,
} from "@earendil-works/pi-roam/v1";
import { FamilyId } from "../family/family.ts";
import { healthPlugin } from "../plugin.ts";
import { Packet } from "./packet.ts";
import { mayMeasure } from "./reading/read-packet.ts";

/** How many are kept that may hold a measurement, and how many others. Apart, as a home's other devices send far more. */
const MEASURING_MAX = 40;
const OTHERS_MAX = 20;

const Recent = obj({ boardHeardAt: union([EpochMs, nul()]), packets: arr(Packet) });

const InMemory = healthPlugin.document("recent-packets", {
	schema: Recent,
	version: 1,
	keyed: true,
	initial: () => ({ boardHeardAt: null, packets: [] }),
});

export const RecentPackets = healthPlugin.local("recent-packets", {
	version: 1,
	params: {},
	members: {
		/** By scale. Its packets the latest first. */
		recent: keyed(Recent),
		/** The scale's board has sent `packets`, which may be none. */
		add: method(obj({ family: FamilyId, packets: arr(Packet) })),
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
						draft.boardHeardAt = epochNow();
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

/** The latest of `packets`, each once, the latest first. The same whatever order they came in. */
export function keptPackets(packets: readonly Packet[]): Packet[] {
	const once = new Map<string, Packet>();
	for (const packet of packets) {
		const name = JSON.stringify([packet.address, packet.data]);
		const before = once.get(name);
		// Sent once more, or heard once more: it was heard when it was heard first.
		if (before === undefined || packet.heardAt < before.heardAt) once.set(name, packet);
	}
	const latestFirst = [...once.values()].sort((a, b) => b.heardAt - a.heardAt || (a.data < b.data ? -1 : 1));
	const kept = new Set([
		...latestFirst.filter(mayMeasure).slice(0, MEASURING_MAX),
		...latestFirst.filter((packet) => !mayMeasure(packet)).slice(0, OTHERS_MAX),
	]);
	return latestFirst.filter((packet) => kept.has(packet));
}
