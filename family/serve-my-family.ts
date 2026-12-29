// The family the app opens for a person.
import {
	allow,
	constant,
	deny,
	type FacetHost,
	method,
	nul,
	obj,
	PI_WORKSPACE,
	type PiRoamPrincipal,
	SelectionList,
	union,
} from "@earendil-works/pi-roam/v1";
import { Things } from "@earendil-works/pi-roam/v1/server";
import { AccountId } from "../people/person.ts";
import { healthPlugin } from "../plugin.ts";
import { Families, type FamilyId, FamilyPlace, MyFamily } from "./family.ts";
import { mayOpen } from "./may.ts";

/** The server's own, as it alone may list every family. */
const FirstFamily = healthPlugin.local("first-family", {
	version: 1,
	params: {},
	members: { of: method(obj({ account: AccountId }), union([FamilyPlace, nul()])) },
});

export function serveMyFamily(host: FacetHost<PiRoamPrincipal>): void {
	host.serve(FirstFamily, (_params, self) => {
		const things = self.get(Things, {});
		const families = self.get(SelectionList, {
			screen: FirstFamily.name,
			selection: Families.name,
			workspace: PI_WORKSPACE,
		});
		return {
			of: async ({ account }, ctx) => {
				// It has rows only while it is followed.
				const followed = await families.list.watch(ctx);
				const { rows } = followed.value;
				await followed.stop();
				for (const { parent: workspace, row } of rows) {
					// Cast: `Families` lists nothing else.
					const thing = row as FamilyId;
					if (await mayOpen(things, { workspace, family: thing }, account, ctx)) return { workspace, thing };
				}
				return null;
			},
		};
	});
	host.serve(
		MyFamily,
		(_params, principal, _admitted, self) => {
			const first = self.get(FirstFamily, {});
			return {
				find: async (_args, ctx) =>
					principal.kind === "person" ? first.of({ account: principal.person }, ctx) : null,
			};
		},
		{
			admit: (_params, { kind }) =>
				constant(kind === "person" ? allow({}) : deny("health: a family is found for a person")),
		},
	);
}
