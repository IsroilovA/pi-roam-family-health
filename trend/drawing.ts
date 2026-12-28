// A chart worked out for its size: the trend as lines, the weigh-ins around it as dots, as an SVG's paths.
import { type EpochMs, epochPlus } from "@earendil-works/pi-roam/v1";
import { DAY_MS, type Point, type Range, startOf, stretchesOf, trendAt } from "./trend.ts";

export type Frame = {
	readonly width: number;
	readonly height: number;
	/** What of it is kept free around the lines. */
	readonly inset: { readonly top: number; readonly right: number; readonly bottom: number; readonly left: number };
};

export type Drawing = {
	/** Where a time and a value are. */
	readonly x: (at: number) => number;
	readonly y: (value: number) => number;
	readonly from: EpochMs;
	readonly to: EpochMs;
	readonly lowest: number;
	readonly highest: number;
	/** The trend's lines, one for each stretch without a gap, and what crosses the gaps. */
	readonly lines: readonly string[];
	readonly gaps: readonly string[];
	/** Every weigh-in shown, as one path of points. */
	readonly dots: string;
	/** Those of `points` in the range. */
	readonly shown: readonly Point[];
	/** Where the last line ends. */
	readonly end: Point;
};

/** The points of a line: enough for a curve, whatever its width. */
const LINE_POINTS = 160;

/**
 * `least`: what the height shows at least, so that small changes look small. `dots`: whether there must be room for the
 * weigh-ins too. `undefined` where the range has nothing to show.
 */
export function drawingOf(
	points: readonly Point[],
	range: Range,
	now: EpochMs,
	{ least, dots, frame }: { readonly least: number; readonly dots: boolean; readonly frame: Frame },
): Drawing | undefined {
	const start = startOf(range, now);
	const shown = points.filter(({ at }) => at >= start);
	const first = points[0];
	const last = shown.at(-1);
	if (first === undefined || last === undefined) return undefined;
	const alone = points.length === 1;
	// It begins where the history does, and one weigh-in has what is still to come before it.
	const from = alone ? epochPlus(last.at, -DAY_MS) : earlier(later(start, first.at), epochPlus(now, -7 * DAY_MS));
	const to = alone ? epochPlus(last.at, 14 * DAY_MS) : later(now, last.at);

	const trends = stretchesOf(points)
		.filter((stretch) => stretch.at(-1)!.at >= from)
		.map((stretch) => lineOf(stretch, later(from, stretch[0]!.at), range));
	const values = [...trends.flat(), ...(dots ? shown : [])].map(({ value }) => value);
	const [low, high] = values.reduce(([a, b], value) => [Math.min(a, value), Math.max(b, value)], [
		Number.POSITIVE_INFINITY,
		Number.NEGATIVE_INFINITY,
	] as [number, number]);
	const spare = Math.max(0, least - (high - low)) / 2 + (high - low) * 0.06;
	const [lowest, highest] = [low - spare, high + spare];

	const { width, height, inset } = frame;
	const x = (at: number) => inset.left + ((at - from) / (to - from)) * (width - inset.left - inset.right);
	const y = (value: number) =>
		inset.top + ((highest - value) / (highest - lowest || 1)) * (height - inset.top - inset.bottom);
	const spot = ({ at, value }: Point) => `${x(at).toFixed(1)} ${y(value).toFixed(1)}`;
	const path = (line: readonly Point[]) => `M${line.map(spot).join("L")}`;

	return {
		x,
		y,
		from,
		to,
		lowest,
		highest,
		lines: alone ? [] : trends.map(path),
		gaps: alone
			? [path([last, { ...last, at: to }])]
			: trends.slice(1).map((line, i) => path([trends[i]!.at(-1)!, line[0]!])),
		dots: shown.map((point) => `M${spot(point)}h0`).join(""),
		shown,
		end: trends.at(-1)!.at(-1)!,
	};
}

function lineOf(stretch: readonly Point[], from: EpochMs, range: Range): Point[] {
	const to = stretch.at(-1)!.at;
	const steps = to === from ? 0 : Math.max(1, Math.min(LINE_POINTS, Math.round((to - from) / DAY_MS)));
	return Array.from({ length: steps + 1 }, (_, i) => {
		const at = steps === 0 ? from : epochPlus(from, Math.round(((to - from) * i) / steps));
		return { at, value: trendAt(stretch, at, range) };
	});
}

const earlier = (a: EpochMs, b: EpochMs) => (a < b ? a : b);
const later = (a: EpochMs, b: EpochMs) => (a > b ? a : b);

/** Two to five round values between `lowest` and `highest`. */
export function roundValues(lowest: number, highest: number): number[] {
	const steps = [0.5, 1, 2, 5, 10, 20, 50, 100, 200, 500];
	const step = steps.find((one) => (highest - lowest) / one <= 4.5) ?? 1000;
	const first = Math.ceil(lowest / step);
	return Array.from({ length: Math.floor(highest / step) - first + 1 }, (_, i) => (first + i) * step);
}

export type Mark = { readonly at: EpochMs; readonly unit: "day" | "month" | "year" };

/** At most `most` days to name under a chart from `from` to `to`: a week's steps, or the first of months. */
export function namedDays(from: EpochMs, to: EpochMs, most: number): Mark[] {
	const days = (to - from) / DAY_MS;
	// Too close to an edge a name would be cut.
	const fits = (at: number) => at > from + (to - from) * 0.04 && at <= to;
	if (days < 50) {
		const step = Math.max(1, Math.ceil(days / most / 7)) * 7;
		return Array.from({ length: Math.floor(days / step) + 1 }, (_, i) => epochPlus(to, -i * step * DAY_MS))
			.filter(fits)
			.map((at) => ({ at, unit: "day" }));
	}
	const months: Date[] = [];
	for (const month = new Date(from); ; ) {
		month.setMonth(month.getMonth() + 1, 1);
		month.setHours(0, 0, 0, 0);
		if (month.getTime() > to - (to - from) * 0.03) break;
		months.push(new Date(month));
	}
	const every = [1, 2, 3, 6, 12, 24, 60].find((step) => months.length / step <= most) ?? 120;
	return months
		.filter((month) => (month.getFullYear() * 12 + month.getMonth()) % every === 0)
		.map((month) => ({
			at: epochPlus(from, month.getTime() - from),
			unit: month.getMonth() === 0 && days > 100 ? "year" : "month",
		}));
}
