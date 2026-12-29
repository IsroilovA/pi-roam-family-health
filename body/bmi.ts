// The BMI in the four ranges people know, and what someone weighs where one ends. The BMI itself is in `xiaomi.ts`.

type BmiRange = {
	/** Its name's key in `messages.ts`. */
	readonly name: "underweight" | "healthyWeight" | "overweight" | "obese";
	readonly from: number | undefined;
	/** The next begins with it. */
	readonly to: number | undefined;
};

/** The WHO's. */
export const BMI_RANGES: readonly BmiRange[] = [
	{ name: "underweight", from: undefined, to: 18.5 },
	{ name: "healthyWeight", from: 18.5, to: 25 },
	{ name: "overweight", from: 25, to: 30 },
	{ name: "obese", from: 30, to: undefined },
];

export const bmiRangeOf = (bmi: number): BmiRange => BMI_RANGES.findLast(({ from = 0 }) => bmi >= from)!;

/** What the ruler shows of them. */
const RULER = { from: 15, to: 36 } as const;

/** Where it is on the ruler, from 0 to 1. What lies outside is at its end. */
export const placeOnRuler = (bmi: number): number =>
	Math.min(1, Math.max(0, (bmi - RULER.from) / (RULER.to - RULER.from)));

/** In kg. */
export const weightAt = (bmi: number, heightCm: number): number => bmi * (heightCm / 100) ** 2;
