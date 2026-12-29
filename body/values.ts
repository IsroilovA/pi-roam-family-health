// The values people see of a body, in the order they are shown. A share and its mass are one value said twice, so they
// are one here. All of it is worked out when it is read, with the age on that day: a corrected height corrects the past.
import type { EpochMs } from "@earendil-works/pi-roam/v1";
import { ageOn, type Person, type Sex } from "../people/person.ts";
import type { Unit } from "../trend/trend.ts";
import type { WeighIn } from "../weigh-ins/weigh-in.ts";
import { type BodyValues, xiaomiBody } from "./xiaomi.ts";

export type Body = { readonly at: EpochMs; readonly values: BodyValues; readonly pulse: number | null };

/** Who the formulas are asked about: a person on a day, or a guest. */
type Build = { readonly sex: Sex; readonly heightCm: number; readonly age: number };

/** `undefined` where the scale measured only the weight. */
export function bodyOf({ sex, heightCm, age }: Build, weighIn: WeighIn): Body | undefined {
	const { at, weight, pulse, z50, z250 } = weighIn;
	if (z50 === null || z250 === null) return undefined;
	const values = xiaomiBody({ heightCm, sex, age, weightKg: weight / 10, z50: z50 / 10, z250: z250 / 10 });
	return { at, values, pulse };
}

/** `person` as they were on `day`: `2026-07-14`. */
export const buildOf = ({ sex, bornOn, heightCm }: Person, day: string): Build => ({
	sex,
	heightCm,
	age: ageOn(bornOn, day),
});

type Name =
	| "fat"
	| "muscle"
	| "water"
	| "visceralFat"
	| "skeletalMuscle"
	| "protein"
	| "bone"
	| "fatFree"
	| "restingEnergy"
	| "bmi"
	| "pulse"
	| "idealWeight";

export type Value = {
	/** Its name's key in `messages.ts`. */
	readonly name: Name;
	/** What it is, in one line, where its name doesn't say it. */
	readonly note?: `${Exclude<Name, "fat" | "fatFree" | "pulse">}Note`;
	readonly unit: Unit;
	readonly of: (body: Body) => number | null;
	/** For a share: what it weighs, in kg. */
	readonly mass?: (body: Body) => number;
	/** A move of less than this is none. */
	readonly steady: number;
	/** Shown without unfolding the rest. */
	readonly first?: true;
	/** It follows from the height, so it goes nowhere. */
	readonly trendless?: true;
};

export const VALUES: readonly Value[] = [
	{
		name: "fat",
		unit: "percent",
		of: ({ values }) => values.fatPercent,
		mass: ({ values }) => values.fatMassKg,
		steady: 0.4,
		first: true,
	},
	{ name: "muscle", note: "muscleNote", unit: "kg", of: ({ values }) => values.muscleKg, steady: 0.3, first: true },
	{
		name: "water",
		note: "waterNote",
		unit: "percent",
		of: ({ values }) => values.waterPercent,
		mass: ({ values }) => values.waterMassKg,
		steady: 0.4,
		first: true,
	},
	{
		name: "visceralFat",
		note: "visceralFatNote",
		unit: "level",
		of: ({ values }) => values.visceralFat,
		steady: 0.6,
		first: true,
	},
	{
		name: "skeletalMuscle",
		note: "skeletalMuscleNote",
		unit: "kg",
		of: ({ values }) => values.skeletalMuscleKg,
		steady: 0.3,
	},
	{
		name: "protein",
		note: "proteinNote",
		unit: "percent",
		of: ({ values }) => values.proteinPercent,
		mass: ({ values }) => values.proteinMassKg,
		steady: 0.4,
	},
	{ name: "bone", note: "boneNote", unit: "kg", of: ({ values }) => values.boneKg, steady: 0.2 },
	{ name: "fatFree", unit: "kg", of: ({ values }) => values.fatFreeMassKg, steady: 0.3 },
	{ name: "restingEnergy", note: "restingEnergyNote", unit: "kcal", of: ({ values }) => values.bmrKcal, steady: 12 },
	{ name: "bmi", note: "bmiNote", unit: "index", of: ({ values }) => values.bmi, steady: 0.2 },
	{ name: "pulse", unit: "bpm", of: ({ pulse }) => pulse, steady: 3 },
	{
		name: "idealWeight",
		note: "idealWeightNote",
		unit: "kg",
		of: ({ values }) => values.idealWeightKg,
		steady: 1,
		trendless: true,
	},
];

/** The one that is there without bare feet: it follows from weight and height. */
export const BMI = VALUES.find(({ name }) => name === "bmi")!;

/** Those the weight card shows right after stepping on: fat, muscle and water. */
export const WEIGHT_CARD_VALUES = VALUES.slice(0, 3);
