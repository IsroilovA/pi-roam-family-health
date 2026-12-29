// What agents get of a family at once: everyone, what each weighed last and where it is going, and the weigh-ins people
// have still to say the person of. Worked out as the page does it.
import {
	arr,
	described,
	type EpochMs,
	int,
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
import { AccountOrNone, type Person, PersonId } from "../people/person.ts";
import { type SayTrend, sentenceInWords } from "../trend/in-words.ts";
import { sentenceOf } from "../trend/sentence.ts";
import { FIRST_RANGE_NEEDS, firstRange } from "../trend/trend.ts";
import { nearestFirst, possible } from "../weigh-ins/matching.ts";
import { WEIGHT_STEADY, type WeighIn, WeighInId, weightPoint } from "../weigh-ins/weigh-in.ts";
import { BODY_VALUES, bodyValues, rounded } from "./body-values.ts";
import { dayOf, momentOf } from "./time.ts";

const Trend = obj({
	kind: oneOf("never", "first", "longAgo", "notThen", "back", "few", "steady", "moved"),
	words: described(str(), "As the app says it"),
	changeKg: opt(described(num(), "Of the trend, not of two weigh-ins; below 0 is down")),
	over: opt(obj({ count: int(), unit: oneOf("day", "week", "month", "year") })),
});

/** How many of the unanswered are told. */
export const MOST_UNANSWERED = 20;

export const Overview = obj({
	now: str(),
	timeZone: described(str(), "Where the scale stands: every time and day is in it"),
	people: arr(
		obj({
			person: PersonId,
			name: str(),
			account: described(AccountOrNone, "Their Pi account: the `person` in their <sender>. null: none"),
			latest: union([obj({ weighIn: WeighInId, at: str(), weightKg: num() }), nul()]),
			body: described(
				union([obj({ at: str(), ...BODY_VALUES }), nul()]),
				"Of their last barefoot weigh-in, maybe older than `latest`",
			),
			trend: Trend,
		}),
	),
	unanswered: described(
		arr(
			obj({
				weighIn: WeighInId,
				at: str(),
				weightKg: num(),
				couldBe: described(arr(obj({ person: PersonId, name: str() })), "By weight, the likeliest first"),
			}),
		),
		`Nobody has said yet whose these are. The latest first, at most ${MOST_UNANSWERED}`,
	),
});
export type Overview = Static<typeof Overview>;

export type WithWeighIns = {
	readonly person: Person;
	/** All of theirs, the oldest first. */
	readonly weighIns: readonly WeighIn[];
};

type Seen = {
	readonly people: readonly WithWeighIns[];
	readonly asked: readonly WeighIn[];
	readonly now: EpochMs;
	readonly timeZone: string;
	readonly say: SayTrend;
};

export function overviewOf({ people, asked, now, timeZone, say }: Seen): Overview {
	const known = people.map(({ person: { person, name }, weighIns }) => ({
		person,
		name,
		last: weighIns.at(-1)?.weight,
	}));
	return {
		now: momentOf(now, timeZone),
		timeZone,
		people: people.map(({ person, weighIns }) => {
			const latest = weighIns.at(-1);
			const bodyAt = (one: WeighIn) => bodyOf(buildOf(person, dayOf(one.at, timeZone).toString()), one);
			const barefoot = weighIns.findLast((one) => bodyAt(one) !== undefined);
			const body = barefoot && bodyAt(barefoot);
			return {
				person: person.person,
				name: person.name,
				account: person.account,
				latest: latest === undefined ? null : weighed(latest, timeZone),
				body: body === undefined ? null : { at: momentOf(body.at, timeZone), ...bodyValues([body]) },
				trend: trendOf(weighIns, now, say),
			};
		}),
		unanswered: asked.map((weighIn) => ({
			...weighed(weighIn, timeZone),
			couldBe: nearestFirst(possible(known, weighIn.weight), weighIn.weight).map(({ person, name }) => ({
				person,
				name,
			})),
		})),
	};
}

export const weighed = ({ weighIn, at, weight }: WeighIn, timeZone: string) => ({
	weighIn,
	at: momentOf(at, timeZone),
	weightKg: weight / 10,
});

/** Over the time the page starts with. */
function trendOf(weighIns: readonly WeighIn[], now: EpochMs, say: SayTrend): Static<typeof Trend> {
	const points = weighIns.map(weightPoint);
	const range = firstRange(
		points.slice(-FIRST_RANGE_NEEDS).map(({ at }) => at),
		now,
	);
	const said = sentenceOf(points, range, WEIGHT_STEADY, now);
	return {
		kind: said.kind,
		words: sentenceInWords(say, said, "kg"),
		...(said.kind === "moved" ? { changeKg: rounded(said.by, "kg") } : {}),
		...(said.kind === "moved" || said.kind === "steady" ? { over: said.span } : {}),
	};
}
