// The family's tools as a session's agents have them: through a real worker, a script a case. Where they are, who may
// what, and that nothing else of a family can be reached from there.
import assert from "node:assert/strict";
import { tmpdir } from "node:os";
import { after, afterEach, before, beforeEach, describe, it } from "node:test";
import {
	type Contract,
	type Ctx,
	BACKGROUND_CONTEXT as context,
	epochNow,
	epochOf,
	type PiRoamPrincipal,
	type ThingKind,
	until,
	Workspace,
	type WorkspaceId,
} from "@earendil-works/pi-roam/v1";
import { Project } from "@earendil-works/pi-roam/v1/coding";
import { makeThing, makeWorkspace, OneThing, Things } from "@earendil-works/pi-roam/v1/server";
import {
	owner,
	type PagePerson,
	person as someone,
	TEST_MODEL_PROVIDER,
	type TestHarness,
	type TestServer,
	testHarness,
	testServer,
	within,
} from "@earendil-works/pi-roam/v1/testing";
import { fauxAssistantMessage, fauxText, fauxToolCall } from "@earendil-works/pi-roam/v1/worker";
import { familyFor } from "../agents/at-family.ts";
import { bodyValues } from "../agents/body-values.ts";
import type { Estimate } from "../agents/estimate.ts";
import type { HistoryAnswer } from "../agents/history.ts";
import type { Overview } from "../agents/overview.ts";
import { HEALTH_TOOLS, type HealthTool, HealthToolsKind } from "../agents/tools-kind.ts";
import { bodyOf } from "../body/values.ts";
import { type FamilyId, FamilyKind } from "../family/family.ts";
import { FamilyStore } from "../family/store.ts";
import type { PersonId } from "../people/person.ts";
import type { HeardMeasurement } from "../scale/packet.ts";
import { History } from "../weigh-ins/history.ts";
import { addMade, FAMILY } from "./made-family.ts";
import { pluginCopy } from "./plugin-copy.ts";

const PLUGIN = pluginCopy();

/** As a rented server is: nothing may go by its own time zone. */
process.env.TZ = "UTC";

const SPACE = "aisroilov__health";
const TOOLS = `tools.${SPACE}__tools__`;

let t: TestServer;
let pi: WorkspaceId;
let anne: PagePerson;
let h: TestHarness;
let family: FamilyId;
let people: ReadonlyMap<string, PersonId>;

before(async () => {
	t = await testServer({ plugins: [PLUGIN, TEST_MODEL_PROVIDER] }, context);
	pi = await asServer(async (ctx) => (await ctx.get(Things, {})).pi({}, ctx));
	anne = await owner(t, context);
});
after(() => t?.close(context));

beforeEach(async () => {
	h = await testHarness(t, { plugins: [PLUGIN] }, context);
	family = await newFamily(pi);
	people = await addMade(t.host, family, FAMILY);
	await h.held(family, () => true, context);
});
afterEach(async () => {
	await h.close(context);
	await remove(family);
	assert.deepEqual(h.errors, []);
});

const asServer = <T>(fn: (ctx: Ctx<PiRoamPrincipal>) => Promise<T>) => t.host.root(fn, context);
const asAnne = <T>(fn: (ctx: Ctx<PiRoamPrincipal>) => Promise<T>) => t.host.root(fn, context, { principal: anne });
const asAgents = <T>(fn: (ctx: Ctx<PiRoamPrincipal>) => Promise<T>) => h.host.root(fn, context);

const made = <I>(Kind: ThingKind<Contract, I>, workspace: WorkspaceId, input: I) =>
	asServer(async (ctx) => {
		const by = { kind: "person", person: anne.person } as const;
		return (await makeThing(await ctx.get(Things, {}), Kind, { workspace, name: "Made", input, by }, ctx)).thing;
	});
const newFamily = async (workspace: WorkspaceId) => (await made(FamilyKind, workspace, {})) as FamilyId;
const remove = (thing: FamilyId) => asServer(async (ctx) => (await ctx.get(Things, {})).remove({ thing }, ctx));

/** What the model reads of the script `code`. */
const reads = async (code: string): Promise<string> => {
	h.respond([
		fauxAssistantMessage([fauxToolCall("codemode", { code })], { stopReason: "toolUse" }),
		fauxAssistantMessage([fauxText("Done.")]),
	]);
	assert.equal((await h.ask("Go on.", context)).status, "done");
	return h.results().at(-1)!.text;
};
/** What the script `code` returned. */
const run = async <T>(code: string): Promise<T> => {
	const text = await reads(code);
	assert.match(text, /^Script completed/, text);
	return JSON.parse(text.slice(text.indexOf("Output:\n") + 8)) as T;
};
const overview = () => run<Overview>(`return await ${TOOLS}family({})`);
/** The tools there are, once they are `expected`: a change reaches a worker a moment later. In the prompt they have a line. */
const areThere = async (...expected: string[]) => {
	const names = () =>
		run<string[]>(`return Object.keys(tools).flatMap((name) => name.split("${SPACE}__tools__")[1] ?? [])`);
	const sorted = expected.toSorted().join();
	while ((await names()).toSorted().join() !== sorted);
	await names();
	assert.equal(h.sections().get("codemode")?.includes(SPACE), expected.length > 0);
};
const OWN = ["make", "config", "switch"];
const ALL = [...HEALTH_TOOLS, ...OWN];

/** A weigh-in of `kg` nobody could be told of. */
const unassigned = async (kg: number, barefoot?: { readonly z50: number; readonly z250: number }) => {
	const heardAt = epochOf(epochNow() - 60_000);
	const of = { scaleTime: heardAt, slot: 1 };
	const heard: HeardMeasurement[] = [
		{ heardAt, measurement: { kind: "weight", ...of, weight: kg * 10, pulse: null, z50: barefoot?.z50 ?? null } },
	];
	if (barefoot) heard.push({ heardAt, measurement: { kind: "secondImpedance", ...of, z250: barefoot.z250 } });
	await asServer(async (ctx) => (await ctx.get(FamilyStore, {})).take({ family, heard }, ctx));
	return (await overview()).unassigned[0]!;
};
const saved = (weighIn: string) =>
	asServer(async (ctx) => {
		const { items } = await (await ctx.get(FamilyStore, {})).weighIns.newest.page({ family }, 5, ctx);
		return items.find((one) => one.weighIn === weighIn);
	});
const ownerOf = async (weighIn: string) => (await saved(weighIn))?.person;

/** What a call gets that a tool makes though it was taken away meanwhile: how many people it sees. */
const lateCall = async (tool: HealthTool) => {
	const { here } = (await h.harness(context)).objects!;
	return asAgents(async (ctx) => (await (await familyFor(tool, here, family, ctx)).overview({}, ctx)).people.length);
};

describe("the tools", () => {
	it("are documented whole in one look", async () => {
		const text = await reads(`return await api("${SPACE}__tools")`);
		assert.ok(!text.includes("…"), "past Pi's limit it shows first sentences alone");
		assert.match(text, /Only when a person says so/);
	});

	it("tell of everyone, and which one asks", async () => {
		const leo = await someone(t, { name: "Leonard", in: [pi] }, context);
		await asAnne(async (ctx) => {
			const ref = await ctx.get(FamilyKind.contract, { workspace: pi, thing: family });
			await ref.connectPerson!({ person: people.get("Leo")!, was: null, account: leo.person, from: null }, ctx);
		});
		const seen = await overview();
		assert.deepEqual(
			seen.people.map(({ name, account }) => [name, account]),
			[
				["Nora", null],
				["Theo", null],
				["Mia", null],
				["Leonard", leo.person],
			],
		);
		assert.deepEqual(
			seen.people.map(({ trend }) => trend.kind),
			["moved", "moved", "first", "back"],
		);
		assert.equal(seen.timeZone, "UTC", "no scale is set up");
	});

	it("tell days and times where the scale stands", async () => {
		await asAnne(async (ctx) => {
			const ref = await ctx.get(FamilyKind.contract, { workspace: pi, thing: family });
			await ref.setTimeZone!({ timeZone: "Asia/Tashkent" }, ctx);
		});
		const { timeZone, people } = await overview();
		assert.equal(timeZone, "Asia/Tashkent");
		assert.match(people[0]!.latest!.at, /\+05:00$/);
	});

	it("give a history to draw, and say what to do instead of a long one", async () => {
		const history = (by: string) => `return await ${TOOLS}history({ person: "${people.get("Nora")}", by: "${by}" })`;
		const answer = await run<HistoryAnswer>(history("month"));
		assert.ok(answer.rows.length > 12);
		assert.match(await reads(history("weigh-in")), /at most 100 are given: ask by: "week"/);
		assert.match(
			await reads(`return await ${TOOLS}history({ person: "nobody", by: "week" })`),
			/read the family again/,
		);
	});

	it("give a weigh-in to whom a person said, and move it", async () => {
		const { weighIn, couldBe } = await unassigned(60.5);
		assert.deepEqual(couldBe.map(({ name }) => name).toSorted(), ["Mia", "Nora"]);
		const [nora, mia] = [people.get("Nora")!, people.get("Mia")!];
		await run(`return await ${TOOLS}give({ weighIn: "${weighIn}", was: null, person: "${mia}" })`);
		assert.equal(await ownerOf(weighIn), mia);
		await run(`return await ${TOOLS}give({ weighIn: "${weighIn}", was: "${mia}", person: "${nora}" })`);
		assert.equal(await ownerOf(weighIn), nora);
	});

	it("take the first of two answers at once, and tell the other", async () => {
		const { weighIn } = await unassigned(60.5);
		const give = (name: string) =>
			`${TOOLS}give({ weighIn: "${weighIn}", was: null, person: "${people.get(name)}" })`;
		const said = await run<{ status: string; reason?: string }[]>(
			`return (await Promise.allSettled([${give("Nora")}, ${give("Mia")}])).map(({ status, reason }) => ({ status, reason: reason?.message }))`,
		);
		assert.deepEqual(said.map(({ status }) => status).toSorted(), ["fulfilled", "rejected"]);
		assert.match(said.find(({ status }) => status === "rejected")!.reason!, /someone was quicker/);
		assert.equal(await ownerOf(weighIn), people.get(said[0]!.status === "fulfilled" ? "Nora" : "Mia"));
	});
});

describe("a guest's weigh-in", () => {
	const guest = { sex: "male", age: 41, heightCm: 181 } as const;
	const estimate = (weighIn: string) =>
		run<Estimate>(`return await ${TOOLS}estimate(${JSON.stringify({ weighIn, ...guest })})`);

	it("has the body values the app shows them, and nothing of it is saved", async () => {
		const { weighIn, at, weightKg } = await unassigned(95.3, { z50: 4800, z250: 4300 });
		const [one, before] = [await saved(weighIn), await overview()];
		// As the window in the app works them out.
		const body = bodyValues([bodyOf(guest, one!)!]);
		assert.deepEqual(await estimate(weighIn), { at, weightKg, body });
		assert.deepEqual([await saved(weighIn), (await overview()).people], [one, before.people]);
	});

	it("has none in socks", async () => {
		assert.equal((await estimate((await unassigned(95.3)).weighIn)).body, null);
	});

	it("can be deleted while it is nobody's", async () => {
		const { weighIn } = await unassigned(95.3);
		const remove = `return await ${TOOLS}delete({ weighIn: "${weighIn}" })`;
		await run(`return await ${TOOLS}give({ weighIn: "${weighIn}", was: null, person: "${people.get("Theo")}" })`);
		assert.match(await reads(remove), /is somebody's: a person can delete it in the app/);
		assert.equal(await ownerOf(weighIn), people.get("Theo"));
		const other = await unassigned(12.5);
		await run(`return await ${TOOLS}delete({ weighIn: "${other.weighIn}" })`);
		assert.equal(await saved(other.weighIn), undefined);
	});

	it("stays whose it is when that is said just before", async () => {
		const { weighIn } = await unassigned(95.3);
		const said = await run<string[]>(
			`return (await Promise.allSettled([${TOOLS}give({ weighIn: "${weighIn}", was: null, person: "${people.get("Theo")}" }), ${TOOLS}delete({ weighIn: "${weighIn}" })])).map(({ status }) => status)`,
		);
		assert.deepEqual(said.toSorted(), ["fulfilled", "rejected"]);
		assert.equal(await ownerOf(weighIn), said[0] === "fulfilled" ? people.get("Theo") : undefined);
	});
});

describe("where they are", () => {
	it("is below a family's place, and nowhere else", async () => {
		await areThere(...ALL);
		await remove(family);
		await areThere();
		// The session is beside this project, not in it.
		const project = await asServer(async (ctx) => {
			const by = { kind: "person", person: anne.person } as const;
			const things = await ctx.get(Things, {});
			const input = { folder: tmpdir() };
			return (await makeWorkspace(things, Project, { workspace: pi, name: "Family", input, by }, ctx)).workspace;
		});
		const theirs = await newFamily(project);
		await areThere();
		for (const workspace of [h.workspace, project])
			await assert.rejects(asAgents((ctx) => ctx.get(FamilyKind.contract, { workspace, thing: theirs })));
	});

	it("is a Private session too: it closes to people, not to what is above", async () => {
		await asAnne(async (ctx) =>
			(await ctx.get(Workspace, { workspace: h.workspace })).setPrivate!({ private: true }, ctx),
		);
		assert.equal((await overview()).people.length, 4);
	});

	it("is asked again at each call", async () => {
		assert.equal(await lateCall("family"), 4);
		await remove(family);
		await assert.rejects(lateCall("family"), /you can reach/);
	});
});

describe("switched off", () => {
	const switches = async (tool: HealthTool | "manage", on: boolean) =>
		asAnne(async (ctx) => {
			const one = await ctx.get(OneThing, { kind: HealthToolsKind.name });
			await until(one.thing, (thing) => thing !== "", within("the switches", ctx));
			const thing = one.thing.value as never;
			await (await ctx.get(HealthToolsKind.contract, { workspace: pi, thing })).switchTool!({ tool, on }, ctx);
		});

	it("a tool is gone, a late call of it refused, and the others stay", async () => {
		await switches("history", false);
		try {
			await areThere(...ALL.filter((name) => name !== "history"));
			await assert.rejects(lateCall("history"), /history is switched off here/);
			assert.equal(await lateCall("family"), 4);
		} finally {
			await switches("history", true);
		}
		await areThere(...ALL);
	});

	it("for one place alone, and there without a trace", async () => {
		await made(HealthToolsKind, h.workspace, { disabled: [...HEALTH_TOOLS, "manage"] });
		await areThere();
	});
});

describe("a session's agents", () => {
	/** Every tick and member there is for them: a reference has no others. */
	const granted = () =>
		asAgents(async (ctx) => {
			const ref = await ctx.get(FamilyKind.contract, { workspace: h.workspace, thing: family });
			return [...ref.granted].toSorted();
		});
	const OURS = ["deleteUnassigned", "estimate", "giveWeighIn", "history", "overview", "use"];

	it("have of a family what the tools need and nothing else, as Admins too", async () => {
		assert.deepEqual(await granted(), OURS);
		await asAnne(async (ctx) =>
			(await ctx.get(Workspace, { workspace: pi })).setRole!(
				{ party: { kind: "agent", session: h.session }, role: "admin" },
				ctx,
			),
		);
		assert.deepEqual(await granted(), OURS);
	});

	it("can't open the page's history, with its impedances", async () => {
		const at = { workspace: h.workspace, family, person: people.get("Nora")!, range: "all" } as const;
		await assert.rejects(
			asAgents((ctx) => ctx.get(History, at)),
			/no access to this family/,
		);
	});

	it("can't remove or rename the family", async () => {
		for (const call of [
			`remove({ thing: "${family}", workspace: "${pi}" })`,
			`rename({ thing: "${family}", workspace: "${pi}", name: "X" })`,
		])
			assert.match(await reads(`return await tools.pi__things__workspace__${call}`), /^Script failed/);
		assert.equal((await overview()).people.length, 4);
	});
});
