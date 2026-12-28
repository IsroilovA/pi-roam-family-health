// A family's people and their weigh-ins, saved. One object owns both, as each weigh-in names its person: so whom a
// weigh-in may be given to, and what goes with a person, is one transaction. It checks no caller: the things layer does.
import {
	and,
	arr,
	EpochMs,
	eq,
	type FacetHost,
	gte,
	int,
	invalid,
	lt,
	method,
	num,
	obj,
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
	Connection,
	Details,
	freeColor,
	Person,
	PersonChange,
	PersonId,
	type Sex,
} from "../people/person.ts";
import { healthPlugin } from "../plugin.ts";
import { HeardMeasurement } from "../scale/packet.ts";
import { type Known, matched } from "../weigh-ins/matching.ts";
import { OwnedWeighIn, WeighIn, WeighInId, Weight, Whose } from "../weigh-ins/weigh-in.ts";
import { FamilyId } from "./family.ts";

const OfFamily = obj({ family: FamilyId });
type OfFamily = Static<typeof OfFamily>;
const OfPerson = obj({ family: FamilyId, person: PersonId });
type OfPerson = Static<typeof OfPerson>;
const AtTime = obj({ family: FamilyId, person: PersonId, at: EpochMs });
type AtTime = Static<typeof AtTime>;

export const FamilyStore = healthPlugin.local("store", {
	version: 1,
	params: {},
	members: {
		/** In the order they were added. `name` is the one given here: an account's own stands above it (`serve-people.ts`). */
		people: queries(Person, { ofFamily: OfFamily }),
		weighIns: queries(OwnedWeighIn, {
			/** Every one, the latest first. */
			newest: OfFamily,
			/** A person's, the latest first. */
			newestOf: OfPerson,
			/** A person's before `at`, the latest first. */
			before: AtTime,
		}),
		/** Those people have still to say the person of, the latest first. */
		asked: queries(WeighIn, { ofFamily: OfFamily }),
		/** A person's since `at`, the oldest first. */
		weighInsSince: queries(WeighIn, { of: AtTime }),
		weightsSince: queries(Weight, { of: AtTime }),

		/** Saves what is new in `heard`, the oldest first. The same again changes nothing. */
		take: method(obj({ family: FamilyId, heard: arr(HeardMeasurement) })),
		/** `was`: whose it was for whoever says so. If someone else has said something meanwhile, that stands. */
		give: method(obj({ family: FamilyId, weighIn: WeighInId, was: Whose, person: PersonId })),
		deleteWeighIn: method(obj({ family: FamilyId, weighIn: WeighInId, was: Whose })),

		/** `name`: theirs here; for an account, its name now, for a day without the account. */
		addPerson: method(obj({ family: FamilyId, account: AccountOrNone, name: str(), details: Details }), PersonId),
		changePerson: method(obj({ family: FamilyId, person: PersonId, change: PersonChange })),
		connect: method(obj({ family: FamilyId, connection: Connection })),
		/** Their weigh-ins go too. */
		removePerson: method(OfPerson),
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

/** Nobody has said yet whose it is. */
const ASKED = "asked";
type Owner = PersonId | typeof ASKED;

/** Every number is as the scale sent it, 0 for what it couldn't measure. */
const COLUMNS = {
	family: FamilyId,
	weighIn: WeighInId,
	owner: str<Owner>(),
	at: EpochMs,
	/** The scale's own number for the person. */
	slot: int(),
	weight: int(),
	pulse: int(),
	z50: int(),
	z250: int(),
};
type Row = RowOf<typeof COLUMNS>;

const WeighIns = healthPlugin.table("weigh-ins", {
	version: 1,
	columns: COLUMNS,
	key: ["family", "weighIn"],
	indexes: {
		by_time: ["family", "at", "weighIn"],
		by_owner: ["family", "owner", "at", "weighIn"],
	},
});

const peopleOf = (family: FamilyId) => query(People).where((row) => eq(row.family, family));
/** by_owner */
const ownedBy = (family: FamilyId, owner: Owner) =>
	query(WeighIns).where((row) => and(eq(row.family, family), eq(row.owner, owner)));
const latestFirst = (family: FamilyId, owner: Owner) => ownedBy(family, owner).orderBy((row) => row.at, "desc");
const before = ({ family, person, at }: AtTime) => latestFirst(family, person).where((row) => lt(row.at, at));
const since = ({ family, person, at }: AtTime) =>
	ownedBy(family, person)
		.where((row) => gte(row.at, at))
		.orderBy((row) => row.at);

export function serveFamilyStore(host: FacetHost<PiRoamPrincipal>): void {
	host.serve(FamilyStore, (_params, self) => {
		const people = self.table(People);
		const weighIns = self.table(WeighIns);

		const allPeople = async (tx: Tx, family: FamilyId) => {
			const all: RowOf<typeof PEOPLE>[] = [];
			for await (const row of tx.rows(people, peopleOf(family))) all.push(row);
			return all;
		};

		const takeOne = async (tx: Tx, family: FamilyId, { measurement, heardAt: at }: HeardMeasurement) => {
			if (measurement.kind === "steppedOff") return;
			// Cast: this is where a weigh-in gets its id.
			const weighIn = measurement.scaleTime as number as WeighInId;
			const row = await tx.get(weighIns, { family, weighIn });
			if (measurement.kind === "secondImpedance") {
				if (row?.z250 === 0) tx.update(weighIns, { family, weighIn }, { z250: measurement.z250 });
				return;
			}
			if (row !== undefined) return;
			const { slot, weight } = measurement;
			const known: Known[] = [];
			for (const { person } of await allPeople(tx, family)) {
				const [last] = (await tx.page(weighIns, before({ family, person, at }), 1)).items;
				known.push({ person, last: last?.weight });
			}
			const measured = { weight, pulse: measurement.pulse ?? 0, z50: measurement.z50 ?? 0, z250: 0 };
			tx.put(weighIns, { family, weighIn, owner: matched(known, weight) ?? ASKED, at, slot, ...measured });
		};

		/** Refused unless the weigh-in is still whose it `was`: it is gone, or somebody else was quicker. */
		const checkStill = async (tx: Tx, family: FamilyId, weighIn: WeighInId, was: PersonId | null) => {
			const row = await tx.get(weighIns, { family, weighIn });
			if (row === undefined) throw refusal("weighInGone");
			if (row.owner !== (was ?? ASKED)) throw refusal("weighInGiven");
		};

		return {
			people: self.queries(
				people,
				{
					map: ({ person, account, name, sex, bornOn, heightCm, color }) => ({
						person,
						account: account || null,
						name,
						sex,
						bornOn,
						heightCm,
						color,
					}),
					reads: ["person", "account", "name", "sex", "bornOn", "heightCm", "color"],
				},
				// The key.
				{ ofFamily: ({ family }: OfFamily) => peopleOf(family) },
			),
			weighIns: self.queries(
				weighIns,
				{
					map: (row) => ({ weighIn: weighInOf(row), person: row.owner === ASKED ? null : row.owner }),
					reads: [...SHOWN, "owner"],
				},
				{
					// by_time
					newest: ({ family }: OfFamily) =>
						query(WeighIns)
							.where((row) => eq(row.family, family))
							.orderBy((row) => row.at, "desc"),
					// by_owner, both
					newestOf: ({ family, person }: OfPerson) => latestFirst(family, person),
					before,
				},
			),
			asked: self.queries(
				weighIns,
				{ map: weighInOf, reads: SHOWN },
				{ ofFamily: ({ family }: OfFamily) => latestFirst(family, ASKED) },
			),
			weighInsSince: self.queries(weighIns, { map: weighInOf, reads: SHOWN }, { of: since }),
			weightsSince: self.queries(
				weighIns,
				{ map: ({ at, weight }) => ({ at, weight }), reads: ["at", "weight"] },
				{ of: since },
			),

			take: async ({ family, heard }, ctx) => {
				// Each in a transaction of its own, as it goes by the ones before.
				for (const one of heard.toSorted((a, b) => a.heardAt - b.heardAt))
					await self.tx((tx) => takeOne(tx, family, one), ctx);
				return null;
			},
			give: ({ family, weighIn, was, person }, ctx) =>
				self.tx(async (tx) => {
					await checkStill(tx, family, weighIn, was);
					if ((await tx.get(people, { family, person })) === undefined) throw refusal("personGone");
					tx.update(weighIns, { family, weighIn }, { owner: person });
					return null;
				}, ctx),
			deleteWeighIn: ({ family, weighIn, was }, ctx) =>
				self.tx(async (tx) => {
					await checkStill(tx, family, weighIn, was);
					tx.delete(weighIns, { family, weighIn });
					return null;
				}, ctx),

			addPerson: ({ family, account, name, details }, ctx) =>
				self.tx(async (tx) => {
					const all = await allPeople(tx, family);
					if (account !== null && all.some((one) => one.account === account)) throw refusal("accountTaken");
					const person = uuidv7() as PersonId;
					const color = freeColor(all.map((one) => one.color));
					tx.put(people, { family, person, account: account ?? "", name: name.trim(), ...details, color });
					return person;
				}, ctx),
			changePerson: ({ family, person, change }, ctx) =>
				self.tx(async (tx) => {
					if ((await tx.get(people, { family, person })) === undefined) throw refusal("personGone");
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

/** The columns of a weigh-in that people see. */
const SHOWN = ["weighIn", "at", "weight", "pulse", "z50", "z250"] as const;

const weighInOf = ({ weighIn, at, weight, pulse, z50, z250 }: Pick<Row, (typeof SHOWN)[number]>): WeighIn => ({
	weighIn,
	at,
	weight,
	pulse: pulse || null,
	z50: z50 || null,
	z250: z250 || null,
});

const refusal = (key: "weighInGone" | "weighInGiven" | "personGone" | "accountTaken" | "accountChanged") =>
	invalid("args", `health: ${key}`, { message: messages.message(key) });
