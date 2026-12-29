// The texts in every language: none is missing, each takes the numbers it can get, and plurals are right.
import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { createLanguage, epochOf, type TranslationIndex } from "@earendil-works/pi-roam/v1";
import { en } from "../messages/en.ts";
import { ru } from "../messages/ru.ts";
import { uz } from "../messages/uz.ts";
import { messages } from "../messages.ts";

const LANGUAGES = { en, ru, uz };
type Key = keyof typeof en;
const NONE: TranslationIndex = { catalogs: new Map(), own: new Map(), locales: [] };
const inLanguage = (locale: keyof typeof LANGUAGES) =>
	// Our own texts need no other plugin's translations, and none may be reported missing.
	messages.in(createLanguage(locale, NONE, (report) => assert.fail(JSON.stringify(report))));
/** A number stays with its word at the end of a line; here only the words matter. */
const spaced = (text: string) => text.replaceAll("\u00a0", " ");

const NOW = epochOf(Date.UTC(2026, 11, 28, 12));

describe("the texts", () => {
	for (const [locale, catalog] of Object.entries(LANGUAGES))
		it(`are all there in ${locale}, and no others`, () => {
			assert.deepEqual(Object.keys(catalog).toSorted(), Object.keys(en).toSorted());
			for (const [key, text] of Object.entries(catalog)) {
				assert.equal(typeof text, typeof en[key as Key], key);
				if (typeof text === "string") assert.ok(text.trim() !== "", key);
			}
		});

	it("aren't English by mistake", () => {
		// Names, units and what is written alike.
		const alike = ["kgUnit", "keyLink"];
		for (const catalog of [ru, uz])
			for (const [key, text] of Object.entries(catalog))
				if (typeof text === "string" && !alike.includes(key)) assert.notEqual(text, en[key as Key], key);
		assert.ok(!Object.values(ru).some((text) => typeof text === "string" && /\bты\b|\bтвой\b/i.test(text)));
	});

	it("count right", () => {
		const says = (locale: keyof typeof LANGUAGES, counts: number[]) =>
			counts.map((n) => spaced(inLanguage(locale)("weighIns", n)));
		assert.deepEqual(says("en", [1, 2]), ["1 weigh-in", "2 weigh-ins"]);
		assert.deepEqual(says("ru", [1, 2, 5, 11, 21, 22, 112]), [
			"1 взвешивание",
			"2 взвешивания",
			"5 взвешиваний",
			"11 взвешиваний",
			"21 взвешивание",
			"22 взвешивания",
			"112 взвешиваний",
		]);
		assert.deepEqual(says("uz", [1, 5]), ["1 ta oʻlchov", "5 ta oʻlchov"]);
		assert.deepEqual(
			[1, 3, 40].map((n) => spaced(inLanguage("ru")("years", n))),
			["1 год", "3 года", "40 лет"],
		);
	});

	it("say where a weight is going, whole in each language", () => {
		const down = (locale: keyof typeof LANGUAGES) => spaced(inLanguage(locale)("moved", -2.4, "kg", 3, "month"));
		assert.equal(down("en"), "Down 2.4 kg in 3 months");
		assert.equal(down("ru"), "Минус 2,4 кг за 3 месяца");
		assert.equal(down("uz"), "3 oyda 2,4 kg ga kamaydi");
		assert.equal(spaced(inLanguage("ru")("back", 5, "month")), "Снова на весах спустя 5 месяцев");
		assert.equal(spaced(inLanguage("uz")("steady", 1, "year")), "Bir yildan beri oʻzgarmagan");
	});

	it("say a change of a percentage in points", () => {
		assert.equal(spaced(inLanguage("en")("moved", 1.3, "percent", 1, "month")), "Up 1.3 points in a month");
		assert.equal(spaced(inLanguage("ru")("moved", 1.3, "percent", 1, "month")), "Плюс 1,3 пункта за месяц");
		assert.equal(spaced(inLanguage("uz")("moved", 1.3, "percent", 1, "month")), "Bir oyda 1,3 foiz bandga oshdi");
	});

	it("say when it was", () => {
		const day = 86_400_000;
		const ago = [0, 0.4, 1, 3, 21, 90, 1000].map((days) => epochOf(NOW - days * day));
		assert.deepEqual(
			ago.map((at) => spaced(inLanguage("ru")("when", at, NOW))),
			["Только что", "Сегодня", "Вчера", "3 дня назад", "3 недели назад", "3 месяца назад", "3 года назад"],
		);
	});

	it("say of a weigh-in that waits the time today, then the day", () => {
		const at = (day: number, hour: number) => epochOf(new Date(2020, 3, day, hour, 35).getTime());
		const said = (locale: keyof typeof LANGUAGES) =>
			[at(12, 0), at(11, 23), at(10, 9)].map((then) => inLanguage(locale)("timeOrDay", then, at(12, 1)));
		assert.deepEqual(said("ru"), ["0:35", "Вчера, 23:35", "10 апр. 2020 г."]);
		assert.deepEqual(said("uz"), ["00:35", "Kecha, 23:35", "10-apr 2020"]);
		assert.match(spaced(said("en")[1]!), /^Yesterday, 11:35.PM$/);
	});

	it("write Uzbek days and numbers themselves, as browsers can't", () => {
		const t = inLanguage("uz");
		const at = epochOf(new Date(2020, 3, 12, 7, 5, 9).getTime());
		assert.deepEqual(
			[t("date", "1986-04-12"), t("day", at), t("dayAndTime", at), t("toTheSecond", at), t("monthName", 11)],
			["1986\u2011yil 12\u2011aprel", "12-apr 2020", "yak, 12-apr 2020, 07:05", "12-apr 2020, 07:05:09", "dek"],
		);
		assert.equal(spaced(t("kcal", 1310)), "1 310 kkal");
		const months = Array.from({ length: 12 }, (_, i) => t("monthName", i));
		assert.equal(new Set(months).size, 12, `each is its own: ${months.join(" ")}`);
	});
});
