// People and their accounts on the server. An account's name, and who may open the family, are Pi's: both are read there,
// and not kept here.
import {
	type Ctx,
	PI_WORKSPACE,
	type PiRoamPrincipal,
	type Self,
	type Watchable,
	type WorkspaceId,
} from "@earendil-works/pi-roam/v1";
import { People, RolePersons, Things } from "@earendil-works/pi-roam/v1/server";
import type { FamilyId } from "../family/family.ts";
import { mayOpen } from "../family/may.ts";
import { FamilyStore } from "../family/store.ts";
import type { Account, AccountId, Person } from "./person.ts";

/** More than a family has. */
const MANY = 1000;

/** The people of `family` with their names as they are now: an account's own, or the one given here. */
export function peopleOf(self: Self<PiRoamPrincipal>, family: FamilyId): Watchable<Person[]> {
	const saved = self.liveQuery(self.get(FamilyStore, {}).people.ofFamily, { family }, { first: MANY });
	const names = self.liveQuery(
		self.get(People, {}).persons.ofIds,
		self.derive([saved], ([{ rows }]) => ({ persons: rows.flatMap(({ account }) => account ?? []) })),
		{ first: MANY },
	);
	return self.derive([saved, names], ([{ rows }, { rows: named }]) => rows.map((person) => withName(person, named)));
}

/** The same, read once. */
export async function peopleNow(family: FamilyId, ctx: Ctx<PiRoamPrincipal>): Promise<Person[]> {
	const saved = (await (await ctx.get(FamilyStore, {})).people.ofFamily.page({ family }, MANY, ctx)).items;
	const persons = saved.flatMap(({ account }) => account ?? []);
	const named = (await (await ctx.get(People, {})).persons.ofIds.page({ persons }, MANY, ctx)).items;
	return saved.map((person) => withName(person, named));
}

const withName = (person: Person, named: readonly { readonly person: AccountId; readonly name: string }[]): Person => ({
	...person,
	name: named.find((one) => one.person === person.account)?.name ?? person.name,
});

/** The accounts that may open `family`, by name. */
export async function accountsOf(place: { workspace: WorkspaceId; family: FamilyId }, ctx: Ctx<PiRoamPrincipal>) {
	const things = await ctx.get(Things, {});
	const people = await ctx.get(People, {});
	const { persons } = await ctx.get(RolePersons, { workspace: PI_WORKSPACE });
	const accounts = await Promise.all(
		persons.value.map(async (account): Promise<Account[]> => {
			if (!(await mayOpen(things, place, account, ctx))) return [];
			const named = await people.named({ person: account }, ctx);
			return named === null ? [] : [{ account, name: named.name }];
		}),
	);
	return accounts.flat().sort((a, b) => a.name.localeCompare(b.name));
}
