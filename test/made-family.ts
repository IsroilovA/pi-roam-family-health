// A made-up family with a made-up history, for the page's tests and for trying the page: nobody of it exists.
import {
	BACKGROUND_CONTEXT as context,
	type EpochMs,
	epochNow,
	epochOf,
	type Host,
	type PiRoamPrincipal,
} from "@earendil-works/pi-roam/v1";
import type { FamilyId } from "../family/family.ts";
import { FamilyStore } from "../family/store.ts";
import type { AccountId, Details, PersonId } from "../people/person.ts";
import type { HeardMeasurement } from "../scale/packet.ts";
import { DAY_MS } from "../trend/trend.ts";

export type Made = Details & {
	readonly name: string;
	/** Their Pi account, if they have one. */
	readonly account?: AccountId;
	/** Their weight along the way, in kg, by days ago. */
	readonly path: readonly (readonly [daysAgo: number, kg: number])[];
	/** Days from one weigh-in to the next, about; below 1: several a day. */
	readonly every: number;
	readonly z50: number;
};

const NORA = { name: "Nora", sex: "female", bornOn: "1986-04-12", heightCm: 168, z50: 560 } as const;
const THEO = { name: "Theo", sex: "male", bornOn: "1983-09-03", heightCm: 182, z50: 470 } as const;
const MIA = { name: "Mia", sex: "female", bornOn: "2010-06-21", heightCm: 163, z50: 590 } as const;
const LEO = { name: "Leo", sex: "male", bornOn: "1953-01-30", heightCm: 174, z50: 480 } as const;

/** Someone every other day, someone now and then, someone new, and someone back after five months. */
export const FAMILY: readonly Made[] = [
	{
		...NORA,
		every: 2,
		path: [
			[425, 67.4],
			[330, 66.2],
			[240, 66.6],
			[150, 64.9],
			[90, 64.1],
			[40, 62.9],
			[1, 62.2],
		],
	},
	{
		...THEO,
		every: 6,
		path: [
			[236, 83.2],
			[160, 84.1],
			[80, 83.7],
			[3, 83.9],
		],
	},
	{ ...MIA, every: 9, path: [[2, 58.7]] },
	{
		...LEO,
		every: 5,
		path: [
			[330, 75.2],
			[260, 76.4],
			[195, 77.6],
			[150, 77.1],
		],
	},
	{ ...LEO, every: 5, path: [[0.2, 78.4]] },
];

/** Five people, twice a day for five years: what the page must stay fast with. */
export const YEARS: readonly Made[] = [
	{ ...NORA, weights: [71, 62] },
	{ ...THEO, weights: [82, 86] },
	{ ...MIA, weights: [38, 57] },
	{ ...LEO, weights: [77, 77] },
	{ name: "Ada", sex: "female", bornOn: "1955-11-02", heightCm: 159, z50: 610, weights: [67, 69] } as const,
].map(({ weights: [first, last], ...person }) => ({
	...person,
	every: 0.5,
	path: [
		[5 * 365, first!],
		[0.2, last!],
	],
}));

/** Adds `made` to `family` of the Pi `host` with all their weigh-ins. The same every time, but for the day it is. */
export async function addMade(
	host: Host<PiRoamPrincipal>,
	family: FamilyId,
	made: readonly Made[],
): Promise<ReadonlyMap<string, PersonId>> {
	return host.root(async (ctx) => {
		const store = await ctx.get(FamilyStore, {});
		const people = new Map<string, PersonId>();
		const whose = new Map<EpochMs, PersonId>();
		const heard: HeardMeasurement[] = [];
		for (const [seed, { path, every, z50, name, account = null, ...details }] of made.entries()) {
			const color = people.size + 1;
			const person = people.get(name) ?? (await store.addPerson({ family, account, name, details, color }, ctx));
			people.set(name, person);
			for (const one of weighInsOf({ path, every, z50 }, seed)) {
				heard.push(...one);
				whose.set(one[0]!.heardAt, person);
			}
		}
		await store.take({ family, heard }, ctx);
		// Whom the scale took for someone else, and whom it asked about.
		for (let after: string | undefined; ; ) {
			const page = await store.weighIns.newest.page({ family }, 500, ctx, after === undefined ? {} : { after });
			for (const { weighIn, person: was, at } of page.items) {
				const person = whose.get(at)!;
				if (person !== was) await store.give({ family, weighIn, was, person }, ctx);
			}
			if (page.next === undefined) return people;
			after = page.next;
		}
	}, context);
}

function* weighInsOf({ path, every, z50 }: Pick<Made, "path" | "every" | "z50">, seed: number) {
	const random = randomFrom(seed + 7);
	const now = epochNow();
	const [start, end] = [path[0]!, path.at(-1)!];
	let drift = 0;
	for (let ago = start[0]; ; ago = Math.max(end[0], ago - every * (0.6 + random() * 0.8))) {
		const at = epochOf(Math.round(now - ago * DAY_MS - seed));
		drift = drift * 0.5 + (random() - 0.5) * 1.4;
		const kg = along(path, ago);
		const socks = random() < 0.06;
		const ohm = Math.round((z50 - (kg - start[1]) * 4 + (random() - 0.5) * 14) * 10);
		const ofWeighIn = { scaleTime: epochOf(Math.floor(at / 1000) * 1000), slot: 1 };
		const measured: HeardMeasurement[] = [
			{
				heardAt: at,
				measurement: {
					kind: "weight",
					...ofWeighIn,
					weight: Math.round((kg + drift) * 10),
					pulse: socks ? null : 60 + Math.round(random() * 16),
					z50: socks ? null : ohm,
				},
			},
		];
		if (!socks)
			measured.push({
				heardAt: epochOf(at + 1000),
				measurement: { kind: "secondImpedance", ...ofWeighIn, z250: Math.round(ohm * 0.9) },
			});
		yield measured;
		if (ago <= end[0]) return;
	}
}

/** What `path` says of a day between its own. */
function along(path: Made["path"], ago: number): number {
	const next = Math.max(
		0,
		path.findIndex(([day]) => day <= ago),
	);
	const [day, kg] = path[next]!;
	const [before, kgBefore] = path[next - 1] ?? [day, kg];
	return before === day ? kg : kg + ((kgBefore - kg) * (ago - day)) / (before - day);
}

/** Numbers from 0 to 1 that only look random. */
function randomFrom(seed: number) {
	let state = seed;
	return () => {
		state = (state * 1_664_525 + 1_013_904_223) % 2 ** 32;
		return state / 2 ** 32;
	};
}
