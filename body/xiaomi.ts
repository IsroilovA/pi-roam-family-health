// The body values as the S400 works them out itself. Its coefficients, limits and rounding, in its order; see README.md
// for where they come from.

export type BodyInput = {
	heightCm: number;
	weightKg: number;
	/** In whole years. */
	age: number;
	sex: "female" | "male";
	/** Impedance at 50 kHz in ohms, the larger of the two. */
	z50: number;
	/** Impedance at 250 kHz in ohms. */
	z250: number;
};

/** To 0.1, as the scale shows them; `visceralFat` and `bmrKcal` are whole numbers. */
export type BodyValues = {
	fatPercent: number;
	muscleKg: number;
	waterPercent: number;
	boneKg: number;
	/** A level from 1 to 59. */
	visceralFat: number;
	proteinPercent: number;
	skeletalMuscleKg: number;
	bmi: number;
	idealWeightKg: number;
	bmrKcal: number;
	fatMassKg: number;
	fatFreeMassKg: number;
	waterMassKg: number;
	proteinMassKg: number;
};

/** For height, weight, age, z50 and a constant. */
const FAT = {
	female: [-0.3332, 0.7509, 0.0196, 0.0072, 22.7193],
	male: [-0.3315, 0.6216, 0.0183, 0.0085, 22.554],
} as const;

/** In millionths, for height, weight, z50, z250, the square root of each, and a constant. */
type Regression = readonly [number, number, number, number, number, number, number, number, number];
const WATER: Regression = [2935892, 149065, -468183, 589094, -63286091, -778045, 23941529, -29784715, 424044966];
const BONE: Regression = [118543, 26106, -45544, 48749, -2271994, -155662, 2151182, -2248649, 12272558];
/** Lean mass that is neither water nor protein. */
const SOLIDS: Regression = [160696, 28769, -60093, 65412, -3163648, -169504, 2860478, -3043837, 18045896];
const SKELETAL_MUSCLE: Regression = [
	2475795, 118673, -457174, 556218, -53616294, -574893, 23989719, -28648257, 352065003,
];
const VISCERAL_FAT: Regression = [
	-1849883, 424124, 366784, -455322, 39648934, -359012, -20035428, 24213934, -265509571,
];

export function xiaomiBody(input: BodyInput): BodyValues {
	const { heightCm: h, weightKg: w, age, sex, z50 } = input;

	// Each step takes the rounded result of the one before, so rounding only at the end gives other values.
	const [fh, fw, fa, fz, f1] = FAT[sex];
	const fat = clamp(tenth((100 * (fh * h + fw * w + fa * age + fz * z50 + f1)) / w), 3, 55);
	const fatMass = tenth((fat / 100) * w);
	const lean = tenth(w - fatMass);

	const rawBone = tenth(regression(BONE, input));
	const bone = rawBone < 0.3 ? 0 : Math.min(rawBone, 5);
	const muscle = tenth(clamp(lean - bone, 7, 141.5));
	const skeletalMuscle = clamp(regression(SKELETAL_MUSCLE, input), 0.45 * muscle, 0.7 * muscle);

	const solids = tenth(regression(SOLIDS, input));
	const firstWater = tenth(tenth(regression(WATER, input)) + (3 * w) / 100);
	const firstWaterMass = tenth((clamp(tenth((firstWater / w) * 100), 20, 85) * w) / 100);
	const proteinPercent = clamp(tenth(((lean - solids - firstWaterMass) / w) * 100), 5, 32);
	const proteinMass = tenth((proteinPercent * w) / 100);
	// What protein leaves over. It differs from the first water where protein met a limit, and then only this one fits
	// into the lean mass.
	const waterMass = tenth(lean - solids - proteinMass);

	return {
		fatPercent: fat,
		muscleKg: muscle,
		waterPercent: tenth((waterMass / w) * 100),
		boneKg: bone,
		visceralFat: clamp(Math.trunc(regression(VISCERAL_FAT, input) + 0.5), 1, 59),
		proteinPercent,
		skeletalMuscleKg: tenth(skeletalMuscle),
		bmi: bmiOf(w, h),
		idealWeightKg: tenth(sex === "male" ? (h - 80) * 0.7 : (h - 70) * 0.6),
		bmrKcal: Math.trunc(clamp(21.6 * lean + 370.5, 400, 3500)),
		fatMassKg: fatMass,
		fatFreeMassKg: lean,
		waterMassKg: waterMass,
		proteinMassKg: proteinMass,
	};
}

/** It takes no impedance, so it is there in socks too. */
export const bmiOf = (weightKg: number, heightCm: number): number => tenth(weightKg / (heightCm / 100) ** 2);

function regression(k: Regression, { heightCm: h, weightKg: w, z50, z250 }: BodyInput): number {
	const plain = k[0] * h + k[1] * w + k[2] * z50 + k[3] * z250;
	const roots = k[4] * Math.sqrt(h) + k[5] * Math.sqrt(w) + k[6] * Math.sqrt(z50) + k[7] * Math.sqrt(z250);
	return (plain + roots + k[8]) / 1e6;
}

/** To 0.1, halves away from zero, which `Math.round` doesn't do below zero. */
function tenth(x: number): number {
	return (Math.sign(x) * Math.floor(Math.abs(x) * 10 + 0.5)) / 10;
}

function clamp(x: number, low: number, high: number): number {
	return Math.min(Math.max(x, low), high);
}
