// The family's people and their weigh-ins, saved. One object owns both, as each weigh-in names its person: so whom a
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
	ne,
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
import { HeardMeasurement } from "../packets/packet.ts";
import { freeColor, NewPerson, Person, PersonChange, PersonId, type Sex } from "../people/person.ts";
import { miscalePlugin } from "../plugin.ts";
import { ScaleId } from "../scale/scale.ts";
import { type LastWeight, matched } from "./matching.ts";
import { sameWeighIn } from "./same-weigh-in.ts";
import { OwnedWeighIn, WeighIn, WeighInId, Weight, Whose } from "./weigh-in.ts";

const OfScale = obj({ scale: ScaleId });
type OfScale = Static<typeof OfScale>;
const OfPerson = obj({ scale: ScaleId, person: PersonId });
type OfPerson = Static<typeof OfPerson>;
const AtTime = obj({ scale: ScaleId, person: PersonId, at: EpochMs });
type AtTime = Static<typeof AtTime>;

export const FamilyStore = miscalePlugin.local("family", {
	version: 1,
	params: {},
	members: {
		/** In the order they were added. */
		people: queries(Person, { ofScale: OfScale }),
		weighIns: queries(OwnedWeighIn, {
			/** Every one, the latest first. */
			newest: OfScale,
			/** Those nobody has said the person of, the latest first. */
			asked: OfScale,
			/** A person's, the latest first. */
			newestOf: OfPerson,
			/** A person's before `at`, the latest first. */
			before: AtTime,
		}),
		/** A person's since `at`, the oldest first. */
		weighInsSince: queries(WeighIn, { of: AtTime }),
		weightsSince: queries(Weight, { of: AtTime }),

		/** Saves what is new in `heard`. The same again, in any order, changes nothing. */
		take: method(obj({ scale: ScaleId, heard: arr(HeardMeasurement) })),
		/** `was`: whose it was for whoever says so. If someone else has said something meanwhile, that stands. */
		give: method(obj({ scale: ScaleId, weighIn: WeighInId, was: Whose, person: PersonId })),
		deleteWeighIn: method(obj({ scale: ScaleId, weighIn: WeighInId, was: Whose })),

		addPerson: method(obj({ scale: ScaleId, person: NewPerson }), PersonId),
		changePerson: method(obj({ scale: ScaleId, person: PersonId, change: PersonChange })),
		/** Their weigh-ins go too. */
		removePerson: method(OfPerson),
		/** Everything of a scale that is gone. */
		remove: method(OfScale),
	},
});

/** In the order of their ids, which is the one they were made in. */
const People = miscalePlugin.table("people", {
	version: 1,
	columns: {
		scale: ScaleId,
		person: PersonId,
		name: str(),
		sex: str<Sex>(),
		bornOn: str(),
		heightCm: num(),
		color: int(),
	},
	key: ["scale", "person"],
});

/** Whose a weigh-in is: a person's, or one of these. */
type Owner = PersonId | "asked" | "early" | "deleted";
/** Nobody has said yet. */
const ASKED = "asked";
/** Its second impedance came first: it is no weigh-in until its weight does. */
const EARLY = "early";
/** Kept without what it measured, so that it doesn't come back with the packets that made it. */
const DELETED = "deleted";

/** Every number is as the scale sent it, 0 for what it couldn't measure. */
const COLUMNS = {
	scale: ScaleId,
	weighIn: WeighInId,
	owner: str<Owner>(),
	/** When the board heard its weight, or while that is missing, its second impedance. */
	at: EpochMs,
	scaleTime: EpochMs,
	/** The scale's own number for the person. */
	slot: int(),
	weight: int(),
	pulse: int(),
	z50: int(),
	z250: int(),
};
type Row = RowOf<typeof COLUMNS>;

const WeighIns = miscalePlugin.table("weigh-ins", {
	version: 1,
	columns: COLUMNS,
	key: ["scale", "weighIn"],
	indexes: {
		by_time: ["scale", "at", "weighIn"],
		by_owner: ["scale", "owner", "at", "weighIn"],
		by_scale_time: ["scale", "scaleTime", "weighIn"],
	},
});

const NOTHING_MEASURED = { slot: 0, weight: 0, pulse: 0, z50: 0, z250: 0 };

const peopleOf = (scale: ScaleId) => query(People).where((row) => eq(row.scale, scale));
/** by_owner */
const ownedBy = (scale: ScaleId, owner: Owner) =>
	query(WeighIns).where((row) => and(eq(row.scale, scale), eq(row.owner, owner)));
const latestFirst = (scale: ScaleId, owner: Owner) => ownedBy(scale, owner).orderBy((row) => row.at, "desc");
const before = ({ scale, person, at }: AtTime) => latestFirst(scale, person).where((row) => lt(row.at, at));
const since = ({ scale, person, at }: AtTime) =>
	ownedBy(scale, person)
		.where((row) => gte(row.at, at))
		.orderBy((row) => row.at);

export function serveFamilyStore(host: FacetHost<PiRoamPrincipal>): void {
	host.serve(FamilyStore, (_params, self) => {
		const people = self.table(People);
		const weighIns = self.table(WeighIns);

		/** What everyone weighed last before `at`. */
		const lastWeights = async (tx: Tx, scale: ScaleId, at: EpochMs) => {
			const last: LastWeight[] = [];
			for await (const { person } of tx.rows(people, peopleOf(scale))) {
				const [row] = (await tx.page(weighIns, before({ scale, person, at }), 1)).items;
				if (row !== undefined) last.push({ person, weight: row.weight });
			}
			return last;
		};

		const takeOne = async (tx: Tx, scale: ScaleId, { measurement, heardAt: at }: HeardMeasurement) => {
			if (measurement.kind === "steppedOff") return;
			const { scaleTime, slot } = measurement;
			const candidates: Row[] = [];
			// by_scale_time
			const sameTime = query(WeighIns).where((row) => and(eq(row.scale, scale), eq(row.scaleTime, scaleTime)));
			for await (const row of tx.rows(weighIns, sameTime)) candidates.push(row);
			const row = sameWeighIn(candidates, { ...measurement, at });
			if (row?.owner === DELETED) return;

			const added = { ...NOTHING_MEASURED, scale, weighIn: uuidv7() as WeighInId, at, scaleTime, slot };
			if (measurement.kind === "secondImpedance") {
				const { z250 } = measurement;
				if (row === undefined) tx.put(weighIns, { ...added, owner: EARLY, z250 });
				else if (row.z250 === 0) tx.update(weighIns, keyOf(row), { z250 });
				return;
			}
			const { weight } = measurement;
			const pulse = measurement.pulse ?? 0;
			const z50 = measurement.z50 ?? 0;
			if (row !== undefined && row.weight !== 0) {
				// Measured once more, with what was missing before.
				const more = { pulse: row.pulse || pulse, z50: row.z50 || z50 };
				if (more.pulse !== row.pulse || more.z50 !== row.z50) tx.update(weighIns, keyOf(row), more);
				return;
			}
			// Its weight is what tells whose it is, so here and only here.
			const owner = matched(await lastWeights(tx, scale, at), weight) ?? ASKED;
			if (row === undefined) tx.put(weighIns, { ...added, owner, weight, pulse, z50 });
			else tx.update(weighIns, keyOf(row), { owner, at, slot, weight, pulse, z50 });
		};

		/** The weigh-in as `was` says it is, or refused: it is gone, or somebody else was quicker. */
		const stillOf = async (tx: Tx, scale: ScaleId, weighIn: WeighInId, was: PersonId | null) => {
			const row = await tx.get(weighIns, { scale, weighIn });
			if (row === undefined || row.owner === DELETED || row.owner === EARLY) throw refusal("weighInGone");
			if (row.owner !== (was ?? ASKED)) throw refusal("weighInGiven");
			return row;
		};

		return {
			people: self.queries(
				people,
				{
					map: ({ person, name, sex, bornOn, heightCm, color }) => ({
						person,
						name,
						sex,
						bornOn,
						heightCm,
						color,
					}),
					reads: ["person", "name", "sex", "bornOn", "heightCm", "color"],
				},
				// The key.
				{ ofScale: ({ scale }: OfScale) => peopleOf(scale) },
			),
			weighIns: self.queries(
				weighIns,
				{ map: (row) => ({ weighIn: weighInOf(row), person: personOf(row.owner) }), reads: [...SHOWN, "owner"] },
				{
					// by_time
					newest: ({ scale }: OfScale) =>
						query(WeighIns)
							.where((row) => and(eq(row.scale, scale), ne(row.owner, DELETED), ne(row.owner, EARLY)))
							.orderBy((row) => row.at, "desc"),
					// by_owner, all of these
					asked: ({ scale }: OfScale) => latestFirst(scale, ASKED),
					newestOf: ({ scale, person }: OfPerson) => latestFirst(scale, person),
					before,
				},
			),
			weighInsSince: self.queries(weighIns, { map: weighInOf, reads: SHOWN }, { of: since }),
			weightsSince: self.queries(
				weighIns,
				{ map: ({ at, weight }) => ({ at, weight }), reads: ["at", "weight"] },
				{ of: since },
			),

			take: async ({ scale, heard }, ctx) => {
				// Each in a transaction of its own, as it goes by the ones before.
				for (const one of heard.toSorted((a, b) => a.heardAt - b.heardAt))
					await self.tx((tx) => takeOne(tx, scale, one), ctx);
				return null;
			},
			give: ({ scale, weighIn, was, person }, ctx) =>
				self.tx(async (tx) => {
					const row = await stillOf(tx, scale, weighIn, was);
					if ((await tx.get(people, { scale, person })) === undefined) throw refusal("personGone");
					tx.update(weighIns, keyOf(row), { owner: person });
					return null;
				}, ctx),
			deleteWeighIn: ({ scale, weighIn, was }, ctx) =>
				self.tx(async (tx) => {
					const row = await stillOf(tx, scale, weighIn, was);
					tx.update(weighIns, keyOf(row), { ...NOTHING_MEASURED, owner: DELETED });
					return null;
				}, ctx),

			addPerson: ({ scale, person: fields }, ctx) =>
				self.tx(async (tx) => {
					const taken: number[] = [];
					for await (const { color } of tx.rows(people, peopleOf(scale))) taken.push(color);
					const person = uuidv7() as PersonId;
					tx.put(people, { scale, person, ...fields, name: fields.name.trim(), color: freeColor(taken) });
					return person;
				}, ctx),
			changePerson: ({ scale, person, change }, ctx) =>
				self.tx(async (tx) => {
					if ((await tx.get(people, { scale, person })) === undefined) throw refusal("personGone");
					const { name } = change;
					tx.update(people, { scale, person }, name === undefined ? change : { ...change, name: name.trim() });
					return null;
				}, ctx),
			removePerson: ({ scale, person }, ctx) =>
				self.tx(async (tx) => {
					tx.delete(people, { scale, person });
					tx.updateWhere(weighIns, (row) => and(eq(row.scale, scale), eq(row.owner, person)), {
						...NOTHING_MEASURED,
						owner: DELETED,
					});
					return null;
				}, ctx),
			remove: ({ scale }, ctx) =>
				self.tx(async (tx) => {
					tx.deleteWhere(people, (row) => eq(row.scale, scale));
					tx.deleteWhere(weighIns, (row) => eq(row.scale, scale));
					return null;
				}, ctx),
		};
	});
}

const keyOf = ({ scale, weighIn }: Row) => ({ scale, weighIn });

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

const personOf = (owner: Owner): PersonId | null =>
	owner === ASKED || owner === EARLY || owner === DELETED ? null : owner;

const refusal = (key: "weighInGone" | "weighInGiven" | "personGone") =>
	invalid("args", `miscale: ${key}`, { message: messages.message(key) });
