// The scale on a real Pi: what its board may post, what people see of it, and who may do what.
import assert from "node:assert/strict";
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { after, before, beforeEach, describe, it } from "node:test";
import { BACKGROUND_CONTEXT as context, sleep, until } from "@earendil-works/pi-roam/v1";
import { Things } from "@earendil-works/pi-roam/v1/server";
import { person, refused, within } from "@earendil-works/pi-roam/v1/testing";
import type { FamilyId } from "../family/family.ts";
import type { Heard } from "../scale/packet.ts";
import { type FamilyServer, familyServer, packet, type Role } from "./family-server.ts";
import { ANNES, BAREFOOT, BAREFOOT_SECOND, BENS, SOCKS } from "./real-packets.ts";

let s: FamilyServer;
let family: FamilyId;

before(async () => {
	s = await familyServer();
});
after(() => s?.t.close(context));

beforeEach(async () => {
	family = await s.newFamily();
});

const post = (...args: Parameters<FamilyServer["post"]>) => s.post(...args);
const newSecret = (thing = family) => s.holding(s.anne, thing, (ref, ctx) => ref.makeBoardSecret!({}, ctx));
const setKey = (key: string, thing = family) => s.holding(s.anne, thing, (ref, ctx) => ref.setKey!({ key }, ctx));

/** What the settings show of the packets once it is `wanted`. */
const shown = (wanted: (heard: Heard) => boolean, thing = family) =>
	s.holding(s.anne, thing, async (ref, ctx) => {
		(await ref.heard!.watch(ctx)).start(async () => {});
		await until(ref.heard!, (now) => now !== null && wanted(now), within("what was heard", ctx));
		return ref.heard!.value!;
	});
const reads = ({ packets }: Heard) => packets.some(({ reading }) => reading.kind === "weight");

const latest = () =>
	s.holding(s.anne, family, async (ref, ctx) => {
		await until(ref.latest!, (now) => now !== null, within("the weigh-in", ctx));
		return ref.latest!.value!.weighIn;
	});

describe("the board's route", () => {
	it("takes packets with the secret, from anywhere, and the page shows what they say", async () => {
		const secret = await newSecret();
		await setKey(ANNES.key);
		const response = await fetch(`http://127.0.0.1:${s.t.port}/x/aisroilov.health/packets`, {
			method: "POST",
			headers: { "x-board-secret": secret, origin: "https://elsewhere.example", "sec-fetch-site": "cross-site" },
			body: JSON.stringify({ packets: [packet(BAREFOOT, ANNES, 5000), packet(BAREFOOT_SECOND)] }),
		});
		assert.equal(response.status, 200);
		const { weight, pulse, z50, z250 } = await latest();
		assert.deepEqual([weight, pulse, z50, z250], [699, 92, 5432, 4976]);
		const { boardHeardAt, packets } = await shown(reads);
		assert.ok(boardHeardAt !== null && Math.abs(Date.now() - boardHeardAt) < 60_000);
		assert.equal(packets[0]!.packet.heardAt - packets[1]!.packet.heardAt, 5000);
	});

	it("takes them again, once", async () => {
		const secret = await newSecret();
		const body = { packets: [packet(BAREFOOT)] };
		assert.deepEqual([await post(secret, body), await post(secret, body)], [200, 200]);
		const { packets } = await shown(({ packets }) => packets.length > 0);
		assert.equal(packets.length, 1);
	});

	it("takes none without the right secret, and says so before it looks at them", async () => {
		await newSecret();
		for (const secret of [undefined, "", "wrong"])
			for (const body of [{ packets: [packet(BAREFOOT)] }, "{", "x".repeat(100_000)])
				assert.equal(await post(secret, body), 401);
		assert.equal((await shown(() => true)).boardHeardAt, null);
	});

	it("takes them for the scale of the secret", async () => {
		const other = await s.newFamily();
		await newSecret();
		const secret = await newSecret(other);
		assert.equal(await post(secret, { packets: [packet(SOCKS, BENS)] }), 200);
		assert.equal((await shown(({ boardHeardAt }) => boardHeardAt !== null, other)).packets.length, 1);
		assert.equal((await shown(() => true)).packets.length, 0);
	});

	it("doesn't take a replaced secret, or a removed scale's", async () => {
		const first = await newSecret();
		const second = await newSecret();
		assert.deepEqual([await post(first, { packets: [] }), await post(second, { packets: [] })], [401, 200]);
		await s.t.host.root(async (ctx) => (await ctx.get(Things, {})).remove({ thing: family }, ctx), context);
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
		assert.equal((await shown(() => true)).packets.length, 0);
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
		const why = (reason: string) => (now: Heard) =>
			now.packets.some(({ reading }) => reading.kind === "unreadable" && reading.why === reason);
		await shown(why("noKey"));
		await setKey(BENS.key);
		await shown(why("notOpened"));
		await setKey(ANNES.key.toUpperCase());
		await shown(reads);
		assert.equal((await latest()).weight, 699);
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
		const written = filesBelow(s.t.dataDir).map((file) => readFileSync(file));
		assert.ok(
			written.some((file) => file.includes("settings")),
			"it looks where the settings are",
		);
		for (const hidden of [ANNES.key, Buffer.from(ANNES.key, "hex"), secret])
			assert.ok(!written.some((file) => file.includes(hidden)));
	});
});

describe("who may do what", () => {
	const FAMILY = ["people", "latest", "asked", "isSetUp"] as const;
	const CORRECTING = [
		"addPerson",
		"changePerson",
		"connectPerson",
		"removePerson",
		"giveWeighIn",
		"deleteWeighIn",
	] as const;
	const SETTING_UP = ["hasKey", "hasBoardSecret", "keyProblem", "heard", "setKey", "makeBoardSecret"] as const;

	it("gives a Viewer the family, a Participant what corrects it, and an Admin alone the key and the board", async () => {
		const members = async (role: Role) =>
			s.holding(await s.someone(role, role), family, async (ref) =>
				[...FAMILY, ...CORRECTING, ...SETTING_UP].filter((member) => ref[member] !== undefined),
			);
		assert.deepEqual(await members("viewer"), [...FAMILY]);
		assert.deepEqual(await members("participant"), [...FAMILY, ...CORRECTING]);
		assert.deepEqual(await members("editor"), [...FAMILY, ...CORRECTING]);
		assert.deepEqual(await members("admin"), [...FAMILY, ...CORRECTING, ...SETTING_UP]);
		const stranger = await person(s.t, { name: "Stranger" }, context);
		await assert.rejects(s.holding(stranger, family, async () => undefined));
	});

	it("tells everyone whether it is set up", async () => {
		const vera = await s.someone("Vera", "viewer");
		const isSetUp = (wanted: boolean) =>
			s.holding(vera, family, async (ref, ctx) => {
				await until(ref.isSetUp!, (now) => now === wanted, within("set up", ctx));
			});
		await isSetUp(false);
		await setKey(ANNES.key);
		await isSetUp(false);
		await newSecret();
		await isSetUp(true);
	});
});

const filesBelow = (folder: string): string[] =>
	readdirSync(folder, { recursive: true })
		.map((name) => join(folder, String(name)))
		.filter((path) => statSync(path, { throwIfNoEntry: false })?.isFile());
