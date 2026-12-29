// Who a weigh-in is given to by itself, and who a person is.
import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { ageAt, bornOnAt, freeColor, isoDay, type PersonId } from "../people/person.ts";
import { isNews, type Known, matched, nearestFirst, possible } from "../weigh-ins/matching.ts";
import type { WeighIn } from "../weigh-ins/weigh-in.ts";

// Casts: made-up ids.
const NORA = "nora" as PersonId;
const THEO = "theo" as PersonId;
const LEO = "leo" as PersonId;
const MIA = "mia" as PersonId;

const known = (person: PersonId, last?: number): Known => ({ person, last });

describe("a weigh-in", () => {
	const names = (all: readonly Known[]) => all.map(({ person }) => person);
	const weighed = [known(THEO, 839), known(NORA, 622), known(MIA, 640)];
	const family = [...weighed, known(LEO)];

	it("could be of those last within 3 kg, and of those never weighed", () => {
		assert.deepEqual(names(possible(family, 630)), [NORA, MIA, LEO]);
		assert.deepEqual(names(possible(family, 592)), [NORA, LEO]);
		assert.deepEqual(names(possible(family, 591)), [LEO]);
	});

	it("is given to the only one it could be, and else asked about", () => {
		assert.equal(matched(weighed, 592), NORA);
		assert.equal(matched(weighed, 591), undefined, "nobody");
		assert.equal(matched(weighed, 630), undefined, "two");
		assert.equal(matched(family, 592), undefined, "or somebody new");
		assert.equal(matched(family, 720), undefined, "a new person's first could be a guest's");
	});

	it("is the first of the only person there is", () => {
		assert.equal(matched([known(NORA)], 622), NORA);
		assert.equal(matched([known(NORA, 622)], 839), undefined, "and only the first");
	});

	it("is offered to the nearest first, and to those never weighed last", () => {
		assert.deepEqual(names(nearestFirst(family, 635)), [MIA, NORA, THEO, LEO]);
	});
});

describe("who has just stepped on", () => {
	const weighIn = (person: PersonId | null, id = "one") => ({ weighIn: id, person }) as WeighIn;

	it("is told of everybody else, and never of the reader", () => {
		assert.equal(isNews(weighIn(THEO), NORA, []), true);
		assert.equal(isNews(weighIn(THEO), undefined, []), true);
		assert.equal(isNews(weighIn(NORA), NORA, []), false);
	});

	it("is told of nobody's where the page doesn't ask whose it is", () => {
		assert.equal(isNews(weighIn(null), NORA, []), true);
		assert.equal(isNews(weighIn(null), NORA, [weighIn(null, "two")]), true);
		assert.equal(isNews(weighIn(null), NORA, [weighIn(null, "two"), weighIn(null)]), false);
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

	it("is born where a guest's age says", () => {
		for (const at of [new Date(2026, 11, 28), new Date(2024, 1, 29)])
			for (const age of [1, 35, 100]) assert.equal(ageAt(bornOnAt(age, at.getTime()), at.getTime()), age);
	});

	it("can't be born on a day there isn't", () => {
		assert.deepEqual(
			[isoDay(1986, 4, 31), isoDay(2023, 2, 31), isoDay(2024, 2, 31)],
			["1986-04-30", "2023-02-28", "2024-02-29"],
		);
	});

	it("gets a color of their own while there is one", () => {
		const colors: number[] = [];
		for (let i = 0; i < 9; i++) colors.push(freeColor(colors));
		assert.equal(new Set(colors.slice(0, 8)).size, 8);
		assert.equal(colors[8], 1);
		assert.equal(freeColor([1, 3]), 2, "one that is free again");
	});
});
