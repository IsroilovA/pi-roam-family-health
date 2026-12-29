// The family's people on a real Pi: who they are, which Pi account each is, and what of that is Pi's own.
import assert from "node:assert/strict";
import { after, before, beforeEach, describe, it } from "node:test";
import {
	AllPeople,
	BACKGROUND_CONTEXT as context,
	epochOf,
	Person as PisPerson,
	until,
	withTicks,
} from "@earendil-works/pi-roam/v1";
import {
	owner,
	type PagePerson,
	person as pisPerson,
	refused,
	thingsStore,
	within,
} from "@earendil-works/pi-roam/v1/testing";
import type { FamilyId } from "../family/family.ts";
import { FamilyStore } from "../family/store.ts";
import type { NewPerson, Person, PersonId } from "../people/person.ts";
import { type FamilyServer, familyServer, type Role } from "./family-server.ts";

let s: FamilyServer;
let family: FamilyId;
let bert: PagePerson;
let leo: PagePerson;

before(async () => {
	s = await familyServer();
	bert = await s.someone("Bert", "participant");
	leo = await s.someone("Leo", "viewer");
});
after(() => s?.t.close(context));

beforeEach(async () => {
	family = await s.newFamily();
});

const as = <T>(who: PagePerson, fn: Parameters<typeof s.holding<T>>[2]) => s.holding(who, family, fn);

const DETAILS = { sex: "female", bornOn: "1986-04-12", heightCm: 168 } as const;
const nameless = (name: string): NewPerson => ({ who: { kind: "name", name }, ...DETAILS });
const withAccount = ({ person: account }: PagePerson): NewPerson => ({ who: { kind: "account", account }, ...DETAILS });

const add = (person: NewPerson, who = bert) => as(who, (ref, ctx) => ref.addPerson!(person, ctx));
const people = (wanted: (people: readonly Person[]) => boolean = () => true) =>
	as(bert, async (ref, ctx) => {
		await until(ref.people!, wanted, within("people", ctx));
		return ref.people!.value;
	});
const one = async (person: PersonId) => (await people()).find((one) => one.person === person)!;

type Move = { was?: PagePerson | null; to: PagePerson | null; from?: PersonId | null };
const connect = (person: PersonId, { was = null, to, from = null }: Move, who = bert) =>
	as(who, (ref, ctx) =>
		ref.connectPerson!({ person, was: was?.person ?? null, account: to?.person ?? null, from }, ctx),
	);

const setRole = async ({ person }: PagePerson, role: Role | "none") => {
	const by = { kind: "person", person: s.anne.person } as const;
	const party = { kind: "person", person } as const;
	await (await thingsStore(s.t.host, context)).setRole({ workspace: s.pi, party, role, source: by, by }, context);
};

describe("a person", () => {
	it("is in the order they were added, each in another color", async () => {
		await add(nameless("  Zoe "));
		await add(nameless("Theo"));
		const [zoe, theo] = await people();
		assert.deepEqual([zoe?.name, theo?.name, zoe?.heightCm, zoe?.account], ["Zoe", "Theo", 168, null]);
		assert.notEqual(zoe?.color, theo?.color);
	});

	it("has the color they chose, which another may have too, and changes it alone", async () => {
		const zoe = await add({ ...nameless("Zoe"), color: 5 });
		const theo = await add({ ...nameless("Theo"), color: 5 });
		assert.deepEqual([(await one(zoe)).color, (await one(theo)).color], [5, 5]);
		const before = await one(theo);
		await as(bert, (ref, ctx) => ref.changePerson!({ person: theo, change: { color: 7 } }, ctx));
		assert.deepEqual(await one(theo), { ...before, color: 7 });
		assert.equal((await one(await add(nameless("Mia")))).color, 1, "who chose none gets a free one");
		for (const color of [0, 9, 1.5])
			await assert.rejects(as(bert, (ref, ctx) => ref.changePerson!({ person: theo, change: { color } }, ctx)));
	});

	it("keeps what two change at once", async () => {
		const nora = await add(nameless("Nora"));
		await Promise.all([
			as(bert, (ref, ctx) => ref.changePerson!({ person: nora, change: { heightCm: 169.5 } }, ctx)),
			as(s.anne, (ref, ctx) => ref.changePerson!({ person: nora, change: { name: "Nora B" } }, ctx)),
		]);
		const { name, heightCm, sex, bornOn } = await one(nora);
		assert.deepEqual({ name, heightCm, sex, bornOn }, { ...DETAILS, name: "Nora B", heightCm: 169.5 });
	});

	it("has a name, a date and a possible height", async () => {
		for (const wrong of [{ who: { kind: "name", name: " " } }, { bornOn: "12.4.1986" }, { heightCm: 1.68 }])
			await assert.rejects(add({ ...nameless("Nora"), ...wrong } as NewPerson));
	});
});

describe("their Pi account", () => {
	it("gives them its name, also once that changes", async () => {
		const kim = await s.someone("Kim", "viewer");
		const person = await add(withAccount(kim));
		assert.deepEqual([(await one(person)).name, (await one(person)).account], ["Kim", kim.person]);
		await s.t.host.root(
			async (ctx) => {
				const own = withTicks(await ctx.get(PisPerson, { person: kim.person }), "rename");
				await own!.renamePerson({ name: "Kimberly" }, ctx);
			},
			context,
			{ principal: kim },
		);
		await people((all) => all.some(({ name }) => name === "Kimberly"));
	});

	it("can be made, changed and undone at any time, and who they are and their history stay", async () => {
		const mia = await add(nameless("Mia"));
		const at = epochOf(Date.now() - 1000);
		await s.t.host.root(async (ctx) => {
			const measurement = { kind: "weight", scaleTime: at, slot: 1, weight: 342, pulse: null, z50: null } as const;
			await (await ctx.get(FamilyStore, {})).take({ family, heard: [{ heardAt: at, measurement }] }, ctx);
		}, context);
		const before = await one(mia);
		await connect(mia, { to: leo });
		assert.deepEqual(await one(mia), { ...before, account: leo.person, name: "Leo" });
		await connect(mia, { was: leo, to: bert });
		assert.equal((await one(mia)).name, "Bert");
		await connect(mia, { was: bert, to: null });
		assert.deepEqual(await one(mia), before);
		await as(bert, async (ref, ctx) => {
			await until(ref.latest!, (latest) => latest?.person === mia, within("their weigh-in", ctx));
		});
	});

	it("is at most one person's: it moves from the one to the other at once", async () => {
		const [papa, mia] = [await add(nameless("Papa")), await add(nameless("Mia"))];
		await connect(papa, { to: leo });
		await refused(add(withAccount(leo)), "invalid", "accountTaken");
		await refused(connect(mia, { to: leo }), "invalid", "accountChanged");
		assert.equal((await one(mia)).account, null);
		await connect(mia, { to: leo, from: papa });
		assert.deepEqual([(await one(papa)).account, (await one(papa)).name], [null, "Papa"]);
		assert.equal((await one(mia)).account, leo.person);
	});

	it("isn't changed under someone who saw it otherwise", async () => {
		const [papa, mia] = [await add(nameless("Papa")), await add(nameless("Mia"))];
		const said = await Promise.allSettled([connect(papa, { to: leo }), connect(mia, { to: leo }, s.anne)]);
		assert.deepEqual(said.map(({ status }) => status).toSorted(), ["fulfilled", "rejected"]);
		const [holder, other] = said[0]!.status === "fulfilled" ? [papa, mia] : [mia, papa];
		await refused(connect(holder, { to: bert }), "invalid", "accountChanged");
		// Moved meanwhile: who still thinks that the first has it is told.
		await connect(other, { to: leo, from: holder });
		const third = await add(nameless("Zoe"));
		await refused(connect(third, { to: leo, from: holder }), "invalid", "accountChanged");
		assert.deepEqual(
			(await people()).map(({ account }) => account).filter((account) => account !== null),
			[leo.person],
		);
	});

	it("must be one that may open the family", async () => {
		const stranger = await pisPerson(s.t, { name: "Stranger" }, context);
		await refused(add(withAccount(stranger)), "invalid", "noAccess");
		await refused(connect(await add(nameless("Mia")), { to: stranger }), "invalid", "noAccess");
	});

	it("leaves who they were when it may no longer open the family, or is gone from Pi", async () => {
		const zoe = await s.someone("Zoe", "viewer");
		const person = await add(withAccount(zoe));
		await as(bert, (ref, ctx) => ref.changePerson!({ person, change: { heightCm: 171 } }, ctx));
		await setRole(zoe, "none");
		assert.deepEqual([(await one(person)).name, (await one(person)).account], ["Zoe", zoe.person]);
		await s.t.host.root(
			async (ctx) => (await ctx.get(AllPeople, {})).removePerson({ person: zoe.person }, ctx),
			context,
			{ principal: await owner(s.t, context) },
		);
		const { name, heightCm } = await one(person);
		assert.deepEqual([name, heightCm], ["Zoe", 171]);
	});
});

describe("the accounts to choose among", () => {
	const offered = (who: PagePerson) =>
		as(who, async (ref, ctx) => (await ref.accounts!({}, ctx)).map(({ name }) => name));

	it("are those that may open the family, for whoever manages its people", async () => {
		await pisPerson(s.t, { name: "Stranger" }, context);
		const names = await offered(bert);
		assert.deepEqual(
			names,
			names.toSorted((a, b) => a.localeCompare(b)),
		);
		for (const name of ["Anne", "Bert", "Leo"]) assert.ok(names.includes(name), name);
		assert.ok(!names.includes("Stranger"));
		await assert.rejects(offered(leo), "a Viewer manages nobody");
	});

	it("has whoever was let in since", async () => {
		const late = await pisPerson(s.t, { name: "Late" }, context);
		assert.ok(!(await offered(bert)).includes("Late"));
		await setRole(late, "viewer");
		assert.ok((await offered(bert)).includes("Late"));
		await setRole(late, "none");
		assert.ok(!(await offered(bert)).includes("Late"));
	});
});
