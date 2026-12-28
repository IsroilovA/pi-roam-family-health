// What a trend says in one short sentence, as data: `messages.ts` has the words. Up and down are no judgment.
import type { EpochMs } from "@earendil-works/pi-roam/v1";
import { DAY_MS, GAP_MS, neededFrom, type Point, type Range, startOf, stretchesOf, trendAt } from "./trend.ts";

/** A length of time as it is said: so many days, weeks, months or years, or all of a range. */
export type Span =
	| { readonly kind: "count"; readonly unit: "day" | "week" | "month" | "year"; readonly count: number }
	| { readonly kind: "range"; readonly range: Exclude<Range, "all"> };

export type Said =
	| { readonly kind: "never" }
	| { readonly kind: "first" }
	| { readonly kind: "longAgo" }
	/** Not weighed within the range. */
	| { readonly kind: "notThen" }
	| { readonly kind: "back"; readonly after: Span }
	| { readonly kind: "few"; readonly count: number }
	| { readonly kind: "steady"; readonly span: Span }
	/** `by`: below zero is down. */
	| { readonly kind: "moved"; readonly by: number; readonly span: Span };

/** Less than a week tells nothing about where a value is going. */
const TELLING_MS = 7 * DAY_MS;

/** Weighed this close to a range's start, the change counts as over all of it. */
const NEAR_START_MS = 5 * DAY_MS;

/**
 * What `points`, the oldest first, say over `range`; a move of less than `steady` is none. They reach from
 * `neededFrom(range)`, and one further back, which is what tells a gap.
 */
export function sentenceOf(points: readonly Point[], range: Range, steady: number, now: EpochMs): Said {
	const last = points.at(-1);
	if (last === undefined) return { kind: "never" };
	// Further back than what the range needs it is the one before, and perhaps not the first.
	if (points.length === 1 && last.at >= neededFrom(range, now)) return { kind: "first" };
	if (now - last.at > GAP_MS) return { kind: "longAgo" };
	const start = startOf(range, now);
	if (last.at < start) return { kind: "notThen" };

	const stretches = stretchesOf(points);
	const stretch = stretches.at(-1)!;
	const before = stretches.at(-2)?.at(-1);
	const since = stretch[0]!.at;
	if (last.at - since < TELLING_MS)
		return before === undefined
			? { kind: "few", count: points.length }
			: { kind: "back", after: spanOf(since - before.at) };

	const from = Math.max(start, since);
	const by = trendAt(stretch, last.at, range) - trendAt(stretch, from, range);
	const span: Span =
		range !== "all" && from - start < NEAR_START_MS ? { kind: "range", range } : spanOf(last.at - from);
	return Math.abs(by) < steady ? { kind: "steady", span } : { kind: "moved", by, span };
}

/** `ms` in the unit it is said in. */
export function spanOf(ms: number): Span {
	const days = Math.round(ms / DAY_MS);
	if (days < 14) return { kind: "count", unit: "day", count: days };
	if (days < 60) return { kind: "count", unit: "week", count: Math.round(days / 7) };
	const months = Math.round(days / 30.44);
	if (months < 24) return { kind: "count", unit: "month", count: months };
	return { kind: "count", unit: "year", count: Math.round(days / 365.25) };
}
