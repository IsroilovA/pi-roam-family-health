// Which family the app opens, for whom.
import assert from "node:assert/strict";
import { after, before, it } from "node:test";
import { BACKGROUND_CONTEXT as context } from "@earendil-works/pi-roam/v1";
import { type PagePerson, person, thingsStore } from "@earendil-works/pi-roam/v1/testing";
import { MyFamily } from "../family/family.ts";
import { healthPlugin } from "../plugin.ts";
import { type FamilyServer, familyServer } from "./family-server.ts";

let health: FamilyServer;
before(async () => {
	health = await familyServer();
});
after(() => health.t.close(context));

const found = (who: PagePerson) =>
	health.t.host.root(async (ctx) => (await ctx.get(MyFamily, {})).find({}, ctx), context, { principal: who });

it("is the first one made of those they may open, also with no role anywhere else", async () => {
	const { pi, t } = health;
	const rosa = await person(t, { name: "Rosa" }, context);
	assert.equal(await found(rosa), null);
	const [first, second] = [await health.newFamily(), await health.newFamily()];
	const things = await thingsStore(t.host, context);
	const party = { kind: "person", person: rosa.person } as const;
	const by = { kind: "plugin", plugin: healthPlugin.name } as const;
	const source = { kind: "manual" } as const;
	await things.setRole({ workspace: pi, thing: second, party, role: "viewer", source, by }, context);
	assert.deepEqual(await found(rosa), { workspace: pi, thing: second });
	assert.deepEqual(await found(await health.someone("Theo", "viewer")), { workspace: pi, thing: first });
});
