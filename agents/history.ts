// A person's weigh-ins as agents get them: each one, or the averages of weeks or months, ready to draw.
import {
	arr,
	described,
	type EpochMs,
	int,
	invalid,
	lit,
	nul,
	num,
	obj,
	oneOf,
	opt,
	type Static,
	str,
	union,
} from "@earendil-works/pi-roam/v1";
import { bodyOf, buildOf } from "../body/values.ts";
import { type Person, PersonId } from "../people/person.ts";
import { type WeighIn, WeighInId } from "../weigh-ins/weigh-in.ts";
import { average, BodyValues, bodyValues, rounded } from "./body-values.ts";
import { weighed } from "./overview.ts";
import { Day, dayFrom, dayOf, startOfDay } from "./time.ts";

/** More rows than this are refused: they would fill a conversation and say no more. */
export const MOST_ROWS = 100;

export const ASKED_HISTORY = {
	person: described(PersonId, "From `family`"),
	from: opt(described(Day, "The first day, as 2026-07-14. Left out: from the first weigh-in")),
	to: opt(described(Day, "The last day, included. Left out: today")),
	by: oneOf("weigh-in", "week", "month"),
};
const AskedHistory = obj(ASKED_HISTORY);
export type AskedHistory = Static<typeof AskedHistory>;

export const HistoryAnswer = union([
	obj({
		by: lit("weigh-in"),
		timeZone: str(),
		rows: arr(
			obj({
				weighIn: WeighInId,
				at: str(),
				weightKg: num(),
				body: described(union([BodyValues, nul()]), "null: weight only, as in socks"),
			}),
		),
	}),
	obj({
		by: oneOf("week", "month"),
		timeZone: str(),
		rows: described(
			arr(
				obj({
					from: str(),
					to: described(str(), "The last day, included"),
					weightKg: described(num(), "The average"),
					weighIns: described(int(), "How many it is of"),
					body: described(union([BodyValues, nul()]), "Averages of the barefoot ones alone. null: there are none"),
					barefoot: described(int(), "How many `body` is of"),
				}),
			),
			"Weeks start on Monday. One without a weigh-in has no row; the first and last end where the days asked for do",
		),
	}),
]);
export type HistoryAnswer = Static<typeof HistoryAnswer>;

type Period = { readonly from: Temporal.PlainDate; readonly to: Temporal.PlainDate };
type Averaged = "week" | "month";

/** The week, from Monday on, or the month `day` is in. */
export function periodOf(day: Temporal.PlainDate, by: Averaged): Period {
	if (by === "month") return { from: day.with({ day: 1 }), to: day.with({ day: day.daysInMonth }) };
	const from = day.subtract({ days: day.dayOfWeek - 1 });
	return { from, to: from.add({ days: 6 }) };
}

/** `weighIns`: theirs, the oldest first. */
export function historyOf(
	person: Person,
	weighIns: readonly WeighIn[],
	{ by, ...asked }: Omit<AskedHistory, "person">,
	now: EpochMs,
	timeZone: string,
): HistoryAnswer {
	const from = asked.from === undefined ? undefined : dayFrom(asked.from);
	const to = asked.to === undefined ? dayOf(now, timeZone) : dayFrom(asked.to);
	if (from !== undefined && Temporal.PlainDate.compare(from, to) > 0)
		throw invalid("args", `health: ${from} is after ${to}: give the earlier day as \`from\``);
	const start = from === undefined ? 0 : startOfDay(from, timeZone);
	const end = startOfDay(to.add({ days: 1 }), timeZone);
	const within = weighIns.filter(({ at }) => at >= start && at < end);
	const periods = { week: periodsOf(within, "week", timeZone), month: periodsOf(within, "month", timeZone) };
	const counts = { "weigh-in": within.length, week: periods.week.length, month: periods.month.length };
	if (counts[by] > MOST_ROWS) throw tooMany(counts, by);
	const bodies = (some: readonly WeighIn[]) =>
		some.flatMap((one) => bodyOf(buildOf(person, dayOf(one.at, timeZone).toString()), one) ?? []);
	if (by === "weigh-in")
		return {
			by,
			timeZone,
			rows: within.map((one) => ({ ...weighed(one, timeZone), body: bodyValues(bodies([one])) })),
		};
	return {
		by,
		timeZone,
		rows: periods[by].map((period) => {
			const barefoot = bodies(period.weighIns);
			return {
				from: (from === undefined ? period.from : later(from, period.from)).toString(),
				to: earlier(to, period.to).toString(),
				weightKg: rounded(average(period.weighIns.map(({ weight }) => weight / 10)), "kg"),
				weighIns: period.weighIns.length,
				body: bodyValues(barefoot),
				barefoot: barefoot.length,
			};
		}),
	};
}

function periodsOf(weighIns: readonly WeighIn[], by: Averaged, timeZone: string) {
	const periods: (Period & { readonly weighIns: WeighIn[] })[] = [];
	for (const one of weighIns) {
		const period = periodOf(dayOf(one.at, timeZone), by);
		const last = periods.at(-1);
		if (last?.from.equals(period.from)) last.weighIns.push(one);
		else periods.push({ ...period, weighIns: [one] });
	}
	return periods;
}

const later = (a: Temporal.PlainDate, b: Temporal.PlainDate) => (Temporal.PlainDate.compare(a, b) > 0 ? a : b);
const earlier = (a: Temporal.PlainDate, b: Temporal.PlainDate) => (Temporal.PlainDate.compare(a, b) < 0 ? a : b);

function tooMany(counts: Record<AskedHistory["by"], number>, by: AskedHistory["by"]) {
	const fits = (["week", "month"] as const).filter((other) => counts[other] <= MOST_ROWS);
	const instead = fits.map((other) => `by: "${other}" (${counts[other]} rows), or `).join("");
	return invalid(
		"args",
		`health: ${counts[by]} rows, and at most ${MOST_ROWS} are given: ask ${instead}for fewer days`,
	);
}
