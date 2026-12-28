// People and their accounts on the server. An account's name, and who may open the family, are Pi's: both are read there,
// live, and not kept here.
import {
	type FacetHost,
	PI_WORKSPACE,
	type PiRoamPrincipal,
	type Self,
	type Watchable,
} from "@earendil-works/pi-roam/v1";
import { People, RolePersons, Things } from "@earendil-works/pi-roam/v1/server";
import type { FamilyId } from "../family/family.ts";
import { admitWith, mayOpen } from "../family/may.ts";
import { FamilyStore } from "../family/store.ts";
import { Accounts } from "./accounts.ts";
import type { AccountId, Person } from "./person.ts";

/** More than a family or its Pi has. */
const MANY = 1000;

export function serveAccounts(host: FacetHost<PiRoamPrincipal>): void {
	host.serve(
		Accounts,
		({ workspace, family }, _principal, _admitted, self) => {
			const things = self.get(Things, {});
			const { persons } = self.get(RolePersons, { workspace: PI_WORKSPACE });
			const allowed = self.writable<AccountId[] | null>(null);
			self.on(persons, async ({ value }, ctx) => {
				const may = await Promise.all(value.map((account) => mayOpen(things, { workspace, family }, account, ctx)));
				allowed.set(value.filter((_, i) => may[i]));
			});
			const names = namesOf(
				self,
				self.derive([allowed], ([now]) => now ?? []),
			);
			return {
				// Their names come a moment after who they are.
				accounts: self.derive([allowed, names], ([now, { rows }]) =>
					now === null || (now.length > 0 && rows.length === 0)
						? null
						: rows
								.filter(({ person }) => now.includes(person))
								.map(({ person, name }) => ({ account: person, name }))
								.sort((a, b) => a.name.localeCompare(b.name)),
				),
			};
		},
		{ admit: admitWith("correct") },
	);
}

const namesOf = (self: Self<PiRoamPrincipal>, persons: Watchable<AccountId[]>) =>
	self.liveQuery(
		self.get(People, {}).persons.ofIds,
		self.derive([persons], ([now]) => ({ persons: now })),
		{ first: MANY },
	);

/** The people of `family` with their names as they are now: an account's own, or the one given here. */
export function peopleOf(self: Self<PiRoamPrincipal>, family: FamilyId): Watchable<Person[]> {
	const saved = self.liveQuery(self.get(FamilyStore, {}).people.ofFamily, { family }, { first: MANY });
	const names = namesOf(
		self,
		self.derive([saved], ([{ rows }]) => rows.flatMap(({ account }) => account ?? [])),
	);
	return self.derive([saved, names], ([{ rows }, { rows: named }]) =>
		rows.map((person) => ({
			...person,
			name: named.find((one) => one.person === person.account)?.name ?? person.name,
		})),
	);
}
