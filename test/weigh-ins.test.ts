// The family's weigh-ins on a real Pi: from the board's request to what is saved of it, whose it is, and what a person's
// history gives. The packets are made, as the real ones hold two weigh-ins only.
import assert from "node:assert/strict";
import { after, before, beforeEach, describe, it } from "node:test";
import { BACKGROUND_CONTEXT as context, epochOf, type Static, sleep, until } from "@earendil-works/pi-roam/v1";
import { Things } from "@earendil-works/pi-roam/v1/server";
import { type PagePerson, refused, person as stranger, within } from "@earendil-works/pi-roam/v1/testing";
import type { HeardMeasurement } from "../packets/packet.ts";
import type { NewPerson, PersonId } from "../people/person.ts";
import type { ScaleId } from "../scale/scale.ts";
import { type AskedRange, History } from "../weigh-ins/history.ts";
import { FamilyStore } from "../weigh-ins/store.ts";
import type { OwnedWeighIn, WeighInId } from "../weigh-ins/weigh-in.ts";
import { type Measured, packetData } from "./made-packets.ts";
import { ANNES } from "./real-packets.ts";
import { packet, type ScaleServer, scaleServer } from "./scale-server.ts";

const MINUTE = 60_000;
const DAY = 24 * 60 * MINUTE;

let s: ScaleServer;
let scale: ScaleId;
let secret: string;
let packets = 0;

before(async () => {
	s = await scaleServer();
});
after(() => s?.t.close(context));

beforeEach(async () => {
	scale = await s.newScale();
	secret = await byAnne((ref, ctx) => ref.makeBoardSecret!({}, ctx));
	await byAnne((ref, ctx) => ref.setKey!({ key: ANNES.key }, ctx));
});

const byAnne = <T>(fn: Parameters<typeof s.holding<T>>[2], who: PagePerson = s.anne) => s.holding(who, scale, fn);

/** Every weigh-in saved, the latest first, read right away: nothing is waited for. */
const saved = (): Promise<readonly OwnedWeighIn[]> =>
	s.t.host.root(
		async (ctx) => (await (await ctx.get(FamilyStore, {})).weighIns.newest.page({ scale }, 100, ctx)).items,
		context,
	);

/** What the board heard of the scale, `ago` milliseconds ago; the scale says it is `time` (in seconds). */
const heard = (ago: number, measured: Omit<Measured, "time"> & { time?: number }) =>
	packet(packetData(ANNES, packets++, { time: Math.round((Date.now() - ago) / 1000), ...measured }), ANNES, ago);

const post = async (...packets: ReturnType<typeof packet>[]) => assert.equal(await s.post(secret, { packets }), 200);

const weighed = async (weightKg: number, ago = 0) => {
	await post(heard(ago, { weightKg, pulse: 70, ohm: 500 }));
	return (await saved()).find(({ weighIn }) => weighIn.weight === Math.round(weightKg * 10))!;
};

const NORA: NewPerson = { name: "Nora", sex: "female", bornOn: "1986-04-12", heightCm: 168 };
const THEO: NewPerson = { name: "Theo", sex: "male", bornOn: "1983-09-03", heightCm: 182 };

const add = (fields: NewPerson) => byAnne((ref, ctx) => ref.addPerson!(fields, ctx));
const give = (weighIn: WeighInId, was: PersonId | null, person: PersonId, who = s.anne) =>
	byAnne((ref, ctx) => ref.giveWeighIn!({ weighIn, was, person }, ctx), who);
const remove = (weighIn: WeighInId, was: PersonId | null) =>
	byAnne((ref, ctx) => ref.deleteWeighIn!({ weighIn, was }, ctx));

/** Someone who weighed `weightKg` some days ago. */
const known = async (fields: NewPerson, weightKg: number, ago = 2 * DAY) => {
	const person = await add(fields);
	const { weighIn, person: was } = await weighed(weightKg, ago);
	if (was !== person) await give(weighIn.weighIn, was, person);
	return person;
};

describe("what is saved", () => {
	it("is there when the board hears that its packets were taken", async () => {
		const time = 1_800_000_000;
		await post(heard(1000, { time, weightKg: 62.2, pulse: 71, ohm: 578.2 }), heard(0, { time, ohm: 520.4 }));
		const [one, ...others] = await saved();
		assert.equal(others.length, 0);
		const { weight, pulse, z50, z250 } = one!.weighIn;
		assert.deepEqual([weight, pulse, z50, z250, one!.person], [622, 71, 5782, 5204, null], "in the scale's units");
	});

	it("is timed by when the board heard it, not by the scale's clock or when it was sent", async () => {
		await post(heard(3 * 60 * MINUTE, { time: 1_000_000_000, weightKg: 62.2 }));
		const { at } = (await saved())[0]!.weighIn;
		assert.ok(Math.abs(Date.now() - 3 * 60 * MINUTE - at) < 5000);
	});

	it("is the same whatever order and however often its packets come, and in which requests", async () => {
		const orders = [
			[0, 1],
			[1, 0],
			[0, 1, 0, 1],
			[1, 1, 0, 0, 1],
		];
		for (const [i, order] of orders.entries()) {
			const time = 1_700_000_000 + i;
			const both = [
				heard(1000, { time, weightKg: 62.2 + i, pulse: 71, ohm: 578.2 }),
				heard(0, { time, ohm: 520.4 }),
			];
			for (const at of order) await post(both[at]!);
			const now = await saved();
			assert.equal(now.length, i + 1, `after ${order}`);
			assert.deepEqual([now[0]!.weighIn.weight, now[0]!.weighIn.z250], [622 + i * 10, 5204]);
		}
	});

	it("shows none that has only its second impedance yet", async () => {
		await post(heard(0, { time: 1_700_000_000, ohm: 520.4 }));
		assert.deepEqual(await saved(), []);
		await byAnne(async (ref, ctx) => {
			await until(ref.asked!, () => true, ctx);
			assert.deepEqual(ref.asked!.value, { weighIn: null, more: 0 });
		});
	});

	it("doesn't mix two weigh-ins, also where one said nothing but its weight", async () => {
		await post(heard(40_000, { time: 100, weightKg: 62.2 }));
		await post(
			heard(20_000, { time: 120, weightKg: 62.4, pulse: 70, ohm: 510 }),
			heard(19_000, { time: 120, ohm: 460 }),
		);
		assert.deepEqual(
			(await saved()).map(({ weighIn }) => [weighIn.weight, weighIn.z50, weighIn.z250]),
			[
				[624, 5100, 4600],
				[622, null, null],
			],
		);
	});

	it("keeps weigh-ins apart when the scale's clock stands still or repeats itself", async () => {
		const time = 0;
		await post(heard(10 * MINUTE, { time, weightKg: 62.2, ohm: 500 }), heard(10 * MINUTE - 1000, { time, ohm: 450 }));
		await post(heard(5 * MINUTE, { time, weightKg: 62.2, ohm: 502 }), heard(5 * MINUTE - 1000, { time, ohm: 452 }));
		// Two people, one right after the other.
		await post(heard(30_000, { time, weightKg: 83.9, ohm: 480 }), heard(29_000, { time, ohm: 430 }));
		await post(heard(10_000, { time, weightKg: 58.7, ohm: 590 }), heard(9000, { time, ohm: 540 }));
		assert.deepEqual(
			(await saved()).map(({ weighIn }) => [weighIn.weight, weighIn.z50, weighIn.z250]),
			[
				[587, 5900, 5400],
				[839, 4800, 4300],
				[622, 5020, 4520],
				[622, 5000, 4500],
			],
		);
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
		const other = await scaleServer();
		let { t } = other;
		try {
			const bathroom = await other.newScale();
			const key = await other.holding(other.anne, bathroom, async (ref, ctx) => {
				await ref.setKey!({ key: ANNES.key }, ctx);
				return ref.makeBoardSecret!({}, ctx);
			});
			const both = [heard(1000, { time: 100, weightKg: 62.2, ohm: 500 }), heard(0, { time: 100, ohm: 450 })];
			assert.equal(await other.post(key, { packets: [both[0]] }), 200);
			t = await t.restart(context);
			const answer = await fetch(`http://127.0.0.1:${t.port}/x/aisroilov.miscale/packets`, {
				method: "POST",
				headers: { "x-board-secret": key },
				body: JSON.stringify({ packets: [both[1]] }),
			});
			assert.equal(answer.status, 200);
			const rows = await t.host.root(
				async (ctx) =>
					(await (await ctx.get(FamilyStore, {})).weighIns.newest.page({ scale: bathroom }, 10, ctx)).items,
				context,
			);
			assert.deepEqual(
				rows.map(({ weighIn }) => [weighIn.weight, weighIn.z50, weighIn.z250]),
				[[622, 5000, 4500]],
			);
		} finally {
			await t.close(context);
		}
	});

	it("has those who stepped on before the key was right, once", async () => {
		scale = await s.newScale();
		secret = await byAnne((ref, ctx) => ref.makeBoardSecret!({}, ctx));
		await post(heard(1000, { time: 100, weightKg: 62.2, ohm: 500 }), heard(0, { time: 100, ohm: 450 }));
		assert.equal((await saved()).length, 0);
		for (let i = 0; i < 2; i++) {
			await byAnne((ref, ctx) => ref.setKey!({ key: ANNES.key }, ctx));
			assert.deepEqual(
				(await saved()).map(({ weighIn }) => [weighIn.weight, weighIn.z250]),
				[[622, 4500]],
			);
		}
	});

	it("goes with the scale", async () => {
		await known(NORA, 62.2);
		await s.t.host.root(async (ctx) => (await ctx.get(Things, {})).remove({ thing: scale }, ctx), context);
		while ((await saved()).length > 0) await sleep(20, context);
		const people = await s.t.host.root(
			async (ctx) => (await ctx.get(FamilyStore, {})).people.ofScale.page({ scale }, 10, ctx),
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
		await give(weighIn.weighIn, null, nora);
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
		await give(weighIn.weighIn, nora, theo);
		await post(first, heard(0, { time: 100, ohm: 450 }));
		await add({ ...NORA, name: "Mia" });
		const now = (await saved())[0]!;
		assert.deepEqual([now.person, now.weighIn.z250], [theo, 4500]);
	});

	it("isn't asked again of the ones before when someone is added", async () => {
		await weighed(62.2);
		await add(NORA);
		assert.equal((await saved())[0]!.person, null);
	});

	it("is what the first of two at once said; the other is told", async () => {
		const [nora, theo] = [await add(NORA), await add(THEO)];
		const bert = await s.someone("Bert", "participant");
		const { weighIn } = await weighed(62.2);
		const said = await Promise.allSettled([
			give(weighIn.weighIn, null, nora),
			give(weighIn.weighIn, null, theo, bert),
		]);
		assert.deepEqual(said.map(({ status }) => status).toSorted(), ["fulfilled", "rejected"]);
		const owner = (await saved())[0]!.person;
		assert.equal(owner, said[0]!.status === "fulfilled" ? nora : theo);
		await refused(give(weighIn.weighIn, null, owner === nora ? theo : nora), "invalid", "weighInGiven");
		await refused(remove(weighIn.weighIn, null), "invalid", "weighInGiven");
		await give(weighIn.weighIn, owner, theo);
		assert.equal((await saved())[0]!.person, theo, "who sees whose it is may change it");
	});

	it("can't be somebody who is gone, or of a weigh-in that is", async () => {
		const nora = await add(NORA);
		const { weighIn } = await weighed(62.2);
		await byAnne((ref, ctx) => ref.removePerson!({ person: nora }, ctx));
		await refused(give(weighIn.weighIn, null, nora), "invalid", "personGone");
		await remove(weighIn.weighIn, null);
		await refused(give(weighIn.weighIn, null, await add(THEO)), "invalid", "weighInGone");
	});

	it("is asked for the latest first, saying how many more", async () => {
		await weighed(62.2, 3 * MINUTE);
		await weighed(83.9, 2 * MINUTE);
		await weighed(12.5, MINUTE);
		await byAnne(async (ref, ctx) => {
			await until(ref.asked!, ({ more }) => more === 2, within("three asked", ctx));
			assert.equal(ref.asked!.value.weighIn?.weight, 125);
			await ref.deleteWeighIn!({ weighIn: ref.asked!.value.weighIn!.weighIn, was: null }, ctx);
			await until(ref.asked!, ({ more }) => more === 1, within("two asked", ctx));
			assert.equal(ref.asked!.value.weighIn?.weight, 839);
		});
	});
});

describe("a deleted weigh-in", () => {
	it("doesn't come back, whatever comes again or late", async () => {
		const both = [heard(1000, { time: 100, weightKg: 62.2, ohm: 500 }), heard(0, { time: 100, ohm: 450 })];
		await post(both[0]!);
		await remove((await saved())[0]!.weighIn.weighIn, null);
		await post(both[1]!);
		await post(...both);
		await byAnne((ref, ctx) => ref.setKey!({ key: ANNES.key }, ctx));
		assert.deepEqual(await saved(), []);
		assert.equal((await weighed(62.3)).weighIn.weight, 623, "the next one counts");
	});

	it("leaves nothing of what it measured", async () => {
		const { weighIn } = await weighed(62.2);
		await remove(weighIn.weighIn, null);
		await refused(remove(weighIn.weighIn, null), "invalid", "weighInGone");
	});

	it("goes with its person, and doesn't come back either", async () => {
		const [nora, theo] = [await known(NORA, 62.2), await known(THEO, 83.9)];
		const last = heard(0, { time: 100, weightKg: 62.5, ohm: 500 });
		await post(last);
		await byAnne((ref, ctx) => ref.removePerson!({ person: nora }, ctx));
		await post(last);
		assert.deepEqual(
			(await saved()).map(({ person, weighIn }) => [person, weighIn.weight]),
			[[theo, 839]],
		);
	});
});

describe("people", () => {
	const people = () =>
		byAnne(async (ref, ctx) => {
			(await ref.people!.watch(ctx)).start(async () => {});
			await until(ref.people!, ({ rows }) => rows.length > 0, within("people", ctx));
			return ref.people!.value.rows;
		});

	it("are in the order they were added, each in another color", async () => {
		await add({ ...NORA, name: "  Zoe " });
		await add(THEO);
		const [zoe, theo] = await people();
		assert.deepEqual([zoe?.name, theo?.name, zoe?.heightCm], ["Zoe", "Theo", 168]);
		assert.notEqual(zoe?.color, theo?.color);
	});

	it("keep what two change at once", async () => {
		const nora = await add(NORA);
		const bert = await s.someone("Bert", "participant");
		await Promise.all([
			byAnne((ref, ctx) => ref.changePerson!({ person: nora, change: { heightCm: 169.5 } }, ctx)),
			byAnne((ref, ctx) => ref.changePerson!({ person: nora, change: { name: "Nora B" } }, ctx), bert),
		]);
		const { name, heightCm, sex, bornOn } = (await people())[0]!;
		assert.deepEqual({ name, heightCm, sex, bornOn }, { ...NORA, name: "Nora B", heightCm: 169.5 });
	});

	it("have a name, a date and a possible height", async () => {
		for (const wrong of [{ name: " " }, { bornOn: "12.4.1986" }, { heightCm: 1.68 }])
			await assert.rejects(add({ ...NORA, ...wrong }));
	});
});

describe("a person's history", () => {
	type Asked = Static<typeof AskedRange>;

	const history = (person: PersonId, range: Asked, who: PagePerson = s.anne) =>
		s.t.host.root(
			async (ctx) => {
				const ref = await ctx.get(History, { workspace: s.pi, scale, person, range });
				(await ref.weights.watch(ctx)).start(async () => {});
				(await ref.weighIns.watch(ctx)).start(async () => {});
				await until(ref.weighIns, () => true, within("the history", ctx));
				assert.deepEqual(
					ref.weights.value.rows,
					ref.weighIns.value.rows.map(({ at, weight }) => ({ at, weight })),
				);
				return { range: ref.range.value, weights: ref.weights.value.rows.map(({ weight }) => weight) };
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
			const family = await ctx.get(FamilyStore, {});
			await family.take({ scale, heard: heardThen }, ctx);
			for (const { weighIn, person: was } of (await family.weighIns.newest.page({ scale }, 100, ctx)).items)
				if (was !== person) await family.give({ scale, weighIn: weighIn.weighIn, was, person }, ctx);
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
		scale = await s.newScale();
		assert.equal((await history(await with_(200, 30, 0), "first")).range, "year");
		scale = await s.newScale();
		assert.equal((await history(await with_(), "first")).range, "quarter");
	});

	it("follows a new weigh-in", async () => {
		const nora = await known(NORA, 62.2);
		await s.t.host.root(
			async (ctx) => {
				const ref = await ctx.get(History, { workspace: s.pi, scale, person: nora, range: "first" });
				(await ref.weights.watch(ctx)).start(async () => {});
				await until(ref.weights, ({ rows }) => rows.length === 1, within("the first", ctx));
				await weighed(62.6);
				await until(ref.weights, ({ rows }) => rows.length === 2, within("the second", ctx));
			},
			context,
			{ principal: s.anne },
		);
	});

	it("is for whoever may read the scale, and nobody else", async () => {
		const nora = await known(NORA, 62.2);
		assert.deepEqual((await history(nora, "first", await s.someone("Vera", "viewer"))).weights, [622]);
		await assert.rejects(history(nora, "first", await stranger(s.t, { name: "Stranger" }, context)));
	});
});
