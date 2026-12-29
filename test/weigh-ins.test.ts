// The family's weigh-ins on a real Pi: from the board's request to what is saved of it, whose it is, and what a person's
// history gives. The packets are made, as the real ones hold two weigh-ins only.
import assert from "node:assert/strict";
import { after, before, beforeEach, describe, it } from "node:test";
import { BACKGROUND_CONTEXT as context, epochOf, sleep, until } from "@earendil-works/pi-roam/v1";
import { Things } from "@earendil-works/pi-roam/v1/server";
import { type PagePerson, refused, person as stranger, within } from "@earendil-works/pi-roam/v1/testing";
import type { FamilyId } from "../family/family.ts";
import { FamilyStore } from "../family/store.ts";
import type { NewPerson, PersonId } from "../people/person.ts";
import type { HeardMeasurement } from "../scale/packet.ts";
import { type AskedRange, History } from "../weigh-ins/history.ts";
import type { SeenWeighIn, WeighIn, WeighInId } from "../weigh-ins/weigh-in.ts";
import { type FamilyServer, familyServer, packet } from "./family-server.ts";
import { type Measured, packetData } from "./made-packets.ts";
import { ANNES } from "./real-packets.ts";

const MINUTE = 60_000;
const DAY = 24 * 60 * MINUTE;

let s: FamilyServer;
let family: FamilyId;
let secret: string;
let packets = 0;

before(async () => {
	s = await familyServer();
});
after(() => s?.t.close(context));

beforeEach(async () => {
	family = await s.newFamily();
	secret = await byAnne((ref, ctx) => ref.makeBoardSecret!({}, ctx));
	await byAnne((ref, ctx) => ref.setKey!({ key: ANNES.key, timeZone: "Asia/Tashkent" }, ctx));
});

const byAnne = <T>(fn: Parameters<typeof s.holding<T>>[2], who: PagePerson = s.anne) => s.holding(who, family, fn);

/** Every weigh-in saved, the latest first, read right away: nothing is waited for. */
const saved = (): Promise<readonly WeighIn[]> =>
	s.t.host.root(
		async (ctx) => (await (await ctx.get(FamilyStore, {})).weighIns.newest.page({ family }, 100, ctx)).items,
		context,
	);

/** What the board heard of the scale, `ago` milliseconds ago; the scale says it is `time` (in seconds), a second of its own. */
const heard = (ago: number, measured: Omit<Measured, "time"> & { time?: number }) =>
	packet(
		packetData(ANNES, packets++, { time: Math.round((Date.now() - ago) / 1000) + packets, ...measured }),
		ANNES,
		ago,
	);

const post = async (...packets: ReturnType<typeof packet>[]) => assert.equal(await s.post(secret, { packets }), 200);

const weighed = async (weightKg: number, ago = 0) => {
	await post(heard(ago, { weightKg, pulse: 70, ohm: 500 }));
	return (await saved()).find(({ weight }) => weight === Math.round(weightKg * 10))!;
};

const named = (name: string) => ({ kind: "name", name }) as const;
const NORA: NewPerson = { who: named("Nora"), sex: "female", bornOn: "1986-04-12", heightCm: 168, color: 1 };
const THEO: NewPerson = { who: named("Theo"), sex: "male", bornOn: "1983-09-03", heightCm: 182, color: 2 };

const add = (fields: NewPerson & { gets?: SeenWeighIn }) => byAnne((ref, ctx) => ref.addPerson!(fields, ctx));
const give = (weighIn: WeighInId, was: PersonId | null, person: PersonId, who = s.anne) =>
	byAnne((ref, ctx) => ref.giveWeighIn!({ weighIn, was, person }, ctx), who);
const remove = (weighIn: WeighInId, was: PersonId | null) =>
	byAnne((ref, ctx) => ref.deleteWeighIn!({ weighIn, was }, ctx));

/** Someone who weighed `weightKg` some days ago. */
const known = async (fields: NewPerson, weightKg: number, ago = 2 * DAY) => {
	const person = await add(fields);
	const { weighIn, person: was } = await weighed(weightKg, ago);
	if (was !== person) await give(weighIn, was, person);
	return person;
};

describe("what is saved", () => {
	it("is there when the board hears that its packets were taken", async () => {
		const time = 1_800_000_000;
		await post(heard(1000, { time, weightKg: 62.2, pulse: 71, ohm: 578.2 }), heard(0, { time, ohm: 520.4 }));
		const [one, ...others] = await saved();
		assert.equal(others.length, 0);
		const { weight, pulse, z50, z250 } = one!;
		assert.deepEqual([weight, pulse, z50, z250, one!.person], [622, 71, 5782, 5204, null], "in the scale's units");
	});

	it("is saved once, however often its packets come, together or one by one", async () => {
		const both = [
			heard(1000, { time: 100, weightKg: 62.2, pulse: 71, ohm: 578.2 }),
			heard(0, { time: 100, ohm: 520.4 }),
		];
		await post(both[0]!);
		await post(...both);
		await post(both[1]!);
		await Promise.all([post(...both), post(...both)]);
		const [one, ...others] = await saved();
		assert.equal(others.length, 0);
		assert.deepEqual([one?.weight, one?.z250], [622, 5204]);
	});

	it("is another family's own, though the scale's time is the same", async () => {
		const measured = { time: 100, weightKg: 62.2, pulse: 71, ohm: 578.2 };
		await post(heard(0, measured));
		const [first] = await saved();
		family = await s.newFamily();
		secret = await byAnne((ref, ctx) => ref.makeBoardSecret!({}, ctx));
		await byAnne((ref, ctx) => ref.setKey!({ key: ANNES.key, timeZone: "Asia/Tashkent" }, ctx));
		await post(heard(0, measured));
		const [second, ...others] = await saved();
		assert.equal(others.length, 0);
		assert.notEqual(second?.weighIn, first?.weighIn);
	});

	it("never takes another weigh-in's impedance", async () => {
		await post(heard(40_000, { time: 100, weightKg: 62.2 }));
		await post(
			heard(20_000, { time: 120, weightKg: 62.4, pulse: 70, ohm: 510 }),
			heard(19_000, { time: 120, ohm: 460 }),
		);
		assert.deepEqual(
			(await saved()).map(({ weight, z50, z250 }) => [weight, z50, z250]),
			[
				[624, 5100, 4600],
				[622, null, null],
			],
		);
	});

	it("is timed by when the board heard it, not by the scale's clock or when it was sent", async () => {
		await post(heard(3 * 60 * MINUTE, { time: 1_000_000_000, weightKg: 62.2 }));
		const { at } = (await saved())[0]!;
		assert.ok(Math.abs(Date.now() - 3 * 60 * MINUTE - at) < 5000);
	});

	it("is one weigh-in when its packets come again after an answer that got lost", async () => {
		const first = heard(0, { time: 100, weightKg: 62.2, ohm: 500 });
		await post(first);
		// The board counts on; the request itself takes a while, which it can't count.
		await post({ ...first, age: 0 });
		await sleep(50, context);
		await post({ ...first, age: 20 });
		assert.equal((await saved()).length, 1);
	});

	it("outlives a restart, and the rest of a weigh-in finds it after one", async () => {
		const other = await familyServer();
		let { t } = other;
		try {
			const bathroom = await other.newFamily();
			const key = await other.holding(other.anne, bathroom, async (ref, ctx) => {
				await ref.setKey!({ key: ANNES.key, timeZone: "Asia/Tashkent" }, ctx);
				return ref.makeBoardSecret!({}, ctx);
			});
			const both = [heard(1000, { time: 100, weightKg: 62.2, ohm: 500 }), heard(0, { time: 100, ohm: 450 })];
			assert.equal(await other.post(key, { packets: [both[0]] }), 200);
			t = await t.restart(context);
			const answer = await fetch(`http://127.0.0.1:${t.port}/x/aisroilov.health/packets`, {
				method: "POST",
				headers: { "x-board-secret": key },
				body: JSON.stringify({ packets: [both[1]] }),
			});
			assert.equal(answer.status, 200);
			const rows = await t.host.root(
				async (ctx) =>
					(await (await ctx.get(FamilyStore, {})).weighIns.newest.page({ family: bathroom }, 10, ctx)).items,
				context,
			);
			assert.deepEqual(
				rows.map(({ weight, z50, z250 }) => [weight, z50, z250]),
				[[622, 5000, 4500]],
			);
		} finally {
			await t.close(context);
		}
	});

	it("goes with the family", async () => {
		await known(NORA, 62.2);
		await s.t.host.root(async (ctx) => (await ctx.get(Things, {})).remove({ thing: family }, ctx), context);
		while ((await saved()).length > 0) await sleep(20, context);
		const people = await s.t.host.root(
			async (ctx) => (await ctx.get(FamilyStore, {})).people.ofFamily.page({ family }, 10, ctx),
			context,
		);
		assert.deepEqual(people.items, []);
	});
});

describe("whose it is", () => {
	it("is the one person who last weighed about that much", async () => {
		const nora = await known(NORA, 62.2);
		const theo = await known(THEO, 83.9);
		assert.equal((await weighed(61.1)).person, nora);
		assert.equal((await weighed(86.5)).person, theo);
		assert.equal((await weighed(73)).person, null);
	});

	it("goes by what they weighed last before it, not by an older or a later weight", async () => {
		const nora = await known(NORA, 70, 3 * DAY);
		const { weighIn } = await weighed(62.2, 2 * DAY);
		await give(weighIn, null, nora);
		assert.equal((await weighed(70.1, DAY)).person, null, "no longer 70");
		assert.equal((await weighed(71, 2.5 * DAY)).person, nora, "sent late, from when it was 70");
	});

	it("is what a person says, and stays that", async () => {
		const nora = await known(NORA, 62.2);
		const theo = await known(THEO, 83.9);
		const first = heard(1000, { time: 100, weightKg: 61.8, ohm: 500 });
		await post(first);
		const { weighIn, person } = (await saved())[0]!;
		assert.equal(person, nora);
		await give(weighIn, nora, theo);
		await post(first, heard(0, { time: 100, ohm: 450 }));
		await add({ ...NORA, who: named("Mia") });
		const now = (await saved())[0]!;
		assert.deepEqual([now.person, now.z250], [theo, 4500]);
	});

	it("doesn't change for the ones before when someone is added", async () => {
		await weighed(62.2);
		await add(NORA);
		assert.equal((await saved())[0]!.person, null);
	});

	it("is what the first of two at once said; the other is told", async () => {
		const [nora, theo] = [await add(NORA), await add(THEO)];
		const bert = await s.someone("Bert", "participant");
		const { weighIn } = await weighed(62.2);
		const said = await Promise.allSettled([give(weighIn, null, nora), give(weighIn, null, theo, bert)]);
		assert.deepEqual(said.map(({ status }) => status).toSorted(), ["fulfilled", "rejected"]);
		const owner = (await saved())[0]!.person;
		assert.equal(owner, said[0]!.status === "fulfilled" ? nora : theo);
		await refused(give(weighIn, null, owner === nora ? theo : nora), "invalid", "weighInGiven");
		await refused(remove(weighIn, null), "invalid", "weighInGiven");
		await give(weighIn, owner, theo);
		assert.equal((await saved())[0]!.person, theo, "who sees whose it is may change it");
	});

	it("can't be somebody who is gone, or of a weigh-in that is", async () => {
		const [nora, theo] = [await add(NORA), await add(THEO)];
		const { weighIn } = await weighed(62.2);
		await byAnne((ref, ctx) => ref.removePerson!({ person: nora }, ctx));
		await refused(give(weighIn, null, nora), "invalid", "personGone");
		await remove(weighIn, null);
		await refused(give(weighIn, null, theo), "invalid", "weighInGone");
	});

	it("is asked for the latest first, until each is answered or deleted", async () => {
		const nora = await add(NORA);
		await add(THEO);
		await weighed(62.2, 3 * MINUTE);
		await weighed(83.9, 2 * MINUTE);
		await weighed(12.5, MINUTE);
		await byAnne(async (ref, ctx) => {
			(await ref.asked!.watch(ctx)).start(async () => {});
			const weights = () => ref.asked!.value.rows.map(({ weight }) => weight);
			await until(ref.asked!, ({ rows }) => rows.length === 3, within("three asked", ctx));
			assert.deepEqual(weights(), [125, 839, 622]);
			await ref.deleteWeighIn!({ weighIn: ref.asked!.value.rows[0]!.weighIn, was: null }, ctx);
			await until(ref.asked!, ({ rows }) => rows.length === 2, within("two asked", ctx));
			await ref.giveWeighIn!({ weighIn: ref.asked!.value.rows[1]!.weighIn, was: null, person: nora }, ctx);
			await until(ref.asked!, ({ rows }) => rows.length === 1, within("one asked", ctx));
			assert.deepEqual(weights(), [839]);
		});
	});

	it("is asked while someone here has never weighed, who could be anyone", async () => {
		const nora = await known(NORA, 62.2);
		await add(THEO);
		assert.equal((await weighed(62.4)).person, null);
		assert.equal((await saved()).filter(({ person }) => person === nora).length, 1);
	});

	it("is asked for a guest while one person here has never weighed, and for that person's first", async () => {
		await known(NORA, 62.2);
		const theo = await add(THEO);
		const { weighIn, person } = await weighed(95.3, MINUTE);
		assert.equal(person, null);
		await remove(weighIn, null);
		const first = await weighed(83.9);
		assert.equal(first.person, null);
		await give(first.weighIn, null, theo);
		assert.equal((await weighed(84.2)).person, theo, "from then on it knows");
	});

	it("is someone new's, added for it, or neither is there", async () => {
		const [nora, theo] = [await add(NORA), await add(THEO)];
		const { weighIn } = await weighed(95.3);
		await give(weighIn, null, theo);
		const gets = { weighIn, was: null };
		await refused(add({ ...NORA, who: named("Guest"), gets }), "invalid", "weighInGiven");
		const people = () => byAnne(async (ref) => ref.people!.value.map(({ person }) => person));
		assert.deepEqual(await people(), [nora, theo]);
		const guest = await add({ ...NORA, who: named("Guest"), gets: { weighIn, was: theo } });
		assert.equal((await saved())[0]!.person, guest);
	});

	it("is the only one there is, for their first", async () => {
		const nora = await add(NORA);
		assert.equal((await weighed(62.2, MINUTE)).person, nora);
		assert.equal((await weighed(83.9)).person, null, "only the first");
	});
});

describe("a deleted weigh-in", () => {
	it("stays gone when the rest of it comes late, and when the key is replaced", async () => {
		const both = [heard(1000, { time: 100, weightKg: 62.2, ohm: 500 }), heard(0, { time: 100, ohm: 450 })];
		await post(both[0]!);
		const { weighIn } = (await saved())[0]!;
		await remove(weighIn, null);
		await post(both[1]!);
		await byAnne((ref, ctx) => ref.setKey!({ key: ANNES.key, timeZone: "Asia/Tashkent" }, ctx));
		assert.deepEqual(await saved(), []);
		await refused(remove(weighIn, null), "invalid", "weighInGone");
	});

	it("goes with its person", async () => {
		const [nora, theo] = [await known(NORA, 62.2), await known(THEO, 83.9)];
		await byAnne((ref, ctx) => ref.removePerson!({ person: nora }, ctx));
		assert.deepEqual(
			(await saved()).map(({ person, weight }) => [person, weight]),
			[[theo, 839]],
		);
	});
});

describe("a person's history", () => {
	const history = (person: PersonId, range: AskedRange, who: PagePerson = s.anne) =>
		s.t.host.root(
			async (ctx) => {
				const ref = await ctx.get(History, { workspace: s.pi, family, person, range });
				(await ref.weighIns.watch(ctx)).start(async () => {});
				await until(ref.weighIns, () => true, within("the history", ctx));
				return { range: ref.range.value, weights: ref.weighIns.value.rows.map(({ weight }) => weight) };
			},
			context,
			{ principal: who },
		);

	/** Weigh-ins that many days ago, each with its days as its weight. */
	const with_ = async (...days: number[]) => {
		const person = await add(NORA);
		const heardThen: HeardMeasurement[] = days.map((ago) => {
			const at = epochOf(Date.now() - ago * DAY);
			return {
				heardAt: at,
				measurement: { kind: "weight", scaleTime: at, slot: 1, weight: 1000 + ago, pulse: null, z50: null },
			};
		});
		await s.t.host.root(async (ctx) => {
			const store = await ctx.get(FamilyStore, {});
			await store.take({ family, heard: heardThen }, ctx);
			for (const { weighIn, person: was } of (await store.weighIns.newest.page({ family }, 100, ctx)).items)
				if (was !== person) await store.give({ family, weighIn, was, person }, ctx);
		}, context);
		return person;
	};

	it("holds what the range needs and the one before, the oldest first", async () => {
		const person = await with_(900, 500, 400, 200, 100, 50, 20, 0);
		assert.deepEqual(await history(person, "month"), { range: "month", weights: [1100, 1050, 1020, 1000] });
		assert.deepEqual(await history(person, "quarter"), {
			range: "quarter",
			weights: [1200, 1100, 1050, 1020, 1000],
		});
		assert.deepEqual((await history(person, "year")).weights, [1500, 1400, 1200, 1100, 1050, 1020, 1000]);
		assert.equal((await history(person, "all")).weights.length, 8);
	});

	it("starts with three months, or longer where those hold fewer than three", async () => {
		assert.equal((await history(await with_(60, 30, 0), "first")).range, "quarter");
		family = await s.newFamily();
		assert.equal((await history(await with_(200, 30, 0), "first")).range, "year");
		family = await s.newFamily();
		assert.equal((await history(await with_(), "first")).range, "quarter");
	});

	it("follows a new weigh-in", async () => {
		const nora = await known(NORA, 62.2);
		await s.t.host.root(
			async (ctx) => {
				const ref = await ctx.get(History, { workspace: s.pi, family, person: nora, range: "first" });
				(await ref.weighIns.watch(ctx)).start(async () => {});
				await until(ref.weighIns, ({ rows }) => rows.length === 1, within("the first", ctx));
				await weighed(62.6);
				await until(ref.weighIns, ({ rows }) => rows.length === 2, within("the second", ctx));
			},
			context,
			{ principal: s.anne },
		);
	});

	it("is for whoever may see the family, and nobody else", async () => {
		const nora = await known(NORA, 62.2);
		assert.deepEqual((await history(nora, "first", await s.someone("Vera", "viewer"))).weights, [622]);
		await assert.rejects(history(nora, "first", await stranger(s.t, { name: "Stranger" }, context)));
	});
});
