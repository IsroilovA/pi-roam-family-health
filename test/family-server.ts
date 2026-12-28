// A family on a real Pi, for the tests of what the server does: people with a role, the family as one of them holds it,
// and a board that posts to it.
import {
	type Ctx,
	BACKGROUND_CONTEXT as context,
	type PiRoamPrincipal,
	type Reference,
	until,
	type WorkspaceId,
} from "@earendil-works/pi-roam/v1";
import { FileVaultKind } from "@earendil-works/pi-roam/v1/secrets";
import { makeThing, OneThing, Things } from "@earendil-works/pi-roam/v1/server";
import {
	type PagePerson,
	person,
	type TestServer,
	type TestServerOptions,
	testServer,
	within,
} from "@earendil-works/pi-roam/v1/testing";
import { type FamilyId, FamilyKind } from "../family/family.ts";
import { healthPlugin } from "../plugin.ts";
import { PACKETS_PATH } from "../scale/route.ts";
import server from "../server.ts";
import { ANNES } from "./real-packets.ts";

export type FamilyRef = Reference<typeof FamilyKind.contract>;
export type Role = "viewer" | "participant" | "editor" | "admin";

export type FamilyServer = {
	readonly t: TestServer;
	readonly pi: WorkspaceId;
	/** Who makes the families. */
	readonly anne: PagePerson;
	someone(name: string, role?: Role): Promise<PagePerson>;
	newFamily(): Promise<FamilyId>;
	holding<T>(
		who: PagePerson,
		family: FamilyId,
		fn: (ref: FamilyRef, ctx: Ctx<PiRoamPrincipal>) => Promise<T>,
	): Promise<T>;
	/** As the board would. Answers the status. */
	post(secret: string | undefined, body: unknown, path?: string): Promise<number>;
};

/** `beside`: a test's own facets, loaded with the plugin's. */
export async function familyServer(beside: NonNullable<TestServerOptions["facets"]> = []): Promise<FamilyServer> {
	const t = await testServer({ facets: [{ name: healthPlugin.name, facet: server }, ...beside] }, context);
	const pi = await piOf(t);
	const anne = await person(t, { name: "Anne", in: [pi] }, context);
	return {
		t,
		pi,
		anne,
		someone: (name, role) => person(t, { name, in: [pi], ...(role === undefined ? {} : { role }) }, context),
		newFamily: () =>
			t.host.root(async (ctx) => {
				const by = { kind: "person", person: anne.person } as const;
				const things = await ctx.get(Things, {});
				return (await makeThing(things, FamilyKind, { workspace: pi, name: "Bathroom", input: {}, by }, ctx)).thing;
			}, context),
		holding: (who, family, fn) =>
			t.host.root(
				async (ctx) => fn(await ctx.get(FamilyKind.contract, { workspace: pi, thing: family }), ctx),
				context,
				{ principal: who },
			),
		post: async (secret, body, path = PACKETS_PATH) => {
			const response = await fetch(`http://127.0.0.1:${t.port}${path}`, {
				method: "POST",
				headers: secret === undefined ? {} : { "x-board-secret": secret },
				body: typeof body === "string" ? body : JSON.stringify(body),
			});
			return response.status;
		},
	};
}

/** Pi's own workspace, once Pi's vault is there: it is made as Pi starts, a moment later than the rest. */
export const piOf = (t: TestServer): Promise<WorkspaceId> =>
	t.host.root(async (ctx) => {
		const vault = await ctx.get(OneThing, { kind: FileVaultKind.name });
		await until(vault.thing, (thing) => thing !== "", within("the vault", ctx));
		return (await ctx.get(Things, {})).pi({}, ctx);
	}, context);

/** A packet as the board posts it, heard `age` milliseconds ago. */
export const packet = (data: string, { address } = ANNES, age = 0) => ({ address, data, rssi: -60, age });
