// What a session's agents may read of a family, on the server: worked out here, so that sex, birth date, height and the
// raw measurements never leave it.
import {
	type Ctx,
	createLanguage,
	epochNow,
	epochOf,
	type PiRoamPrincipal,
	type TranslationIndex,
} from "@earendil-works/pi-roam/v1";
import type { FamilyId } from "../family/family.ts";
import { FamilyStore, personGone, weighInGone } from "../family/store.ts";
import { messages } from "../messages.ts";
import type { PersonId } from "../people/person.ts";
import { peopleNow } from "../people/serve-people.ts";
import { ScaleSettings } from "../scale/settings.ts";
import type { WeighIn } from "../weigh-ins/weigh-in.ts";
import { type AskedEstimate, type Estimate, estimateOf } from "./estimate.ts";
import { type AskedHistory, type HistoryAnswer, historyOf } from "./history.ts";
import { MOST_UNASSIGNED, type Overview, overviewOf } from "./overview.ts";

const NO_TRANSLATIONS: TranslationIndex = { catalogs: new Map(), own: new Map(), locales: [] };
/** Agents read English and answer in the person's language. */
const inEnglish = messages.in(createLanguage("en", NO_TRANSLATIONS, () => {}));

const PAGE = 1000;

export async function overview(family: FamilyId, ctx: Ctx<PiRoamPrincipal>): Promise<Overview> {
	const { weighIns } = await ctx.get(FamilyStore, {});
	const people = await peopleNow(family, ctx);
	return overviewOf({
		people: await Promise.all(
			people.map(async (person) => ({ person, weighIns: await allOf(family, person.person, ctx) })),
		),
		asked: (await weighIns.asked.page({ family }, MOST_UNASSIGNED, ctx)).items,
		now: epochNow(),
		timeZone: await timeZoneOf(family, ctx),
		say: inEnglish,
	});
}

export async function history(
	family: FamilyId,
	{ person, ...asked }: AskedHistory,
	ctx: Ctx<PiRoamPrincipal>,
): Promise<HistoryAnswer> {
	const one = (await peopleNow(family, ctx)).find((each) => each.person === person);
	if (one === undefined) throw personGone();
	return historyOf(one, await allOf(family, person, ctx), asked, epochNow(), await timeZoneOf(family, ctx));
}

export async function estimate(
	family: FamilyId,
	{ weighIn, ...guest }: AskedEstimate,
	ctx: Ctx<PiRoamPrincipal>,
): Promise<Estimate> {
	const { weighIns } = await ctx.get(FamilyStore, {});
	const [one] = (await weighIns.one.page({ family, weighIn }, 1, ctx)).items;
	if (one === undefined) throw weighInGone();
	return estimateOf(one, guest, await timeZoneOf(family, ctx));
}

const timeZoneOf = async (family: FamilyId, ctx: Ctx<PiRoamPrincipal>) =>
	(await ctx.get(ScaleSettings, {})).timeZoneOf({ family }, ctx);

/** Every weigh-in of theirs, the oldest first: a few thousand after years. */
async function allOf(family: FamilyId, person: PersonId, ctx: Ctx<PiRoamPrincipal>): Promise<WeighIn[]> {
	const { weighIns } = await ctx.get(FamilyStore, {});
	const all: WeighIn[] = [];
	for (let after: string | undefined; ; ) {
		const page = await weighIns.since.page(
			{ family, person, at: epochOf(0) },
			PAGE,
			ctx,
			after === undefined ? {} : { after },
		);
		all.push(...page.items);
		if (page.next === undefined) return all;
		after = page.next;
	}
}
