// The trend and what it says, for made-up histories.
import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { epochOf } from "@earendil-works/pi-roam/v1";
import { type Said, sentenceOf, spanOf } from "../trend/sentence.ts";
import { DAY_MS, firstRange, type Point, type Range, stretchesOf, trendAt } from "../trend/trend.ts";

const NOW = epochOf(Date.UTC(2026, 5, 15, 12));
const ago = (days: number) => epochOf(NOW - days * DAY_MS);
const point = (days: number, value = 70): Point => ({ at: ago(days), value });

/** Every other day from `from` to `to` days ago, going evenly from `first` to `last`. */
const along = (from: number, to: number, first: number, last: number): Point[] =>
	Array.from({ length: Math.floor((from - to) / 2) + 1 }, (_, i) =>
		point(from - i * 2, first + ((last - first) * i * 2) / (from - to)),
	);

describe("the trend", () => {
	it("evens out a day's ups and downs", () => {
		const jumping = Array.from({ length: 60 }, (_, i) => point(60 - i, i % 2 === 0 ? 69 : 71));
		for (const range of ["month", "quarter", "year"] as const)
			assert.ok(Math.abs(trendAt(jumping, ago(30), range) - 70) < 0.01, range);
	});

	it("is the value itself where nothing is near", () => {
		const lonely = [point(400, 80), point(1, 60)];
		assert.equal(trendAt(lonely, ago(1), "quarter"), 60);
		assert.ok(trendAt(lonely, ago(300), "quarter") > 79.9);
	});

	it("is the same whatever lies further away than it reaches", () => {
		const near = along(200, 0, 72, 70);
		const all = [...along(1800, 250, 95, 80), ...near];
		assert.ok(Math.abs(trendAt(all, ago(91), "quarter") - trendAt(near, ago(91), "quarter")) < 1e-3);
	});

	it("ends at a gap of over six weeks", () => {
		assert.deepEqual(
			stretchesOf([point(100), point(58), point(15), point(14)]).map(({ length }) => length),
			[2, 2],
		);
	});
});

describe("the range to start with", () => {
	it("is three months, or longer where those don't hold three weigh-ins", () => {
		const first = (...days: number[]) => firstRange(days.map(ago), NOW);
		assert.equal(first(1, 30, 90), "quarter");
		assert.equal(first(1, 30, 92), "year");
		assert.equal(first(1, 366, 400), "all");
		assert.equal(first(150, 151, 152), "year", "nothing lately");
		assert.equal(first(1, 2), "quarter", "all there are");
		assert.equal(first(), "quarter");
	});
});

describe("the sentence", () => {
	const says = (points: Point[], range: Range = "quarter"): Said => sentenceOf(points, range, 0.3, NOW);

	it("greets a first weigh-in, however long ago", () => {
		assert.deepEqual(says([]), { kind: "never" });
		assert.deepEqual(says([point(1)]), { kind: "first" });
		assert.deepEqual(says([point(300)], "year"), { kind: "first" });
	});

	it("doesn't take the one before a range for the first", () => {
		assert.deepEqual(says([point(60)], "month"), { kind: "longAgo" });
	});

	it("says that it's been a while after six weeks", () => {
		assert.deepEqual(says(along(100, 43, 72, 70)), { kind: "longAgo" });
		assert.equal(says(along(100, 41, 72, 70)).kind, "moved");
	});

	it("says that nothing is in a range the last one is before", () => {
		assert.deepEqual(says(along(100, 35, 72, 70), "month"), { kind: "notThen" });
	});

	it("welcomes back for a week after a gap, and counts only from the return then", () => {
		const back = [...along(300, 160, 75, 77), point(6, 80), point(0, 79)];
		assert.deepEqual(says(back), { kind: "back", after: { kind: "count", unit: "month", count: 5 } });
		const later = says([...along(300, 160, 75, 77), ...along(20, 0, 80, 79)]);
		assert.ok(later.kind === "moved" && later.by < 0, "down since the return, though up from before");
		assert.deepEqual(later.span, { kind: "count", unit: "week", count: 3 });
	});

	it("counts in the first week", () => {
		assert.deepEqual(says([point(3), point(1)]), { kind: "few", count: 2 });
	});

	it("says steady under the least change, and else how far and since when", () => {
		assert.deepEqual(says(along(120, 0, 70.2, 70)), { kind: "steady", span: { kind: "range", range: "quarter" } });
		const down = says(along(120, 0, 74, 70));
		assert.ok(down.kind === "moved" && Math.abs(down.by + 3) < 0.4, "the change within the range alone");
		assert.deepEqual(down.span, { kind: "range", range: "quarter" });
		const young = says(along(30, 0, 70, 71));
		assert.ok(young.kind === "moved" && young.by > 0);
		assert.deepEqual(young.span, { kind: "count", unit: "week", count: 4 });
	});

	it("goes by the trend, not by today", () => {
		assert.equal(says([...along(100, 1, 70, 70), point(0, 71)]).kind, "steady");
	});

	it("says a time in the unit that fits it", () => {
		const said = [1, 13, 14, 59, 60, 700, 1826].map((days) => {
			const span = spanOf(days * DAY_MS);
			return span.kind === "count" ? `${span.count} ${span.unit}` : span.range;
		});
		assert.deepEqual(said, ["1 day", "13 day", "2 week", "8 week", "2 month", "23 month", "5 year"]);
	});
});
