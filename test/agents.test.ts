// What agents are told, as rules: the averages, the days and weeks they are of, and what is refused.
import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { epochOf, isChordError } from "@earendil-works/pi-roam/v1";
import { bodyValues } from "../agents/body-values.ts";
import { type AskedHistory, historyOf, periodOf } from "../agents/history.ts";
import { overviewOf } from "../agents/overview.ts";
import { momentOf } from "../agents/time.ts";
import { bodyOf, buildOf, VALUES } from "../body/values.ts";
import { en } from "../messages/en.ts";
import { type AccountId, dayHere, type Person, type PersonId } from "../people/person.ts";
import type { SayTrend } from "../trend/in-words.ts";
import type { WeighIn, WeighInId } from "../weigh-ins/weigh-in.ts";

/** As a rented server is: nothing may go by its own time zone. */
process.env.TZ = "UTC";

const TASHKENT = "Asia/Tashkent";
const BERLIN = "Europe/Berlin";

const NORA: Person = {
	person: "p-nora" as PersonId,
	account: "a-nora" as AccountId,
	name: "Nora",
	sex: "female",
	bornOn: "1986-04-12",
	heightCm: 168,
	color: 1,
};
const THEO: Person = { ...NORA, person: "p-theo" as PersonId, account: null, name: "Theo", sex: "male", heightCm: 182 };

const time = (iso: string) => epochOf(Date.parse(iso));
const NOW = time("2026-07-15T12:00+05:00");

const weighed = (iso: string, kg: number, fields: Partial<WeighIn> = {}): WeighIn => ({
	weighIn: `w-${iso}` as WeighInId,
	person: NORA.person,
	at: time(iso),
	weight: Math.round(kg * 10),
	pulse: null,
	z50: null,
	z250: null,
	...fields,
});
const barefoot = (iso: string, kg: number, z50 = 5600) => weighed(iso, kg, { z50, z250: z50 * 0.9, pulse: 60 });

const ask = (weighIns: readonly WeighIn[], asked: Omit<AskedHistory, "person">, timeZone = TASHKENT) =>
	historyOf(NORA, weighIns, asked, NOW, timeZone);
/** The rows' days and how many weigh-ins each is of. */
const periods = (...args: Parameters<typeof ask>) => {
	const answer = ask(...args);
	assert.notEqual(answer.by, "weigh-in");
	return answer.by === "weigh-in" ? [] : answer.rows.map(({ from, to, weighIns }) => [from, to, weighIns]);
};
const refusal = (fn: () => unknown) => {
	try {
		fn();
	} catch (error) {
		assert.ok(isChordError(error, "invalid"));
		return error.message;
	}
	return assert.fail("not refused");
};

describe("a week and a month", () => {
	const period = (day: string, by: "week" | "month") => {
		const { from, to } = periodOf(Temporal.PlainDate.from(day), by);
		return [from.toString(), to.toString()];
	};

	it("start on Monday and on the first, also across a year", () => {
		assert.deepEqual(period("2026-07-13", "week"), ["2026-07-13", "2026-07-19"]);
		assert.deepEqual(period("2026-07-19", "week"), ["2026-07-13", "2026-07-19"]);
		assert.deepEqual(period("2027-01-01", "week"), ["2026-12-28", "2027-01-03"]);
		assert.deepEqual(period("2028-02-29", "month"), ["2028-02-01", "2028-02-29"]);
		assert.deepEqual(period("2026-12-31", "month"), ["2026-12-01", "2026-12-31"]);
	});

	it("are of the days where the scale is", () => {
		// Sunday evening in Berlin, Monday morning in Tashkent.
		const late = [weighed("2026-07-12T20:30Z", 62)];
		assert.deepEqual(periods(late, { by: "week" }, TASHKENT), [["2026-07-13", "2026-07-15", 1]]);
		assert.deepEqual(periods(late, { by: "week" }, BERLIN), [["2026-07-06", "2026-07-12", 1]]);
	});

	it("keep their days when the clocks change", () => {
		// The night of 29 March has no hour from two to three, and that of 25 October has it twice.
		const days = ["2026-03-29T00:10+01:00", "2026-03-29T23:50+02:00", "2026-03-30T00:10+02:00"];
		assert.deepEqual(
			periods(
				days.map((day) => weighed(day, 62)),
				{ by: "week", to: "2026-04-05" },
				BERLIN,
			),
			[
				["2026-03-23", "2026-03-29", 2],
				["2026-03-30", "2026-04-05", 1],
			],
		);
		const inMarch = ask([weighed("2026-03-29T23:50+02:00", 62)], { by: "weigh-in", to: "2026-03-29" }, BERLIN);
		assert.equal(inMarch.rows.length, 1, "the whole last day");
		assert.equal(momentOf(time("2026-10-25T00:30Z"), BERLIN), "2026-10-25T02:30+02:00");
		assert.equal(momentOf(time("2026-10-25T01:30Z"), BERLIN), "2026-10-25T02:30+01:00");
	});
});

describe("half past midnight on a birthday", () => {
	it("is that day where the scale stands, and they are a year older", () => {
		// Still the day before in UTC. A year moves this weight's values by a tenth.
		const born = barefoot("2026-04-12T00:30+05:00", 60.1);
		const one = ask([born], { by: "weigh-in", from: "2026-04-12", to: "2026-04-12" });
		assert.ok(one.by === "weigh-in");
		assert.equal(one.rows[0]?.at, "2026-04-12T00:30+05:00");
		const at = (day: string) => bodyValues([bodyOf(buildOf(NORA, day), born)!]);
		assert.deepEqual(one.rows[0]?.body, at("2026-04-12"));
		assert.notDeepEqual(at("2026-04-12"), at("2026-04-11"), "the age counts");
		assert.deepEqual(periods([weighed("2026-04-01T00:30+05:00", 62)], { by: "month", to: "2026-04-30" }), [
			["2026-04-01", "2026-04-30", 1],
		]);
	});
});

describe("a history", () => {
	const july = [
		barefoot("2026-07-01T07:00+05:00", 63),
		weighed("2026-07-03T07:00+05:00", 65),
		barefoot("2026-07-04T07:00+05:00", 64, 5400),
		barefoot("2026-07-14T07:00+05:00", 62.4),
	];

	it("averages each period, its body values from the barefoot ones alone", () => {
		const { rows } = ask(july, { by: "week" });
		assert.equal(rows.length, 2, "no row for a week without a weigh-in");
		const [first] = rows;
		assert.ok(first !== undefined && "from" in first);
		assert.deepEqual([first.weightKg, first.weighIns, first.barefoot], [64, 3, 2]);
		const [a, b] = [july[0]!, july[2]!].map((one) => bodyOf(buildOf(NORA, dayHere(one.at)), one)!);
		assert.equal(first.body?.fatPercent, Math.round(5 * (a!.values.fatPercent + b!.values.fatPercent)) / 10);
	});

	it("has no body values where nobody was barefoot", () => {
		const answer = ask([july[1]!], { by: "month" });
		assert.ok(answer.by !== "weigh-in");
		assert.deepEqual([answer.rows[0]?.body, answer.rows[0]?.barefoot], [null, 0]);
	});

	it("is cut to the days asked for, both included, and to today", () => {
		assert.deepEqual(periods(july, { by: "month" }), [["2026-07-01", "2026-07-15", 4]]);
		assert.deepEqual(periods(july, { by: "month", from: "2026-07-03", to: "2026-07-04" }), [
			["2026-07-03", "2026-07-04", 2],
		]);
		assert.deepEqual(periods(july, { by: "week", from: "2026-08-01", to: "2026-08-02" }), []);
	});

	it("gives each weigh-in with its time, and no more than 100", () => {
		const days = Array.from({ length: 101 }, (_, i) => {
			const day = Temporal.PlainDate.from("2026-01-01").add({ days: i });
			return weighed(`${day}T07:00+05:00`, 62);
		});
		const { rows } = ask(days.slice(1), { by: "weigh-in" });
		assert.equal(rows.length, 100);
		assert.deepEqual(rows[0], {
			weighIn: "w-2026-01-02T07:00+05:00",
			at: "2026-01-02T07:00+05:00",
			weightKg: 62,
			body: null,
		});
		assert.match(
			refusal(() => ask(days, { by: "weigh-in" })),
			/101 rows.*"week" \(15 rows\).*"month" \(4 rows\)/,
		);
	});

	it("says what is wrong with the days", () => {
		assert.match(
			refusal(() => ask(july, { by: "week", from: "2026-02-30" })),
			/2026-02-30 is no day/,
		);
		assert.match(
			refusal(() => ask(july, { by: "week", from: "2026-07-02", to: "2026-07-01" })),
			/is after/,
		);
	});
});

describe("the body values", () => {
	it("are every one the page has, and no impedance", () => {
		const one = barefoot("2026-07-14T07:00+05:00", 62.4);
		const values = bodyValues([bodyOf(buildOf(NORA, dayHere(one.at)), one)!])!;
		for (const { name } of VALUES)
			assert.ok(
				Object.keys(values).some((field) => field.startsWith(name)),
				name,
			);
		assert.equal(values.pulsePerMinute, 60);
		assert.ok(!Object.values(values).some((value) => value === 560 || value === 504));
	});
});

describe("the overview", () => {
	const say = ((key: keyof typeof en, ...args: never[]) => {
		const text = en[key];
		return typeof text === "string" ? text : (text as (...args: never[]) => string)(...args);
	}) as SayTrend;
	const of = (nora: readonly WeighIn[], asked: readonly WeighIn[] = []) =>
		overviewOf({
			people: [
				{ person: NORA, weighIns: nora },
				{ person: THEO, weighIns: [weighed("2026-07-10T07:00+05:00", 84)] },
			],
			asked,
			now: NOW,
			timeZone: TASHKENT,
			say,
		});

	it("tells of the last barefoot weigh-in where the latest was in socks", () => {
		const [nora] = of([barefoot("2026-07-01T07:00+05:00", 63), weighed("2026-07-14T07:00+05:00", 62.4)]).people;
		assert.equal(nora?.latest?.at, "2026-07-14T07:00+05:00");
		assert.equal(nora.body?.at, "2026-07-01T07:00+05:00");
	});

	it("says the trend as the page does, and as data", () => {
		const days = Array.from({ length: 31 }, (_, i) =>
			weighed(`2026-06-${String(i || 1).padStart(2, "0")}T07:00Z`, 66 - i / 10),
		);
		const { trend } = of(days.slice(1)).people[0]!;
		assert.equal(trend.kind, "moved");
		assert.ok(trend.changeKg! < -1);
		assert.equal(trend.words.replaceAll("\u00a0", " "), `Down ${-trend.changeKg!} kg in 4 weeks`);
		assert.deepEqual(trend.over, { count: 4, unit: "week" });
		assert.deepEqual(of([]).people[0]?.trend, { kind: "never", words: en.never });
	});

	it("says whose an unanswered one could be, the nearest first", () => {
		const asked = [weighed("2026-07-15T07:00+05:00", 62.9, { person: null })];
		const couldBe = (nora: readonly WeighIn[]) => of(nora, asked).unanswered[0]?.couldBe.map(({ name }) => name);
		assert.deepEqual(couldBe([weighed("2026-07-14T07:00+05:00", 62.4)]), ["Nora"]);
		assert.deepEqual(couldBe([weighed("2026-07-14T07:00+05:00", 70)]), []);
		assert.deepEqual(couldBe([]), ["Nora"], "who never weighed could be anyone");
	});

	it("leaves out what no answer needs", () => {
		const text = JSON.stringify(of([barefoot("2026-07-14T07:00+05:00", 62.4)]));
		for (const secret of ["female", "1986-04-12", "168", "sex", "height", "5600"])
			assert.ok(!text.includes(secret), secret);
	});
});
