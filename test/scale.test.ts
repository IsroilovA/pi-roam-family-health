// The scale on a real Pi: what its board may post, what people see of it, and who may do what.
import assert from "node:assert/strict";
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { after, before, beforeEach, describe, it } from "node:test";
import {
	type Ctx,
	BACKGROUND_CONTEXT as context,
	type PiRoamPrincipal,
	type Reference,
	sleep,
	until,
	type WorkspaceId,
} from "@earendil-works/pi-roam/v1";
import { FileVaultKind } from "@earendil-works/pi-roam/v1/secrets";
import { makeThing, OneThing, Things } from "@earendil-works/pi-roam/v1/server";
import {
	type PagePerson,
	person,
	refused,
	type TestServer,
	testServer,
	within,
} from "@earendil-works/pi-roam/v1/testing";
import { miscalePlugin } from "../plugin.ts";
import { type Live, type ScaleId, ScaleKind } from "../scale/scale.ts";
import server from "../server.ts";
import { ANNES, BAREFOOT, BAREFOOT_SECOND, BENS, SOCKS } from "./real-packets.ts";

type Scale = Reference<typeof ScaleKind.contract>;

let t: TestServer;
let pi: WorkspaceId;
let anne: PagePerson;
let scale: ScaleId;

before(async () => {
	t = await testServer({ facets: [{ name: miscalePlugin.name, facet: server }] }, context);
	pi = await t.host.root(async (ctx) => {
		// Pi's vault is made as it starts, a moment later than the rest.
		const vault = await ctx.get(OneThing, { kind: FileVaultKind.name });
		await until(vault.thing, (thing) => thing !== "", within("the vault", ctx));
		return (await ctx.get(Things, {})).pi({}, ctx);
	}, context);
	anne = await person(t, { name: "Anne", in: [pi] }, context);
});
after(() => t?.close(context));

beforeEach(async () => {
	scale = await newScale();
});

const newScale = () =>
	t.host.root(async (ctx) => {
		const by = { kind: "person", person: anne.person } as const;
		const things = await ctx.get(Things, {});
		return (await makeThing(things, ScaleKind, { workspace: pi, name: "Bathroom", input: {}, by }, ctx)).thing;
	}, context);

const holding = <T>(who: PagePerson, thing: ScaleId, fn: (ref: Scale, ctx: Ctx<PiRoamPrincipal>) => Promise<T>) =>
	t.host.root(async (ctx) => fn(await ctx.get(ScaleKind.contract, { workspace: pi, thing }), ctx), context, {
		principal: who,
	});

const newSecret = (thing = scale) => holding(anne, thing, (ref, ctx) => ref.makeBoardSecret!({}, ctx));
const setKey = (key: string, thing = scale) => holding(anne, thing, (ref, ctx) => ref.setKey!({ key }, ctx));

/** What the scale shows once it is `wanted`. */
const live = (wanted: (live: Live) => boolean, thing = scale) =>
	holding(anne, thing, async (ref, ctx) => {
		await until(ref.live!, (now) => now !== null && wanted(now), within("what it shows", ctx));
		return ref.live!.value!;
	});

const packet = (data: string, { address } = ANNES, age = 0) => ({ address, data, rssi: -60, age });

async function post(secret: string | undefined, body: unknown): Promise<number> {
	const response = await fetch(`http://127.0.0.1:${t.port}/x/aisroilov.miscale/packets`, {
		method: "POST",
		headers: secret === undefined ? {} : { "x-board-secret": secret },
		body: typeof body === "string" ? body : JSON.stringify(body),
	});
	return response.status;
}

describe("the board's route", () => {
	it("takes packets with the secret, from anywhere, and the page shows what they say", async () => {
		const secret = await newSecret();
		await setKey(ANNES.key);
		const response = await fetch(`http://127.0.0.1:${t.port}/x/aisroilov.miscale/packets`, {
			method: "POST",
			headers: { "x-board-secret": secret, origin: "https://elsewhere.example", "sec-fetch-site": "cross-site" },
			body: JSON.stringify({ packets: [packet(BAREFOOT, ANNES, 5000), packet(BAREFOOT_SECOND)] }),
		});
		assert.equal(response.status, 200);
		const { weighIn, boardHeardAt, packets } = await live(({ weighIn }) => weighIn !== null);
		assert.deepEqual([weighIn?.weightKg, weighIn?.pulse, weighIn?.z50, weighIn?.z250], [69.9, 92, 543.2, 497.6]);
		assert.ok(boardHeardAt !== null && Math.abs(Date.now() - boardHeardAt) < 60_000);
		assert.equal(packets[0]!.packet.heardAt - packets[1]!.packet.heardAt, 5000);
	});

	it("takes them again, once", async () => {
		const secret = await newSecret();
		const body = { packets: [packet(BAREFOOT)] };
		assert.deepEqual([await post(secret, body), await post(secret, body)], [200, 200]);
		const { packets } = await live(({ packets }) => packets.length > 0);
		assert.equal(packets.length, 1);
	});

	it("takes none without the right secret, and says so before it looks at them", async () => {
		await newSecret();
		for (const secret of [undefined, "", "wrong"])
			for (const body of [{ packets: [packet(BAREFOOT)] }, "{", "x".repeat(100_000)])
				assert.equal(await post(secret, body), 401);
		assert.equal((await live(() => true)).boardHeardAt, null);
	});

	it("takes them for the scale of the secret", async () => {
		const other = await newScale();
		await newSecret();
		const secret = await newSecret(other);
		assert.equal(await post(secret, { packets: [packet(SOCKS, BENS)] }), 200);
		assert.equal((await live(({ boardHeardAt }) => boardHeardAt !== null, other)).packets.length, 1);
		assert.equal((await live(() => true)).packets.length, 0);
	});

	it("doesn't take a replaced secret, or a removed scale's", async () => {
		const first = await newSecret();
		const second = await newSecret();
		assert.deepEqual([await post(first, { packets: [] }), await post(second, { packets: [] })], [401, 200]);
		await t.host.root(async (ctx) => (await ctx.get(Things, {})).remove({ thing: scale }, ctx), context);
		while ((await post(second, { packets: [] })) !== 401) await sleep(20, context);
	});

	it("refuses what the contract doesn't allow", async () => {
		const secret = await newSecret();
		const good = packet(BAREFOOT);
		for (const body of [
			"{",
			[],
			{},
			{ packets: {} },
			{ packets: Array.from({ length: 33 }, () => good) },
			{ packets: [{ ...good, address: "8CD0B2F6BEEF" }] },
			{ packets: [{ ...good, data: "abc" }] },
			{ packets: [{ ...good, data: "zz" }] },
			{ packets: [{ ...good, rssi: "loud" }] },
			{ packets: [{ ...good, age: -1 }] },
			{ packets: [{ address: good.address, data: good.data }] },
		])
			assert.equal(await post(secret, body), 400, JSON.stringify(body).slice(0, 100));
		assert.equal(await post(secret, " ".repeat(100_000)), 413);
		assert.equal((await live(() => true)).packets.length, 0);
	});

	it("has room for the most and longest packets", async () => {
		const secret = await newSecret();
		const packets = Array.from({ length: 32 }, () => packet("ab".repeat(255), ANNES, 2 ** 32));
		assert.equal(await post(secret, { packets }), 200);
	});
});

describe("the key", () => {
	it("reads the packets that came before it, and before it was corrected", async () => {
		const secret = await newSecret();
		await post(secret, { packets: [packet(BAREFOOT)] });
		const why = (reason: string) => (now: Live) =>
			now.packets.some(({ reading }) => reading.kind === "unreadable" && reading.why === reason);
		await live(why("noKey"));
		await setKey(BENS.key);
		await live(why("notOpened"));
		await setKey(ANNES.key.toUpperCase());
		assert.equal((await live(({ weighIn }) => weighIn !== null)).weighIn?.weightKg, 69.9);
	});

	it("must be one, and a refusal doesn't repeat it", async () => {
		const almost = ANNES.key.slice(1);
		for (const key of ["", almost, `${almost}x`, `${ANNES.key}0`]) {
			const error = await setKey(key).then(
				() => assert.fail("taken"),
				(error: Error) => error,
			);
			assert.ok(key === "" || !JSON.stringify([error.message, error]).includes(key));
			await refused(setKey(key), "invalid", "notAKey");
		}
	});

	it("is saved nowhere as it is, nor is the board's secret", async () => {
		const secret = await newSecret();
		await setKey(ANNES.key);
		const written = filesBelow(t.dataDir).map((file) => readFileSync(file));
		assert.ok(
			written.some((file) => file.includes("settings")),
			"it looks where the settings are",
		);
		for (const hidden of [ANNES.key, Buffer.from(ANNES.key, "hex"), secret])
			assert.ok(!written.some((file) => file.includes(hidden)));
	});
});

describe("who may do what", () => {
	it("lets a Viewer read, an Editor change the settings, and others nothing", async () => {
		const as = async (role: "viewer" | "participant" | "editor") => {
			const who = await person(t, { name: role, in: [pi], role }, context);
			return holding(who, scale, async (ref) => [ref.live !== undefined, ref.setKey !== undefined]);
		};
		assert.deepEqual(await as("viewer"), [true, false]);
		assert.deepEqual(await as("participant"), [true, false]);
		assert.deepEqual(await as("editor"), [true, true]);
		const stranger = await person(t, { name: "Stranger" }, context);
		await assert.rejects(holding(stranger, scale, async () => undefined));
	});
});

const filesBelow = (folder: string): string[] =>
	readdirSync(folder, { recursive: true })
		.map((name) => join(folder, String(name)))
		.filter((path) => statSync(path, { throwIfNoEntry: false })?.isFile());
