// The board forgets its packets with the route's 200, so that may only come once they are saved. The route's own handler,
// over HTTP and on the real stores, but for one thing: the saving waits for the test, or fails.
import assert from "node:assert/strict";
import { after, before, beforeEach, it } from "node:test";
import { BACKGROUND_CONTEXT as context, contribute, defineFacet, plugin } from "@earendil-works/pi-roam/v1";
import { Http } from "@earendil-works/pi-roam/v1/server";
import { Secrets } from "@earendil-works/pi-roam/v1/server/secrets";
import { RecentPackets } from "../packets/recent-packets.ts";
import { packetsHandler } from "../packets/route.ts";
import type { ScaleId } from "../scale/scale.ts";
import { ScaleSettings } from "../scale/settings.ts";
import { FamilyStore } from "../weigh-ins/store.ts";
import { ANNES, BAREFOOT, BAREFOOT_SECOND } from "./real-packets.ts";
import { packet, type ScaleServer, scaleServer } from "./scale-server.ts";

const testPlugin = plugin("test.saving");
const PATH = testPlugin.route("packets");

/** What happens before the real saving. */
let beforeSaving: () => Promise<void>;

const facet = defineFacet((host) =>
	contribute(host, testPlugin.id("packets"), (self) => {
		const family = self.get(FamilyStore, {});
		const handler = packetsHandler({
			settings: self.get(ScaleSettings, {}),
			recent: self.get(RecentPackets, {}),
			secrets: self.get(Secrets, {}),
			family: {
				take: async (args, ctx) => {
					await beforeSaving();
					return family.take(args, ctx);
				},
			},
		});
		self.contribute(Http, { routes: { [`POST ${PATH}`]: { crossSite: true, handler } } });
	}),
);

let s: ScaleServer;
let scale: ScaleId;
let secret: string;

before(async () => {
	s = await scaleServer([{ name: testPlugin.name, facet }]);
});
after(() => s?.t.close(context));

beforeEach(async () => {
	beforeSaving = async () => {};
	scale = await s.newScale();
	secret = await s.holding(s.anne, scale, async (ref, ctx) => {
		await ref.setKey!({ key: ANNES.key }, ctx);
		return ref.makeBoardSecret!({}, ctx);
	});
});

const BOTH = { packets: [packet(BAREFOOT, ANNES, 1000), packet(BAREFOOT_SECOND)] };

const saved = () =>
	s.t.host.root(async (ctx) => {
		const { items } = await (await ctx.get(FamilyStore, {})).weighIns.newest.page({ scale }, 10, ctx);
		return items.map(({ weighIn: { weight, z250 } }) => [weight, z250]);
	}, context);

it("answers only once the weigh-in is saved", async () => {
	const reached = Promise.withResolvers<void>();
	const go = Promise.withResolvers<void>();
	beforeSaving = () => {
		reached.resolve();
		return go.promise;
	};
	const answer = s.post(secret, BOTH, PATH);
	await reached.promise;
	// Its own route answers a later request meanwhile, so an answer that didn't wait would be there by now.
	assert.equal(await s.post(secret, { packets: [] }), 200);
	const first = await Promise.race([answer, s.post(secret, { packets: [] }).then(() => "none yet")]);
	go.resolve();
	assert.equal(first, "none yet");
	assert.equal(await answer, 200);
	assert.deepEqual(await saved(), [[699, 4976]]);
});

it("doesn't answer 200 when saving fails, and saves the same packets once when they come again", async () => {
	beforeSaving = () => Promise.reject(new Error("the disk is full"));
	assert.equal(await s.post(secret, BOTH, PATH), 500);
	assert.deepEqual(await saved(), []);
	beforeSaving = async () => {};
	for (let i = 0; i < 2; i++) {
		assert.equal(await s.post(secret, BOTH, PATH), 200);
		assert.deepEqual(await saved(), [[699, 4976]]);
	}
});
