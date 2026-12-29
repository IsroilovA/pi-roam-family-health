// The saved weigh-ins: their table, what is asked of it, and how a weigh-in's two packets become one row. The family's
// store holds them (`family/store.ts`), as a weigh-in and a person may change together.
import {
	and,
	EpochMs,
	eq,
	gte,
	int,
	lt,
	obj,
	queries,
	query,
	type RowOf,
	type Static,
	type StoreSelf,
	str,
	type TableOf,
	type Tx,
	uuidv7,
} from "@earendil-works/pi-roam/v1";
import { FamilyId } from "../family/family.ts";
import { PersonId } from "../people/person.ts";
import { healthPlugin } from "../plugin.ts";
import type { HeardMeasurement } from "../scale/packet.ts";
import { type Known, matched } from "./matching.ts";
import { WeighIn, WeighInId } from "./weigh-in.ts";

/** Nobody has said yet whose it is. */
export const ASKED = "asked";
type Owner = PersonId | typeof ASKED;

/** Every number is as the scale sent it, 0 for what it couldn't measure. */
const COLUMNS = {
	family: FamilyId,
	weighIn: WeighInId,
	owner: str<Owner>(),
	/**
	 * The scale's own time for it. All its packets have the same one, also when they come again: it says which weigh-in a
	 * packet belongs to, and nothing else, as the scale's clock may be off.
	 */
	scaleTime: EpochMs,
	at: EpochMs,
	weight: int(),
	pulse: int(),
	z50: int(),
	z250: int(),
};

export const WeighIns = healthPlugin.table("weigh-ins", {
	version: 1,
	columns: COLUMNS,
	key: ["family", "weighIn"],
	indexes: {
		by_scale_time: ["family", "scaleTime"],
		by_time: ["family", "at", "weighIn"],
		by_owner: ["family", "owner", "at", "weighIn"],
	},
});

type WeighInsTable = TableOf<typeof WeighIns>;

const OfFamily = obj({ family: FamilyId });
const OfPerson = obj({ family: FamilyId, person: PersonId });
const AtTime = obj({ family: FamilyId, person: PersonId, at: EpochMs });
type OfFamily = Static<typeof OfFamily>;
type OfPerson = Static<typeof OfPerson>;
type AtTime = Static<typeof AtTime>;
const One = obj({ family: FamilyId, weighIn: WeighInId });
type One = Static<typeof One>;

export const WeighInQueries = queries(WeighIn, {
	/** Every one, the latest first. */
	newest: OfFamily,
	/** Those people have still to say the person of, the latest first. */
	asked: OfFamily,
	/** A person's, the latest first. */
	newestOf: OfPerson,
	/** A person's before `at`, the latest first. */
	before: AtTime,
	/** A person's since `at`, the oldest first. */
	since: AtTime,
	one: One,
});

/** by_scale_time */
const measuredAt = (family: FamilyId, scaleTime: EpochMs) =>
	query(WeighIns).where((row) => and(eq(row.family, family), eq(row.scaleTime, scaleTime)));

/** by_owner */
const ownedBy = (family: FamilyId, owner: Owner) =>
	query(WeighIns).where((row) => and(eq(row.family, family), eq(row.owner, owner)));
const latestFirst = (family: FamilyId, owner: Owner) => ownedBy(family, owner).orderBy((row) => row.at, "desc");
const before = ({ family, person, at }: AtTime) => latestFirst(family, person).where((row) => lt(row.at, at));

export const weighInQueries = (self: StoreSelf, weighIns: WeighInsTable) =>
	self.queries(
		weighIns,
		{ map: weighInOf, reads: ["weighIn", "owner", "at", "weight", "pulse", "z50", "z250"] },
		{
			// by_time
			newest: ({ family }: OfFamily) =>
				query(WeighIns)
					.where((row) => eq(row.family, family))
					.orderBy((row) => row.at, "desc"),
			asked: ({ family }: OfFamily) => latestFirst(family, ASKED),
			newestOf: ({ family, person }: OfPerson) => latestFirst(family, person),
			before,
			since: ({ family, person, at }: AtTime) =>
				ownedBy(family, person)
					.where((row) => gte(row.at, at))
					.orderBy((row) => row.at),
			// The key.
			one: ({ family, weighIn }: One) =>
				query(WeighIns).where((row) => and(eq(row.family, family), eq(row.weighIn, weighIn))),
		},
	);

const weighInOf = ({
	weighIn,
	owner,
	at,
	weight,
	pulse,
	z50,
	z250,
}: Omit<RowOf<typeof COLUMNS>, "family" | "scaleTime">): WeighIn => ({
	weighIn,
	person: owner === ASKED ? null : owner,
	at,
	weight,
	pulse: pulse || null,
	z50: z50 || null,
	z250: z250 || null,
});

/** Saves what a packet says of a weigh-in, unless it is saved already. A new one is given by what `people` weighed before. */
export async function takeMeasurement(
	tx: Tx,
	weighIns: WeighInsTable,
	{ family, people, heard }: { family: FamilyId; people: readonly PersonId[]; heard: HeardMeasurement },
): Promise<void> {
	const { measurement, heardAt: at } = heard;
	if (measurement.kind === "steppedOff") return;
	const { scaleTime } = measurement;
	const [row] = (await tx.page(weighIns, measuredAt(family, scaleTime), 1)).items;
	if (measurement.kind === "secondImpedance") {
		if (row?.z250 === 0) tx.update(weighIns, { family, weighIn: row.weighIn }, { z250: measurement.z250 });
		return;
	}
	if (row !== undefined) return;
	const known: Known[] = [];
	for (const person of people) {
		const [last] = (await tx.page(weighIns, before({ family, person, at }), 1)).items;
		known.push({ person, last: last?.weight });
	}
	const { weight, pulse, z50 } = measurement;
	const owner = matched(known, weight) ?? ASKED;
	tx.put(weighIns, {
		family,
		// Cast: this is where a weigh-in gets its id.
		weighIn: uuidv7() as WeighInId,
		owner,
		scaleTime,
		at,
		weight,
		pulse: pulse ?? 0,
		z50: z50 ?? 0,
		z250: 0,
	});
}
