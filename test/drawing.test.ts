// What a chart shows of a trend, before anything draws it.
import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { epochOf } from "@earendil-works/pi-roam/v1";
import { drawingOf, namedDays, roundValues } from "../trend/drawing.ts";
import { DAY_MS, type Point, type Range } from "../trend/trend.ts";

const NOW = epochOf(new Date(2026, 5, 15, 12).getTime());
const ago = (days: number) => epochOf(NOW - days * DAY_MS);
const frame = { width: 300, height: 200, inset: { top: 10, right: 30, bottom: 20, left: 0 } };
const drawn = (points: Point[], range: Range = "quarter") =>
	drawingOf(points, range, NOW, { least: 3, dots: true, frame });
const every = (from: number, to: number, value: (day: number) => number): Point[] =>
	Array.from({ length: from - to + 1 }, (_, i) => ({ at: ago(from - i), value: value(from - i) }));

describe("a chart", () => {
	it("shows small changes small", () => {
		const chart = drawn(every(90, 0, (day) => 70 + (day % 2) / 10))!;
		assert.ok(chart.highest - chart.lowest >= 3);
		assert.ok(Math.abs((chart.highest + chart.lowest) / 2 - 70.05) < 0.01, "in the middle");
	});

	it("begins with its range, or where the history does", () => {
		assert.equal(drawn(every(200, 0, () => 70))!.from, ago(91));
		assert.equal(drawn(every(40, 0, () => 70))!.from, ago(40));
	});

	it("crosses a gap with another line than the trend", () => {
		const chart = drawn([...every(85, 60, () => 70), ...every(10, 0, () => 74)])!;
		assert.deepEqual([chart.lines.length, chart.gaps.length], [2, 1]);
	});

	it("shows a gap that began before its range from the edge on", () => {
		const chart = drawn([...every(300, 160, () => 70), ...every(5, 0, () => 76)])!;
		assert.equal(chart.from, ago(91));
		assert.deepEqual([chart.lines.length, chart.gaps.length], [1, 1]);
		assert.match(chart.gaps[0]!, /^M0\.0 /);
		assert.ok(chart.highest - chart.lowest > 3, "with room for where it came from");
		assert.equal(drawn([...every(300, 160, () => 70), ...every(100, 0, () => 76)])!.gaps.length, 0, "over before it");
	});

	it("puts a history of days at its start, with what is still to come", () => {
		for (const points of [
			[{ at: ago(0), value: 70 }],
			[
				{ at: ago(0.1), value: 70 },
				{ at: ago(0), value: 70.3 },
			],
			every(5, 0, () => 70),
		]) {
			const chart = drawn(points)!;
			assert.deepEqual([chart.lines.length, chart.gaps.length, chart.shown.length], [1, 1, points.length]);
			assert.ok(chart.x(points[0]!.at) < 20 && chart.to > NOW);
		}
	});

	it("is none where its range has no weigh-in", () => {
		assert.equal(
			drawn(
				every(120, 40, () => 70),
				"month",
			),
			undefined,
		);
		assert.equal(drawn([]), undefined);
	});

	it("names round values, and as many days as there is room for", () => {
		assert.deepEqual(roundValues(61.4, 64.6), [62, 63, 64]);
		assert.deepEqual(roundValues(69.1, 70.2), [69.5, 70]);
		for (const days of [7, 30, 91, 365, 1826, 7000])
			for (const most of [2, 4, 6]) {
				const count = namedDays(ago(days), NOW, most).length;
				assert.ok(count >= 1 && count <= most + 1, `${count} of ${most} for ${days} days`);
			}
	});
});
