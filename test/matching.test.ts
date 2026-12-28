// Who a weigh-in is given to by itself, and who a person is.
import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { ageAt, freeColor, type PersonId } from "../people/person.ts";
import { matched } from "../weigh-ins/matching.ts";

// Casts: made-up ids.
const NORA = "nora" as PersonId;
const THEO = "theo" as PersonId;

describe("matching", () => {
	const last = [
		{ person: NORA, weight: 622 },
		{ person: THEO, weight: 839 },
	];

	it("gives it to the one person last within 3 kg", () => {
		assert.equal(matched(last, 592), NORA);
		assert.equal(matched(last, 652), NORA);
		assert.equal(matched(last, 860), THEO);
	});

	it("asks where nobody was, or several", () => {
		assert.equal(matched(last, 591), undefined);
		assert.equal(matched(last, 653), undefined);
		assert.equal(matched([], 622), undefined);
		assert.equal(matched([...last, { person: THEO, weight: 640 }], 630), undefined);
	});
});

describe("a person", () => {
	it("is as old as on that day", () => {
		const on = (year: number, month: number, day: number) =>
			ageAt("1986-04-12", new Date(year, month - 1, day, 7).getTime());
		assert.deepEqual([on(2026, 4, 11), on(2026, 4, 12), on(2026, 12, 1), on(1980, 1, 1)], [39, 40, 40, 0]);
		assert.equal(ageAt("2024-02-29", new Date(2025, 1, 28).getTime()), 0);
		assert.equal(ageAt("2024-02-29", new Date(2025, 2, 1).getTime()), 1);
	});

	it("gets a color of their own while there is one, never red", () => {
		const colors: number[] = [];
		for (let i = 0; i < 7; i++) colors.push(freeColor(colors));
		assert.equal(new Set(colors.slice(0, 5)).size, 5);
		assert.ok(!colors.includes(2));
	});
});
