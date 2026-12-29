// The scale on a real Pi: what its board may post, what people see of it, and who may do what.
import assert from "node:assert/strict";
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { after, before, beforeEach, describe, it } from "node:test";
import { BACKGROUND_CONTEXT as context, sleep, until } from "@earendil-works/pi-roam/v1";
import { Things } from "@earendil-works/pi-roam/v1/server";
import { Secrets, withSecret } from "@earendil-works/pi-roam/v1/server/secrets";
import { person, refused, within } from "@earendil-works/pi-roam/v1/testing";
import type { FamilyId } from "../family/family.ts";
import type { ReadPacket } from "../scale/packet.ts";
import { ScaleSettings } from "../scale/settings.ts";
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
const setKey = (key: string, thing = family) =>
	s.holding(s.anne, thing, (ref, ctx) => ref.setKey!({ key, timeZone: "Asia/Tashkent" }, ctx));

/** What the settings show of the packets once it is `wanted`, the latest first. */
const shown = (wanted: (packets: readonly ReadPacket[]) => boolean = () => true, thing = family) =>
	s.holding(s.anne, thing, async (ref, ctx) => {
		(await ref.packets!.watch(ctx)).start(async () => {});
		await until(ref.packets!, wanted, within("what was heard", ctx));
		return ref.packets!.value;
	});
const reads = (packets: readonly ReadPacket[]) => packets.some(({ reading }) => reading.kind === "weight");

const latest = () =>
	s.holding(s.anne, family, async (ref, ctx) => {
		await until(ref.latest!, (now) => now !== null, within("the weigh-in", ctx));
		return ref.latest!.value!;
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
		const [second, first] = await shown(reads);
		assert.ok(Math.abs(Date.now() - second!.heardAt) < 60_000);
		assert.equal(second!.heardAt - first!.heardAt, 5000);
	});

	it("takes them again, once", async () => {
		const secret = await newSecret();
		const body = { packets: [packet(BAREFOOT)] };
		assert.deepEqual([await post(secret, body), await post(secret, body)], [200, 200]);
		assert.equal((await shown(({ length }) => length > 0)).length, 1);
	});

	it("takes none without the right secret, and says so before it looks at them", async () => {
		await newSecret();
		for (const secret of [undefined, "", "wrong"])
			for (const body of [{ packets: [packet(BAREFOOT)] }, "{", "x".repeat(100_000)])
				assert.equal(await post(secret, body), 401);
		assert.deepEqual(await shown(), []);
	});

	it("takes them for the family of the secret", async () => {
		const other = await s.newFamily();
		await newSecret();
		const secret = await newSecret(other);
		assert.equal(await post(secret, { packets: [packet(SOCKS, BENS)] }), 200);
		assert.equal((await shown(({ length }) => length > 0, other)).length, 1);
		assert.equal((await shown()).length, 0);
	});

	it("doesn't take a replaced secret, or a removed family's", async () => {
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
		assert.equal((await shown()).length, 0);
	});

	it("has room for the most and longest packets", async () => {
		const secret = await newSecret();
		const packets = Array.from({ length: 32 }, () => packet("ab".repeat(255), ANNES, 2 ** 32));
		assert.equal(await post(secret, { packets }), 200);
	});
});

describe("the key", () => {
	it("reads the packets that came before it, and saves nothing of them", async () => {
		const secret = await newSecret();
		await post(secret, { packets: [packet(BAREFOOT)] });
		const why = (reason: string) => (packets: readonly ReadPacket[]) =>
			packets.some(({ reading }) => reading.kind === "unreadable" && reading.why === reason);
		await shown(why("noKey"));
		await setKey(BENS.key);
		await shown(why("notOpened"));
		await setKey(ANNES.key.toUpperCase());
		await shown(reads);
		assert.equal(await s.holding(s.anne, family, async (ref) => ref.latest!.value), null);
	});

	it("leaves the vault once it is replaced", async () => {
		const token = () =>
			s.t.host.root(
				async (ctx) => (await (await ctx.get(ScaleSettings, {})).settings.get(family, ctx))!.keyToken,
				context,
			);
		const opens = (token: string) =>
			s.t.host.root(
				async (ctx) =>
					withSecret(
						await ctx.get(Secrets, {}),
						{ thing: family, token },
						(key) => Buffer.from(key).toString("hex"),
						ctx,
					),
				context,
			);
		await setKey(BENS.key);
		const first = await token();
		assert.equal(await opens(first), BENS.key);
		await setKey(ANNES.key);
		await assert.rejects(opens(first));
		assert.equal(await opens(await token()), ANNES.key);
	});

	it("is as good as none once its vault has lost it, and the board is still answered", async () => {
		const secret = await newSecret();
		await setKey(ANNES.key);
		await s.t.host.root(async (ctx) => {
			const { keyToken } = (await (await ctx.get(ScaleSettings, {})).settings.get(family, ctx))!;
			await (await ctx.get(Secrets, {})).remove({ thing: family, token: keyToken }, ctx);
		}, context);
		assert.equal(await post(secret, { packets: [packet(BAREFOOT)] }), 200);
		assert.deepEqual((await shown(({ length }) => length > 0))[0]!.reading, { kind: "unreadable", why: "noKey" });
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

describe("the time zone", () => {
	const timeZone = (wanted: string) =>
		s.holding(s.anne, family, async (ref, ctx) => {
			await until(ref.timeZone!, (now) => now === wanted, within(wanted, ctx));
		});
	const set = (name: string) => s.holding(s.anne, family, (ref, ctx) => ref.setTimeZone!({ timeZone: name }, ctx));
	const keyFrom = (name: string) =>
		s.holding(s.anne, family, (ref, ctx) => ref.setKey!({ key: ANNES.key, timeZone: name }, ctx));

	it("comes with the first key, and stays when it is replaced from elsewhere", async () => {
		await timeZone("UTC");
		await keyFrom("Nowhere/Land");
		await timeZone("UTC");
		await keyFrom("Asia/Tashkent");
		await timeZone("Asia/Tashkent");
		await keyFrom("Europe/Berlin");
		await timeZone("Asia/Tashkent");
	});

	it("changes to any there is", async () => {
		await set("Europe/Berlin");
		await timeZone("Europe/Berlin");
		for (const name of ["", "Nowhere/Land", "+05:00", "2026-01-01T00:00Z"]) await refused(set(name), "invalid");
	});
});

describe("who may do what", () => {
	const FAMILY = ["people", "latest", "asked", "isSetUp"] as const;
	const CORRECTING = [
		"accounts",
		"addPerson",
		"changePerson",
		"connectPerson",
		"giveWeighIn",
		"deleteWeighIn",
	] as const;
	const ADMINS = [
		"removePerson",
		"hasKey",
		"hasBoardSecret",
		"keyProblem",
		"packets",
		"timeZone",
		"setKey",
		"setTimeZone",
		"makeBoardSecret",
	] as const;

	it("gives a Viewer the family, a Participant what corrects it, and an Admin alone the key, the board and the end of a person", async () => {
		const members = async (role: Role) =>
			s.holding(await s.someone(role, role), family, async (ref) =>
				[...FAMILY, ...CORRECTING, ...ADMINS].filter((member) => ref[member] !== undefined),
			);
		assert.deepEqual(await members("viewer"), [...FAMILY]);
		assert.deepEqual(await members("participant"), [...FAMILY, ...CORRECTING]);
		assert.deepEqual(await members("editor"), [...FAMILY, ...CORRECTING]);
		assert.deepEqual(await members("admin"), [...FAMILY, ...CORRECTING, ...ADMINS]);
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
