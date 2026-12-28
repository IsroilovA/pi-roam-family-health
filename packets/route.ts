// Where the board posts what it heard: `docs/board-packets.md`. Open to anyone, so the board's secret decides alone.
import {
	arr,
	checkValue,
	contribute,
	epochNow,
	epochPlus,
	type FacetHost,
	int,
	obj,
	type PiRoamPrincipal,
	type Reference,
	type Static,
	str,
} from "@earendil-works/pi-roam/v1";
import { Http, type HttpResponse, type HttpRoute } from "@earendil-works/pi-roam/v1/server";
import { Secrets } from "@earendil-works/pi-roam/v1/server/secrets";
import { miscalePlugin } from "../plugin.ts";
import { ScaleSettings } from "../scale/settings.ts";
import { FamilyStore } from "../weigh-ins/store.ts";
import { measurementsOf } from "./packet.ts";
import { readPackets } from "./read-packets.ts";
import { RecentPackets } from "./recent-packets.ts";

export const PACKETS_PATH = miscalePlugin.route("packets");
export const SECRET_HEADER = "x-board-secret";

/** Room for the most packets of the longest data. */
const BODY_BYTES_MAX = 32 * 1024;

const Body = obj({
	packets: arr(
		obj({
			address: str({ pattern: "^([0-9a-fA-F]{2}:){5}[0-9a-fA-F]{2}$" }),
			// An advertisement has at most 255 bytes.
			data: str({ pattern: "^([0-9a-fA-F]{2}){0,255}$" }),
			rssi: int({ min: -200, max: 200 }),
			// A board counts milliseconds in 32 bits.
			age: int({ min: 0, max: 2 ** 32 }),
		}),
		{ max: 32 },
	),
});

export function servePacketsRoute(host: FacetHost<PiRoamPrincipal>): void {
	contribute(host, miscalePlugin.id("packets"), (self) => {
		const handler = packetsHandler({
			settings: self.get(ScaleSettings, {}),
			recent: self.get(RecentPackets, {}),
			family: self.get(FamilyStore, {}),
			secrets: self.get(Secrets, {}),
		});
		self.contribute(Http, { routes: { [`POST ${PACKETS_PATH}`]: { crossSite: true, handler } } });
	});
}

type Stores = {
	readonly settings: Reference<typeof ScaleSettings>;
	readonly recent: Reference<typeof RecentPackets>;
	readonly family: Pick<Reference<typeof FamilyStore>, "take">;
	readonly secrets: Reference<typeof Secrets>;
};

/** What the route does, over the stores it is given: a test gives it one that is slow, or fails. */
export function packetsHandler({ settings, recent, family, secrets }: Stores): HttpRoute {
	return async (request, ctx) => {
		const secret = request.headers.get(SECRET_HEADER);
		const scale = secret === null ? null : await settings.scaleOf({ secret }, ctx);
		if (scale === null) return { kind: "error", status: 401 };

		// Answers 413 or 400 itself where it is too long or no JSON.
		const body = await request.json(BODY_BYTES_MAX);
		if (checkValue(Body, body) !== undefined) return { kind: "error", status: 400 };
		const now = epochNow();
		// Cast: just checked.
		const packets = (body as Static<typeof Body>).packets.map(({ address, data, rssi, age }) => ({
			address: address.toUpperCase(),
			data: data.toLowerCase(),
			rssi,
			heardAt: epochPlus(now, -age),
		}));
		await recent.add({ scale, packets }, ctx);
		// Saved before the answer: with it the board forgets them. Should this fail, it sends them again.
		const keyToken = (await settings.settings.get(scale, ctx))?.keyToken ?? "";
		const read = await readPackets(secrets, { scale, keyToken, packets }, ctx);
		await family.take({ scale, heard: measurementsOf(read) }, ctx);
		return TAKEN;
	};
}

const TAKEN: HttpResponse = { kind: "json", value: {} };
