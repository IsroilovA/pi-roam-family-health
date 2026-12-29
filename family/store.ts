// A family's people and their weigh-ins, saved. One object owns both, as each weigh-in names its person: so whom a
// weigh-in may be given to, and what goes with a person, is one transaction. It checks no caller: the things layer does.
import {
	and,
	arr,
	eq,
	type FacetHost,
	int,
	invalid,
	method,
	num,
	obj,
	opt,
	type PiRoamPrincipal,
	queries,
	query,
	type RowOf,
	type Static,
	str,
	type Tx,
	uuidv7,
} from "@earendil-works/pi-roam/v1";
import { messages } from "../messages.ts";
import {
	type AccountId,
	AccountOrNone,
	Color,
	Connection,
	Details,
	Person,
	PersonChange,
	PersonId,
	type Sex,
} from "../people/person.ts";
import { healthPlugin } from "../plugin.ts";
import { HeardMeasurement } from "../scale/packet.ts";
import { ASKED, takeMeasurement, WeighInQueries, WeighIns, weighInQueries } from "../weigh-ins/saved.ts";
import { SEEN, SeenWeighIn, WeighInId } from "../weigh-ins/weigh-in.ts";
import { FamilyId } from "./family.ts";

const OfFamily = obj({ family: FamilyId });
type OfFamily = Static<typeof OfFamily>;

export const FamilyStore = healthPlugin.local("store", {
	version: 1,
	params: {},
	members: {
		/** In the order they were added. `name` is the one given here: an account's own stands above it (`serve-people.ts`). */
		people: queries(Person, { ofFamily: OfFamily }),
		weighIns: WeighInQueries,

		/** Saves what is new in `heard`, the oldest first. The same again changes nothing. */
		take: method(obj({ family: FamilyId, heard: arr(HeardMeasurement) })),
		give: method(obj({ family: FamilyId, ...SEEN, person: PersonId })),
		deleteWeighIn: method(obj({ family: FamilyId, ...SEEN })),
		/** Refused where it is somebody's by now. */
		deleteUnassigned: method(obj({ family: FamilyId, weighIn: WeighInId })),

		/**
		 * `name`: theirs here; for an account, its name now, for a day without the account. `gets`: the weigh-in they are
		 * added for: both or neither.
		 */
		addPerson: method(
			obj({
				family: FamilyId,
				account: AccountOrNone,
				name: str(),
				details: Details,
				color: Color,
				gets: opt(SeenWeighIn),
			}),
			PersonId,
		),
		changePerson: method(obj({ family: FamilyId, person: PersonId, change: PersonChange })),
		connect: method(obj({ family: FamilyId, connection: Connection })),
		/** Their weigh-ins go too. */
		removePerson: method(obj({ family: FamilyId, person: PersonId })),
		/** Everything of a family that is gone. */
		remove: method(OfFamily),
	},
});

/** In the order of their ids, which is the one they were made in. */
const PEOPLE = {
	family: FamilyId,
	person: PersonId,
	/** `""`: none. */
	account: str<AccountId | "">(),
	name: str(),
	sex: str<Sex>(),
	bornOn: str(),
	heightCm: num(),
	color: int(),
};
const People = healthPlugin.table("people", { version: 1, columns: PEOPLE, key: ["family", "person"] });

const peopleOf = (family: FamilyId) => query(People).where((row) => eq(row.family, family));

export function serveFamilyStore(host: FacetHost<PiRoamPrincipal>): void {
	host.serve(FamilyStore, (_params, self) => {
		const people = self.table(People);
		const weighIns = self.table(WeighIns);

		const allPeople = async (tx: Tx, family: FamilyId) => {
			const all: RowOf<typeof PEOPLE>[] = [];
			for await (const row of tx.rows(people, peopleOf(family))) all.push(row);
			return all;
		};

		const checkPerson = async (tx: Tx, family: FamilyId, person: PersonId) => {
			if ((await tx.get(people, { family, person })) === undefined) throw refusal("personGone");
		};

		const checkStill = async (tx: Tx, family: FamilyId, { weighIn, was }: SeenWeighIn) => {
			const row = await tx.get(weighIns, { family, weighIn });
			if (row === undefined) throw refusal("weighInGone");
			if (row.owner !== (was ?? ASKED)) throw refusal("weighInGiven");
		};

		return {
			people: self.queries(
				people,
				{
					map: ({ family: _, account, ...person }) => ({ ...person, account: account || null }),
					reads: ["person", "account", "name", "sex", "bornOn", "heightCm", "color"],
				},
				// The key.
				{ ofFamily: ({ family }: OfFamily) => peopleOf(family) },
			),
			weighIns: weighInQueries(self, weighIns),

			take: async ({ family, heard }, ctx) => {
				// Each in a transaction of its own, as it goes by the ones before.
				for (const one of heard.toSorted((a, b) => a.heardAt - b.heardAt))
					await self.tx(async (tx) => {
						const all = await allPeople(tx, family);
						await takeMeasurement(tx, weighIns, { family, people: all.map(({ person }) => person), heard: one });
					}, ctx);
				return null;
			},
			give: ({ family, weighIn, was, person }, ctx) =>
				self.tx(async (tx) => {
					await checkStill(tx, family, { weighIn, was });
					await checkPerson(tx, family, person);
					tx.update(weighIns, { family, weighIn }, { owner: person });
					return null;
				}, ctx),
			deleteWeighIn: ({ family, weighIn, was }, ctx) =>
				self.tx(async (tx) => {
					await checkStill(tx, family, { weighIn, was });
					tx.delete(weighIns, { family, weighIn });
					return null;
				}, ctx),

			deleteUnassigned: ({ family, weighIn }, ctx) =>
				self.tx(async (tx) => {
					const row = await tx.get(weighIns, { family, weighIn });
					if (row === undefined) throw weighInGone();
					// Only agents ask for this: people have `deleteWeighIn`.
					if (row.owner !== ASKED)
						throw invalid("args", "health: this weigh-in is somebody's: a person can delete it in the app");
					tx.delete(weighIns, { family, weighIn });
					return null;
				}, ctx),

			addPerson: ({ family, account, name, details, color, gets }, ctx) =>
				self.tx(async (tx) => {
					if (account !== null && (await allPeople(tx, family)).some((one) => one.account === account))
						throw refusal("accountTaken");
					const person = uuidv7() as PersonId;
					tx.put(people, {
						family,
						person,
						account: account ?? "",
						name: name.trim(),
						...details,
						color,
					});
					if (gets !== undefined) {
						await checkStill(tx, family, gets);
						tx.update(weighIns, { family, weighIn: gets.weighIn }, { owner: person });
					}
					return person;
				}, ctx),
			changePerson: ({ family, person, change }, ctx) =>
				self.tx(async (tx) => {
					await checkPerson(tx, family, person);
					const { name } = change;
					tx.update(people, { family, person }, name === undefined ? change : { ...change, name: name.trim() });
					return null;
				}, ctx),
			connect: ({ family, connection: { person, was, account, from } }, ctx) =>
				self.tx(async (tx) => {
					const all = await allPeople(tx, family);
					const one = all.find((row) => row.person === person);
					const holder = account === null ? undefined : all.find((row) => row.account === account);
					if (one === undefined) throw refusal("personGone");
					if (one.account !== (was ?? "") || (holder?.person ?? null) !== from) throw refusal("accountChanged");
					if (from !== null) tx.update(people, { family, person: from }, { account: "" });
					tx.update(people, { family, person }, { account: account ?? "" });
					return null;
				}, ctx),
			removePerson: ({ family, person }, ctx) =>
				self.tx(async (tx) => {
					tx.delete(people, { family, person });
					tx.deleteWhere(weighIns, (row) => and(eq(row.family, family), eq(row.owner, person)));
					return null;
				}, ctx),
			remove: ({ family }, ctx) =>
				self.tx(async (tx) => {
					tx.deleteWhere(people, (row) => eq(row.family, family));
					tx.deleteWhere(weighIns, (row) => eq(row.family, family));
					return null;
				}, ctx),
		};
	});
}

/** For agents and logs; people read the message of the same name. */
const REFUSALS = {
	weighInGone: "this weigh-in is gone, deleted by someone",
	weighInGiven: "`was` isn't whose it is now, someone was quicker: read it again, and ask before you change it",
	personGone: "nobody here has this `person`: read the family again",
	accountTaken: "this account is already someone here",
	accountChanged: "someone has just changed this account: read it again",
};
const refusal = (key: keyof typeof REFUSALS) =>
	invalid("args", `health: ${REFUSALS[key]}`, { message: messages.message(key) });
export const personGone = () => refusal("personGone");
export const weighInGone = () => refusal("weighInGone");
