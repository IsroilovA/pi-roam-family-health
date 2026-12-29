// The trend: what is left of a value once its daily ups and downs are averaged out. All of it is worked out when it is
// read; nothing of it is saved.
import { type EpochMs, epochOf, epochPlus, oneOf, type Static } from "@earendil-works/pi-roam/v1";

export const DAY_MS = 86_400_000;

/** A longer gap ends a trend: the line doesn't reach across it, and a change counts from the return. */
export const GAP_MS = 42 * DAY_MS;

/** What a value is in. */
export type Unit = "percent" | "kg" | "kcal" | "bpm" | "level" | "index";

export type Point = { readonly at: EpochMs; readonly value: number };

/** How far back a chart and its change look. */
export const Range = oneOf("month", "quarter", "year", "all");
export type Range = Static<typeof Range>;

/** `smoothDays`: how wide the average is, as a Gaussian's standard deviation. */
const RANGES: Record<Range, { readonly days: number; readonly smoothDays: number }> = {
	month: { days: 30, smoothDays: 6 },
	quarter: { days: 91, smoothDays: 7 },
	year: { days: 365, smoothDays: 16 },
	all: { days: Number.POSITIVE_INFINITY, smoothDays: 16 },
};

/** What is this many standard deviations away no longer moves the average. */
const REACH = 4;

const START_OF_TIME = epochOf(0);

/** Where `range` starts, seen at `now`. */
export const startOf = (range: Range, now: EpochMs): EpochMs =>
	range === "all" ? START_OF_TIME : epochPlus(now, -RANGES[range].days * DAY_MS);

/** From when `range` needs its weigh-ins: the average at its start reaches further back. */
export const neededFrom = (range: Range, now: EpochMs): EpochMs =>
	range === "all" ? START_OF_TIME : epochPlus(startOf(range, now), -REACH * RANGES[range].smoothDays * DAY_MS);

/** How many of the newest weigh-ins `firstRange` looks at. */
export const FIRST_RANGE_NEEDS = 3;

/** The range to start with: three months, or longer where those don't hold the newest three weigh-ins. */
export function firstRange(newest: readonly EpochMs[], now: EpochMs): Range {
	const oldest = Math.min(now, ...newest);
	return oldest >= startOf("quarter", now) ? "quarter" : oldest >= startOf("year", now) ? "year" : "all";
}

/** `points`, the oldest first, cut where a gap ends a trend. */
export function stretchesOf(points: readonly Point[]): Point[][] {
	const stretches: Point[][] = [];
	for (const point of points) {
		const last = stretches.at(-1);
		if (last !== undefined && point.at - last.at(-1)!.at <= GAP_MS) last.push(point);
		else stretches.push([point]);
	}
	return stretches;
}

/** The average of `stretch` around `at`, as wide as `range` has it. */
export function trendAt(stretch: readonly Point[], at: number, range: Range): number {
	const smooth = RANGES[range].smoothDays * DAY_MS;
	const after = firstFrom(stretch, at);
	// The nearest one counts fully, however far away it is: a sparse stretch never divides by nothing.
	const nearest = Math.min(distance(stretch[after - 1], at), distance(stretch[after], at));
	const reach = nearest + REACH * smooth;
	let sum = 0;
	let weights = 0;
	for (let i = firstFrom(stretch, at - reach); i < stretch.length && stretch[i]!.at <= at + reach; i++) {
		const weight = Math.exp((nearest ** 2 - (stretch[i]!.at - at) ** 2) / (2 * smooth ** 2));
		sum += weight * stretch[i]!.value;
		weights += weight;
	}
	return sum / weights;
}

const distance = (point: Point | undefined, at: number) =>
	point === undefined ? Number.POSITIVE_INFINITY : Math.abs(point.at - at);

/** The place of the first of `points` at `at` or later. */
function firstFrom(points: readonly Point[], at: number): number {
	let low = 0;
	let high = points.length;
	while (low < high) {
		const middle = (low + high) >> 1;
		if (points[middle]!.at < at) low = middle + 1;
		else high = middle;
	}
	return low;
}
