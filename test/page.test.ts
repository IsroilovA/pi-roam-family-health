// The family's page on a whole Pi in a real browser: from an empty one to a family with a history, at both widths. What a
// rule says is tested where the rule is; here is that people can see it and do it, and that Back works.
import assert from "node:assert/strict";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { it } from "node:test";
import { setTimeout as pause } from "node:timers/promises";
import { fileURLToPath } from "node:url";
import { BACKGROUND_CONTEXT as context } from "@earendil-works/pi-roam/v1";
import { makeThing, Things } from "@earendil-works/pi-roam/v1/server";
import {
	BROWSER_SKIP,
	DESKTOP,
	type OpenedPage,
	openPage,
	owner,
	PHONE,
	person,
	SHOTS,
	type TestServer,
	type Viewport,
} from "@earendil-works/pi-roam/v1/testing";
import { type FamilyId, FamilyKind } from "../family/family.ts";
import { FamilyStore } from "../family/store.ts";
import { packet } from "./family-server.ts";
import { addMade, FAMILY, type Made } from "./made-family.ts";
import { type Measured, packetData } from "./made-packets.ts";
import { copyPlugin } from "./plugin-copy.ts";
import { ANNES, BAREFOOT, BAREFOOT_SECOND, BENS } from "./real-packets.ts";

const PLUGIN = mkdtempSync(join(tmpdir(), "pi-roam-health-plugin-"));
copyPlugin(fileURLToPath(new URL("../", import.meta.url)), PLUGIN);
process.on("exit", () => rmSync(PLUGIN, { recursive: true, force: true }));

const WIDTHS = [
	["desktop", DESKTOP, "light"],
	["phone", PHONE, "dark"],
] as const;

for (const [name, viewport, colorScheme] of WIDTHS) {
	const shown = { viewport, colorScheme };

	it(`leads from nothing to the first weigh-in (${name})`, { skip: BROWSER_SKIP }, async () => {
		await onPage(shown, async (page) => {
			const { browser } = page;
			const shot = shotsOf(page, name);
			await browser.call("Emulation.setTimezoneOverride", { timezoneId: "Asia/Tashkent" });
			const { address } = await newFamily(page);
			await page.open(address);
			await there(page, "not-set-up");
			await shot("empty");
			await browser.click("[data-health-start]");
			await there(page, "waiting");
			await gone(page, "ready");
			await shot("setup");
			await browser.click("[data-health-make-secret]");
			await there(page, "secret");
			const secret = await browser.evaluate<string>(
				`document.querySelector("[data-health-secret] code").textContent`,
			);
			assert.ok(
				await browser.evaluate(
					`(({ right }) => right <= innerWidth)(document.querySelector("[data-health-secret] code").getBoundingClientRect())`,
				),
				"the secret is whole",
			);
			await post(page, secret, BAREFOOT);
			await there(page, "problem=noKey");
			await browser.type("[data-health-key]", BENS.key);
			await browser.click("[data-health-save-key]");
			await there(page, "problem=notOpened");
			await gone(page, "ready");
			await shot("setup-wrong-key");
			await browser.type("[data-health-key]", ANNES.key);
			await browser.click("[data-health-save-key]");
			await gone(page, "problem");
			await there(page, "ready");
			assert.ok(await browser.evaluate(`!document.documentElement.outerHTML.includes("${ANNES.key}")`));
			await browser.click("[data-health-details]");
			await there(page, "packet");
			await fitsTheWidth(page);
			await shot("setup-ready");
			// The browser's, until it is changed.
			await there(page, "time-zone='Asia/Tashkent'");
			await browser.click("[data-health-time-zone]");
			await browser.wait(`document.querySelector("[data-health-zone]")?.dataset.healthZone === "Asia/Tashkent"`);
			await browser.type("[data-health-city]", "buenos");
			await shot("time-zone");
			await browser.click("[data-health-zone$='Buenos_Aires']");
			await gone(page, "zone");
			await shows(page, "Buenos Aires");

			await browser.click("[data-health-to-family]");
			await there(page, "which");
			await shot("start-with-you");
			await browser.click("[data-health-new-here]");
			await browser.click("[data-health-sex=male]");
			await turn(page, "born-on", "year", "1996");
			await turn(page, "height", "height", "175");
			await shows(page, "175 cm");
			await shot("add-me");
			await browser.click("[data-health-add-person]");
			await shows(page, "Step on barefoot");
			await shot("before-the-first");
			// It can only be them.
			await post(page, secret, BAREFOOT);
			await there(page, "weight='69.9'");
			await post(page, secret, BAREFOOT_SECOND);
			await there(page, "first-values");
			await gone(page, "asked");
			await shot("first-weigh-in");
			await fitsTheWidth(page);
		});
	});

	it(
		`shows the reader, the family and each weigh-in, and Back from each (${name})`,
		{ skip: BROWSER_SKIP },
		async () => {
			await onPage(shown, async (page) => {
				const { browser } = page;
				const shot = shotsOf(page, name);
				const { address } = await withFamily(page);
				await page.open(address);
				await there(page, "which");
				await shot("which-is-you");
				await browser.click("[data-health-i-am=Nora]");
				await there(page, "weight-card");
				await browser.wait(`document.querySelectorAll("[data-health-value]").length === 4`);
				await shot("me");
				// It is asked once.
				await page.open(address);
				await there(page, "weight-card");

				await browser.click("[data-health-range=all]");
				await shows(page, "14 months");
				await browser.click("[data-health-value=water] button");
				await shows(page, "Most of it is in the muscles.");
				await browser.click("[data-health-all-values]");
				await browser.wait(`document.querySelectorAll("[data-health-value]").length === 12`);
				await fitsTheWidth(page);

				// The trend by its keys: the one before the last.
				const last = await weight(page);
				await browser.evaluate(`document.querySelector("[data-health-trend=weight]").focus()`);
				await browser.call("Input.dispatchKeyEvent", { type: "keyDown", key: "ArrowLeft", code: "ArrowLeft" });
				await browser.wait(`document.querySelector("[data-health-weight]").dataset.healthWeight !== "${last}"`);

				const count = await rows(page);
				await browser.click("[data-health-row]");
				await there(page, "weigh-in");
				await shot("weigh-in");
				await browser.click("[data-health-change-whose]");
				await there(page, "whose");
				assert.deepEqual(
					await browser.evaluate(
						`[...document.querySelectorAll("[data-health-choice]")].map((row) => row.dataset.healthChoice)`,
					),
					[page.as.name, "Mia", "Leo", "Theo"],
					"the nearest first",
				);
				await shot("whose");
				// Back leaves every sheet, as everywhere in Pi.
				await browser.back();
				await gone(page, "weigh-in");
				await browser.click("[data-health-row]");
				await browser.click("[data-health-change-whose]");
				await browser.click("[data-health-choice=Theo]");
				await gone(page, "weigh-in");
				await shows(page, `${count - 1} weigh-ins`);

				await browser.click("[data-health-tab=family]");
				await browser.wait(`document.querySelectorAll("[data-health-person] svg").length === 4`);
				for (const said of ["First weigh-in", "Back after 5"]) await shows(page, said);
				assert.deepEqual(
					await browser.evaluate(
						`[...document.querySelectorAll("[data-health-person]")].map((card) => card.dataset.healthPerson)`,
					),
					[page.as.name, "Theo", "Mia", "Leo"],
				);
				await shot("family");
				await fitsTheWidth(page);
				await browser.click("[data-health-person=Leo]");
				await there(page, "person-page=Leo");
				await shot("person");
				await browser.back();
				await there(page, "family");
				// The reader's own card leads to their own page.
				await browser.click("[data-health-person]");
				await onMe(page);
			});
		},
	);

	it(`says who stepped on, and asks whose it is (${name})`, { skip: BROWSER_SKIP }, async () => {
		await onPage(shown, async (page) => {
			const { browser } = page;
			const shot = shotsOf(page, name);
			const { address, secret } = await withFamily(page, "Nora");
			await page.open(address);
			await there(page, "weight-card");

			await stepOn(page, secret, { weightKg: 83.8, pulse: 64, ohm: 470 });
			await there(page, "stepped-on");
			await shows(page, "Theo just stepped on");
			await shot("stepped-on");
			await browser.click("[data-health-stepped-on=Theo]");
			await there(page, "person-page=Theo");
			await browser.back();
			await there(page, `weight-card=${JSON.stringify(page.as.name)}`);

			// Nora's and Mia's are 3 kg from this one.
			await stepOn(page, secret, { weightKg: 60.6, pulse: 71, ohm: 562 }, { ohm: 506 });
			await there(page, "asked='60.6'");
			await there(page, "asks");
			await shot("asked");
			await browser.click("[data-health-its-me]");
			await there(page, "weight='60.6'");
			await there(page, "first-values");
			await gone(page, "asked");
			await gone(page, "stepped-on");
			await shot("live");

			// Mia this time.
			await stepOn(page, secret, { weightKg: 59.9 });
			await browser.click("[data-health-asked='59.9'] [data-health-its-them]");
			await gone(page, "asked");
			await browser.click("[data-health-tab=family]");
			await browser.wait(`document.querySelector("[data-health-person=Mia]").textContent.includes("59.9kg")`);
			await browser.click("[data-health-tab=me]");
			await there(page, "weight='60.6'");

			// The cat, in socks and a while ago: nobody's of the family, so only Family asks.
			await stepOnAt(page, secret, 11 * 60_000, { weightKg: 12.5 });
			await there(page, "asks");
			await gone(page, "asked");
			await browser.click("[data-health-tab=family]");
			// However long it waits, its answers are there.
			await browser.wait(`document.querySelector("[data-health-asked='12.5'] [data-health-someone-else]") !== null`);
			await shot("asked-later");
			// A press anywhere on the card but its answers opens it: on the question here.
			await press(page, "[data-health-asked] h2");
			await shows(page, "Body values need bare feet");
			await browser.click("[data-health-weigh-in] [data-health-delete]");
			await shot("delete");
			await browser.click("[data-things-confirm-go]");
			await gone(page, "asked");
			await gone(page, "weigh-in");

			// A guest.
			await browser.click("[data-health-tab=me]");
			await stepOn(page, secret, { weightKg: 95.3, pulse: 70, ohm: 480 }, { ohm: 430 });
			await browser.click("[data-health-stepped-on='']");
			await browser.click("[data-health-asked='95.3'] [data-health-open-asked]");
			await browser.click("[data-health-see-values]");
			await browser.click("[data-health-sex=male]");
			await there(page, "values");
			await shot("guest");
			await browser.click("[data-health-keep]");
			// Another steps on while the form is open: it stays, with what was typed.
			await browser.type("[data-health-name]", "Be");
			await stepOn(page, secret, { weightKg: 20.3 });
			await there(page, "asked='20.3'");
			await shows(page, "1 more after this");
			await browser.type("[data-health-name]", "rt");
			await browser.click("[data-health-add-person]");
			await there(page, "person=Bert");
			await gone(page, "weigh-in");
			await gone(page, "asked='95.3'");
			await shot("guest-kept");
		});
	});

	it(`changes who someone is and which account is theirs (${name})`, { skip: BROWSER_SKIP }, async () => {
		await onPage(shown, async (page) => {
			const { browser, server } = page;
			const shot = shotsOf(page, name);
			const { address } = await withFamily(page, "Nora");
			await person(server, { name: "Ada", in: [await piOf(server)], role: "participant" }, context);
			await page.open(`${address}`);
			await browser.click("[data-health-tab=family]");
			await browser.click("[data-health-add-someone]");
			await there(page, "account=Ada");
			await shot("add-who");
			await browser.click("[data-health-account=Ada]");
			await browser.click("[data-health-color='7']");
			await browser.click("[data-health-sex=female]");
			await turn(page, "born-on", "year", "1955");
			await turn(page, "height", "height", "159");
			await shot("add-someone");
			await browser.click("[data-health-add-person]");
			await there(page, "person-page=Ada");
			await browser.click("[data-health-edit-person]");
			await browser.wait(`document.querySelector("[data-health-color='7']")?.checked`);
			await browser.back();
			await gone(page, "edit");

			await browser.click("[data-health-back]");
			await browser.click("[data-health-person=Theo]");
			await there(page, "person-page=Theo");
			await browser.click("[data-health-edit-person]");
			await browser.click("[data-health-account-row]");
			await there(page, "account=Ada");
			assert.ok(!(await browser.evaluate(`document.querySelector("[data-health-account=Late]") !== null`)));
			// Theirs is "None": chosen again it stays, and nobody hears that it changed.
			await browser.click("[data-health-accounts] [data-health-account='']");
			await gone(page, "accounts");
			// Let in meanwhile: there when they are asked for again.
			await person(server, { name: "Late", in: [await piOf(server)], role: "participant" }, context);
			await browser.click("[data-health-account-row]");
			await there(page, "account=Late");
			await browser.click("[data-health-accounts] [data-health-account='']");
			await gone(page, "accounts");
			await browser.type("[data-health-name]", "dor");
			await shot("edit");
			await browser.click("[data-health-save-person]");
			await there(page, "person-page=Theodor");

			// The reader is Theodor after all, not Nora.
			await browser.click("[data-health-edit-person]");
			await browser.click("[data-health-account-row]");
			await there(page, "account=Ada");
			await shot("accounts");
			await browser.evaluate(
				`[...document.querySelectorAll("[data-health-accounts] [data-health-account]")].find((row) => row.textContent.includes("connected") && row.dataset.healthAccount !== "Ada").click()`,
			);
			await browser.wait(`document.querySelector("[data-things-confirm-go]") !== null`);
			await shot("move-account");
			await browser.click("[data-things-confirm-go]");
			await gone(page, "accounts");
			await browser.back();
			await onMe(page);
			assert.equal(await weight(page), "83.9");
			// The account they have already: the sheet closes, and that is all.
			await browser.click("[data-health-edit-person]");
			await browser.click("[data-health-account-row]");
			await browser.click(`[data-health-accounts] [data-health-account=${JSON.stringify(page.as.name)}]`);
			await gone(page, "accounts");
			await browser.back();
			await gone(page, "edit");

			await browser.click("[data-health-edit-person]");
			await browser.click("[data-health-remove]");
			await browser.click("[data-things-confirm-go]");
			await gone(page, "edit");
			await browser.click("[data-health-tab=family]");
			await browser.wait(`document.querySelectorAll("[data-health-person]").length === 4`);
		});
	});
}

it(
	"shows the weigh-in under the finger, also while it is alive, and nothing of it to who scrolls",
	{
		skip: BROWSER_SKIP,
	},
	async () => {
		await onPage({ viewport: PHONE }, async (page) => {
			const { browser } = page;
			const { address, secret } = await withFamily(page, "Nora");
			await page.open(address);
			await there(page, "weight-card");
			await stepOn(page, secret, { weightKg: 62.6, pulse: 66, ohm: 562 }, { ohm: 506 });
			await there(page, "first-values");
			await browser.wait(`${LARGE} === "62.6kg"`);
			// Each number shown from here on.
			await browser.evaluate(`{
			const words = document.querySelector("[data-health-weight]");
			window.shown = new Set();
			new MutationObserver(() => window.shown.add(${LARGE})).observe(words, { subtree: true, childList: true, characterData: true });
		}`);
			const touch = (type: string, x?: number, y?: number) =>
				browser.call("Input.dispatchTouchEvent", { type, touchPoints: x === undefined ? [] : [{ x, y }] });
			await touch("touchStart", 200, 420);
			for (const y of [410, 390, 360, 330]) await touch("touchMove", 202, y);
			await touch("touchEnd");
			assert.deepEqual(await browser.evaluate(`[...window.shown]`), [], "scrolling reads nothing");
			await browser.evaluate(`window.scrollTo(0, 0)`);

			await touch("touchStart", 330, 420);
			for (const x of [315, 300, 290, 280, 270]) {
				await touch("touchMove", x, 421);
				await browser.wait(
					`${LARGE} === Number(document.querySelector("[data-health-weight]").dataset.healthWeight).toFixed(1) + "kg"`,
				);
			}
			await touch("touchEnd");
			await browser.wait(`${LARGE} === "62.6kg"`);
			const shown = await browser.evaluate<string[]>(`[...window.shown]`);
			assert.ok(shown.length > 2, "sideways it reads");
			await browser.click("[data-health-older]");
			const weights = await browser.evaluate<string[]>(
				`[...document.querySelectorAll("[data-health-row]")].map((row) => Number(row.dataset.healthRow).toFixed(1) + "kg")`,
			);
			for (const one of shown) assert.ok(weights.includes(one), `${one} was weighed`);
		});
	},
);

it(
	"asks for bare feet as long as they were never weighed, and remembers who isn't here",
	{
		skip: BROWSER_SKIP,
	},
	async () => {
		await onPage({ viewport: PHONE }, async (page) => {
			const { browser } = page;
			// The page's half minutes pass quickly.
			await browser.call("Page.addScriptToEvaluateOnNewDocument", {
				source: `{ const every = setInterval; window.setInterval = (fn, ms, ...args) => every(fn, ms === 30000 ? 100 : ms, ...args); }`,
			});
			const { address } = await withFamily(page);
			await page.open(address);
			await browser.click("[data-health-not-here]");
			await there(page, "family");
			await page.open(address);
			await there(page, "family");
			await gone(page, "which");

			await browser.click("[data-health-tab=me]");
			await browser.click("[data-health-new-here]");
			await browser.click("[data-health-sex=male]");
			await turn(page, "born-on", "year", "1996");
			await turn(page, "height", "height", "175");
			await browser.click("[data-health-add-person]");
			await shows(page, "Step on barefoot");
			await browser.evaluate(`{
			window.gone = 0;
			const card = document.querySelector("[data-health-weight-card]");
			new MutationObserver(() => { if (!card.textContent.includes("Step on barefoot")) window.gone++; }).observe(card, { subtree: true, childList: true });
		}`);
			await pause(1000);
			assert.equal(await browser.evaluate(`window.gone`), 0);
		});
	},
);

for (const [locale, me, kg, said] of [
	["ru-RU", "Я", "кг", "Новый вес: Theo"],
	["uz-UZ", "Men", "kg", "Theo hozirgina"],
] as const)
	it(`speaks ${locale} where the device does`, { skip: BROWSER_SKIP }, async () => {
		await onPage({ viewport: { ...PHONE, width: 360 } }, async (page) => {
			const { browser } = page;
			const shot = shotsOf(page, locale);
			const heavier = FAMILY.map((one) =>
				one.name === "Theo" ? { ...one, path: one.path.map(([day, kg]) => [day, kg + 20] as const) } : one,
			);
			const { address, secret } = await withFamily(page, "Nora", heavier);
			await browser.call("Page.addScriptToEvaluateOnNewDocument", {
				source: `Object.defineProperty(navigator, "languages", { get: () => ["${locale}"] })`,
			});
			await page.open(address);
			await there(page, "weight-card");
			assert.equal(
				await browser.evaluate(`document.querySelector("[data-health-tab=me]").lastChild.textContent`),
				me,
			);
			await shows(page, ` ${kg}`);
			await stepOn(page, secret, { weightKg: 104.3 });
			await there(page, "stepped-on=Theo");
			await shows(page, said);
			assert.ok(
				await browser.evaluate(
					`document.querySelector("[data-health-stepped-on]").getBoundingClientRect().right <= document.querySelector("[data-health-weight-card]").getBoundingClientRect().right`,
				),
				"the chip has room",
			);
			await shot("stepped-on");
			await stepOn(page, secret, { weightKg: 60.6, pulse: 71, ohm: 562 });
			await there(page, "asked");
			await shot("asked");
			await browser.click("[data-health-tab=family]");
			await browser.wait(`document.querySelectorAll("[data-health-person] svg").length === 4`);
			await shot("family");
			await fitsTheWidth(page);
			await browser.click("[data-health-person=Leo]");
			await browser.click("[data-health-edit-person]");
			await browser.click("[data-health-field=born-on]");
			await shot("edit");
			await page.open(`${address}/settings`);
			await there(page, "ready");
			await shot("setup");
			await fitsTheWidth(page);
			// Pi's own parts have no such texts, which it reports.
			browser.errors.length = 0;
		});
	});

it("opens each page at its top, and Back where it was left", { skip: BROWSER_SKIP }, async () => {
	await onPage({ viewport: { ...PHONE, height: 500 } }, async (page) => {
		const { browser } = page;
		const { address } = await withFamily(page, "Nora");
		await page.open(address);
		await there(page, "value");
		/** Where the page's first line stands: above the window once it is scrolled. */
		const top = `document.querySelector("[data-health-tab=family], [data-health-back]").getBoundingClientRect().top`;
		const start = await browser.evaluate<number>(top);
		const isAt = (place: number) => browser.wait(`Math.abs(${top} - ${place}) < 30`);
		/** Scrolls, and stays there long enough for Pi to know it. */
		const scrollTo = async (name: string) => {
			await browser.evaluate(`document.querySelector("[data-health-${name}]").scrollIntoView({ block: "center" })`);
			await pause(600);
			const place = await browser.evaluate<number>(top);
			assert.ok(place < start - 100, `it has scrolled to ${name}`);
			return place;
		};
		// Not the driver's click, which scrolls to what it presses.
		const press = (name: string) => browser.evaluate(`document.querySelector("[data-health-${name}]").click()`);

		const onMe = await scrollTo("row");
		await press("tab=family");
		await browser.wait(`document.querySelectorAll("[data-health-person] svg").length === 4`);
		await isAt(start);
		const onFamily = await scrollTo("person=Leo");
		await press("person=Leo");
		await there(page, "person-page=Leo");
		await isAt(start);
		await browser.back();
		await there(page, "family");
		await isAt(onFamily);
		await browser.back();
		await there(page, `weight-card=${JSON.stringify(page.as.name)}`);
		await isAt(onMe);
	});
});

it(
	"keeps the switch in its place, and what is asked in the same one on Me and Family",
	{
		skip: BROWSER_SKIP,
	},
	async () => {
		await onPage({ viewport: { ...PHONE, width: 360 } }, async (page) => {
			const { browser } = page;
			const { address, secret } = await withFamily(page, "Nora");
			await page.open(address);
			await there(page, "weight-card");
			const place = (selector: string) =>
				browser.evaluate<string>(
					`(({ x, y, width, height }) => [x, y, width, height].map(Math.round).join(" "))(document.querySelector(${JSON.stringify(selector)}).getBoundingClientRect())`,
				);
			const SWITCH = "nav:has([data-health-tab])";
			const before = await place(SWITCH);
			const card = await place("[data-health-weight-card]");

			// Almost a minute ago: it says who, moves nothing, and goes by itself.
			await stepOnAt(page, secret, 54_000, { weightKg: 83.8 });
			await there(page, "stepped-on=Theo");
			const [x = 0, , width = 0] = (await place(SWITCH)).split(" ").map(Number);
			const chip = Number((await place("[data-health-stepped-on]")).split(" ")[0]);
			assert.ok(chip - x - width > 24, "with room for a digit more");
			await fitsTheWidth(page);
			assert.deepEqual([await place(SWITCH), await place("[data-health-weight-card]")], [before, card]);
			await gone(page, "stepped-on");
			assert.equal(await place("[data-health-weight-card]"), card);

			await stepOn(page, secret, { weightKg: 60.6, pulse: 71, ohm: 562 });
			await there(page, "asked='60.6'");
			await pause(600);
			const asked = await place("[data-health-asked]");
			assert.equal(await place(SWITCH), before, "also with the dot");
			await browser.evaluate(`void (window.card = document.querySelector("[data-health-asked]"))`);
			await browser.click("[data-health-tab=family]");
			await there(page, "person");
			assert.ok(await browser.evaluate(`document.querySelector("[data-health-asked]") === window.card`), "the same");
			assert.deepEqual([await place(SWITCH), await place("[data-health-asked]")], [before, asked]);
			await browser.click("[data-health-tab=me]");
			await there(page, "weight-card");

			// Answered it folds: what is below comes up step by step, to where it was.
			await browser.evaluate(`{
			window.tops = new Set();
			const card = document.querySelector("[data-health-weight-card]");
			(function look() { window.tops.add(Math.round(card.getBoundingClientRect().y)); requestAnimationFrame(look); })();
		}`);
			await browser.click("[data-health-its-me]");
			await gone(page, "asked");
			await browser.wait(`document.querySelector("[data-health-weight-card][data-live]") !== null`);
			assert.equal((await place("[data-health-weight-card]")).split(" ")[1], card.split(" ")[1]);
			assert.ok((await browser.evaluate<number>(`window.tops.size`)) > 4, "it moves up smoothly");

			// Asked of nobody here: from Family to Me it is gone at once.
			await stepOn(page, secret, { weightKg: 12.5 });
			await browser.click("[data-health-tab=family]");
			await there(page, "asked='12.5'");
			assert.ok(
				await browser.evaluate(`new Promise((resolve) => {
					document.querySelector("[data-health-tab=me]").click();
					(function look() {
						if (document.querySelector("[data-health-weight-card]") === null) return requestAnimationFrame(look);
						resolve(document.querySelector("[data-health-asked]") === null);
					})();
				})`),
			);
		});
	},
);

for (const motion of ["no-preference", "reduce"])
	it(
		`gives only the weigh-in that was seen as it was pressed (motion: ${motion})`,
		{ skip: BROWSER_SKIP },
		async () => {
			await onPage({ viewport: PHONE }, async (page) => {
				const { browser } = page;
				const { address, secret } = await withFamily(page, "Nora");
				await browser.call("Emulation.setEmulatedMedia", {
					features: [{ name: "prefers-reduced-motion", value: motion }],
				});
				await page.open(address);
				await stepOn(page, secret, { weightKg: 60.4 });
				await stepOn(page, secret, { weightKg: 60.6 });
				const itsMe = await place(page, "[data-health-asked='60.6'] [data-health-its-me]");
				await pause(600);
				// Twice, as people do: the next one is there by the second time.
				await pressAt(page, itsMe);
				await there(page, "asked='60.4'");
				await pressAt(page, itsMe);
				await pause(600);
				await there(page, "asked='60.4'");
				assert.equal(await weight(page), "60.6");

				// One more comes in just as they press.
				await stepOn(page, secret, { weightKg: 60.2 });
				await there(page, "asked='60.2'");
				await pressAt(page, itsMe);
				await pause(600);
				await there(page, "asked='60.2'");
				await pressAt(page, itsMe);
				await there(page, "asked='60.4'");
				await there(page, "weight='60.2'");
			});
		},
	);

it("neither empties nor jumps while something is on its way over a slow line", { skip: BROWSER_SKIP }, async () => {
	await onPage({ viewport: PHONE }, async (page) => {
		const { browser } = page;
		const { family, address, secret } = await withFamily(page, "Nora");
		await browser.call("Page.addScriptToEvaluateOnNewDocument", {
			source: `{
				const { send } = WebSocket.prototype;
				WebSocket.prototype.send = function (data) { setTimeout(() => this.readyState === 1 && send.call(this, data), 500); };
				/** What \`look\` answers in each frame from here on, but for \`undefined\`. */
				window.watch = (look) => {
					const seen = (window.seen = new Set());
					(function frame() { const one = look(); if (one !== undefined) seen.add(one); if (window.seen === seen) requestAnimationFrame(frame); })();
				};
			}`,
		});
		/** Once the frame that shows it has been looked at. */
		const seen = () =>
			browser.evaluate<unknown[]>(
				`new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(() => resolve([...window.seen]))))`,
			);
		await stepOn(page, secret, { weightKg: 60.6 });
		await page.open(address);
		await browser.click("[data-health-tab=family]");
		await there(page, "asked");

		// Someone is added elsewhere: what is asked stays, and who it could be opens whole.
		await browser.evaluate(
			`window.watch(() => document.querySelector("[data-health-asked]")?.closest("[inert]") === null)`,
		);
		const details = { sex: "female", bornOn: "1990-06-15", heightCm: 170 } as const;
		const add = (name: string) =>
			page.server.host.root(async (ctx) => {
				await (await ctx.get(FamilyStore, {})).addPerson({ family, account: null, name, details, color: 5 }, ctx);
			}, context);
		await add("Zoe");
		await there(page, "person=Zoe");
		const counts = (row: string) => `window.watch(() => document.querySelectorAll("${row}").length || undefined)`;
		// Not the driver's click, which waits: hers isn't known yet.
		await browser.evaluate(`document.querySelector("[data-health-someone-else]").click()`);
		await browser.wait(
			`document.querySelector("[data-health-whose] :is([data-health-choice], [data-health-delete])")`,
		);
		assert.ok(await browser.evaluate(`document.querySelector("[data-health-choice=Zoe]") !== null`), "all at once");
		assert.deepEqual(await seen(), [true]);
		await browser.back();
		await gone(page, "whose");

		// Another answer stands where one was: a press at once doesn't give it to her.
		await add("Ida");
		await shows(page, "It's Ida");
		await press(page, "[data-health-its-them]:has(+ [data-health-someone-else])");
		await pause(1200);
		await there(page, "asked");
		await gone(page, "weigh-in");

		await browser.click("[data-health-person=Theo]");
		await browser.click("[data-health-edit-person]");
		await browser.evaluate(counts("[data-health-accounts] [data-health-account]"));
		await browser.click("[data-health-account-row]");
		await there(page, "accounts");
		await pause(700);
		assert.equal((await seen()).length, 1, "the accounts come at once");

		await browser.call("Page.addScriptToEvaluateOnNewDocument", {
			source: `window.watch(() => document.querySelector("[data-health-waiting]") !== null || undefined)`,
		});
		await page.open(`${address}/settings`);
		await there(page, "ready");
		assert.deepEqual(await seen(), [], "a board that was heard is never waited for");
	});
});

it("lets people choose their color, by keys too", { skip: BROWSER_SKIP }, async () => {
	await onPage({ viewport: PHONE }, async (page) => {
		const { browser } = page;
		const { address } = await withFamily(page, "Nora");
		await page.open(address);
		await browser.click("[data-health-edit-person]");
		await there(page, "color");
		const color = (n: number) => `document.querySelector("[data-health-color='${n}']")`;
		assert.equal(await browser.evaluate(`${color(1)}.checked`), true);
		assert.equal(await browser.evaluate(`${color(2)}.getAttribute("aria-label")`), "Orange, Theo");
		assert.equal(await browser.evaluate(`${color(5)}.getAttribute("aria-label")`), "Pink");
		const save = `getComputedStyle(document.querySelector("[data-health-save-person]")).backgroundColor`;
		const blue = await browser.evaluate<string>(save);
		await browser.evaluate(`${color(1)}.focus()`);
		for (const type of ["keyDown", "keyUp"])
			await browser.call("Input.dispatchKeyEvent", {
				type,
				key: "ArrowRight",
				code: "ArrowRight",
				windowsVirtualKeyCode: 39,
			});
		await browser.wait(`${color(2)}.checked`);
		const initial = `${color(2)}.nextElementSibling.textContent`;
		assert.equal(await browser.evaluate(initial), page.as.name[0], "Theo's color, but not Theo");
		await browser.wait(`${save} !== "${blue}"`);
		await browser.click("[data-health-color='5']");
		await browser.wait(`${color(5)}.checked`);
		await browser.click("[data-health-save-person]");
		await gone(page, "edit");
		await browser.click("[data-health-edit-person]");
		await there(page, "color");
		assert.equal(await browser.evaluate(`${color(5)}.checked`), true, "it is saved");
	});
});

it("shows who steps on also while the mouse rests on the trend", { skip: BROWSER_SKIP }, async () => {
	await onPage({ viewport: DESKTOP }, async (page) => {
		const { browser } = page;
		const { address, secret } = await withFamily(page, "Nora");
		await page.open(address);
		await there(page, "weight-card");
		const before = await weight(page);
		const at = await browser.evaluate<{ x: number; y: number }>(
			`(({ left, bottom, width }) => ({ x: left + width / 2, y: bottom - 60 }))(document.querySelector("[data-health-trend=weight]").getBoundingClientRect())`,
		);
		await browser.call("Input.dispatchMouseEvent", { type: "mouseMoved", ...at });
		await browser.wait(`document.querySelector("[data-health-weight]").dataset.healthWeight !== "${before}"`);
		await stepOn(page, secret, { weightKg: 62.1, pulse: 66, ohm: 562 });
		await there(page, "weight='62.1'");
	});
});

it("opens the family from Pi's home", { skip: BROWSER_SKIP }, async () => {
	await onPage({ viewport: DESKTOP }, async (page) => {
		await withFamily(page, "Nora");
		await page.open("/");
		const tile = `document.querySelector("[data-app-tile='aisroilov.health.tile']")`;
		await page.browser.wait(`${tile} !== null`);
		await page.browser.screenshot(join(SHOTS, "health-home-desktop.png"));
		await page.browser.evaluate(`${tile}.click()`);
		await there(page, "weight-card");
	});
});

const as = (role: "viewer" | "participant") => async (server: TestServer) =>
	person(server, { name: "Vera", in: [await piOf(server)], role }, context);

it("shows a Viewer everything, and no way to change it", { skip: BROWSER_SKIP }, async () => {
	await onPage({ viewport: DESKTOP, as: as("viewer") }, async (page) => {
		const { browser } = page;
		const { address, secret } = await withFamily(page);
		await page.open(address);
		await browser.wait(`document.querySelectorAll("[data-health-person] svg").length === 4`);
		await stepOn(page, secret, { weightKg: 12.5 });
		await there(page, "asked");
		const changes = `[${["its-me", "its-them", "someone-else", "add-someone", "edit-person", "change-whose", "delete"].map((one) => `"[data-health-${one}]"`)}].filter((one) => document.querySelector(one))`;
		assert.deepEqual(await browser.evaluate(changes), []);
		await browser.click("[data-health-person=Nora]");
		await browser.click("[data-health-row]");
		await there(page, "weigh-in");
		assert.deepEqual(await browser.evaluate(changes), []);
		await browser.screenshot(join(SHOTS, "health-viewer-desktop.png"));
	});
});

it("lets a Participant change a person, but not remove them", { skip: BROWSER_SKIP }, async () => {
	await onPage({ viewport: PHONE, as: as("participant") }, async (page) => {
		const { browser } = page;
		const { address } = await withFamily(page, "Nora");
		await page.open(address);
		await browser.click("[data-health-edit-person]");
		await there(page, "account-row");
		await gone(page, "remove");
		await browser.click("[data-health-color='5']");
		await browser.click("[data-health-save-person]");
		await gone(page, "edit");
	});
});

it("leaves the key and the board to Admins", { skip: BROWSER_SKIP }, async () => {
	await onPage({ viewport: PHONE, as: as("participant") }, async (page) => {
		const { address } = await newFamily(page);
		await page.open(address);
		await shows(page, "Admin");
		await gone(page, "start");
		await page.browser.screenshot(join(SHOTS, "health-needs-admin-phone.png"));
		await page.open(`${address}/settings`);
		await shows(page, "for Admins");
		await gone(page, "settings");
	});
});

type Opening = {
	readonly viewport: Viewport;
	readonly as?: Parameters<typeof openPage>[0]["as"];
	readonly colorScheme?: "light" | "dark";
};

async function onPage({ as = owner, ...options }: Opening, fn: (page: OpenedPage) => Promise<void>): Promise<void> {
	const page = await openPage({ plugins: [PLUGIN], as, ...options }, context);
	try {
		await fn(page);
		assert.deepEqual(page.browser.errors, []);
	} catch (error) {
		await page.browser.screenshot(join(SHOTS, "health-failed.png"));
		throw error;
	} finally {
		await page.close(context);
	}
}

const piOf = (server: TestServer) => server.host.root(async (ctx) => (await ctx.get(Things, {})).pi({}, ctx), context);

async function newFamily({ server }: OpenedPage): Promise<{ family: FamilyId; address: string }> {
	const workspace = await piOf(server);
	const { thing } = await server.host.root(async (ctx) => {
		const by = { kind: "system", as: "owner" } as const;
		const things = await ctx.get(Things, {});
		return makeThing(things, FamilyKind, { workspace, name: "Our family", input: {}, by }, ctx);
	}, context);
	return { family: thing, address: `/at/w/${workspace}/t/${thing}` };
}

/** The made-up family with its scale set up. `reader`: whoever of them the reader is. */
async function withFamily(
	page: OpenedPage,
	reader?: string,
	made: readonly Made[] = FAMILY,
): Promise<{ family: FamilyId; address: string; secret: string }> {
	const { family, address } = await newFamily(page);
	const workspace = await piOf(page.server);
	const secret = await page.server.host.root(
		async (ctx) => {
			const ref = await ctx.get(FamilyKind.contract, { workspace, thing: family });
			await ref.setKey!({ key: ANNES.key, timeZone: "Asia/Tashkent" }, ctx);
			return ref.makeBoardSecret!({}, ctx);
		},
		context,
		{ principal: await owner(page.server, context) },
	);
	const { person: account } = page.as;
	await addMade(
		page.server.host,
		family,
		made.map((one) => (one.name === reader ? { ...one, account } : one)),
	);
	return { family, address, secret };
}

const post = (page: OpenedPage, secret: string, ...data: string[]) => postAt(page, secret, 0, data);

async function postAt({ origin }: OpenedPage, secret: string, age: number, data: readonly string[]): Promise<void> {
	const answer = await fetch(`${origin}/x/aisroilov.health/packets`, {
		method: "POST",
		headers: { "x-board-secret": secret },
		body: JSON.stringify({ packets: data.map((one) => packet(one, ANNES, age)) }),
	});
	assert.equal(answer.status, 200);
}

let packets = 0;
/** Someone steps on: each of `measured` as a packet of one weigh-in. */
const stepOn = (page: OpenedPage, secret: string, ...measured: Omit<Measured, "time">[]) =>
	stepOnAt(page, secret, 0, ...measured);
const stepOnAt = (page: OpenedPage, secret: string, age: number, ...measured: Omit<Measured, "time">[]) => {
	const time = Math.floor(Date.now() / 1000) + packets;
	return postAt(
		page,
		secret,
		age,
		measured.map((one) => packetData(ANNES, packets++, { time, ...one })),
	);
};

/** Opens `field` and types into one of its wheels. */
async function turn({ browser }: OpenedPage, field: string, wheel: string, digits: string): Promise<void> {
	await browser.click(`[data-health-field=${field}]`);
	await browser.wait(`document.querySelector("[data-health-wheel=${wheel}]") !== null`);
	await browser.evaluate(`document.querySelector("[data-health-wheel=${wheel}]").focus()`);
	for (const key of digits) await browser.call("Input.dispatchKeyEvent", { type: "keyDown", key });
	await browser.wait(
		`document.querySelector("[data-health-wheel=${wheel}]").getAttribute("aria-valuenow") === "${digits}"`,
	);
}

type Place = { readonly x: number; readonly y: number };

/** Its middle, once it is there. */
async function place({ browser }: OpenedPage, selector: string): Promise<Place> {
	const element = `document.querySelector(${JSON.stringify(selector)})`;
	await browser.wait(`${element} !== null`);
	return browser.evaluate(
		`(({ x, y, width, height }) => ({ x: x + width / 2, y: y + height / 2 }))(${element}.getBoundingClientRect())`,
	);
}

const press = async (page: OpenedPage, selector: string) => pressAt(page, await place(page, selector));

/** Whatever lies there. */
async function pressAt({ browser }: OpenedPage, at: Place): Promise<void> {
	for (const type of ["mousePressed", "mouseReleased"])
		await browser.call("Input.dispatchMouseEvent", { type, ...at, button: "left", clickCount: 1 });
}

const there = ({ browser }: OpenedPage, name: string) =>
	browser.wait(`document.querySelector(${JSON.stringify(`[data-health-${name}]`)}) !== null`);
const gone = ({ browser }: OpenedPage, name: string) =>
	browser.wait(`document.querySelector(${JSON.stringify(`[data-health-${name}]`)}) === null`);

/** The large number, as it stands there. */
const LARGE = `document.querySelector("[data-health-weight] > [aria-hidden]").textContent`;

const onMe = ({ browser }: OpenedPage) =>
	browser.wait(`document.querySelector("[data-health-tab=me][aria-current=page]") !== null`);

const weight = ({ browser }: OpenedPage) =>
	browser.evaluate<string>(`document.querySelector("[data-health-weight]").dataset.healthWeight`);

/** How many weigh-ins the list says there are. */
const rows = ({ browser }: OpenedPage) =>
	browser.evaluate<number>(`Number(document.body.textContent.match(/(\\d+)\\u00a0weigh-ins/)[1])`);

/** A number and its word may stand together with a space that doesn't break. */
const shows = ({ browser }: OpenedPage, text: string) =>
	browser.wait(`document.body.textContent.replaceAll("\\u00a0", " ").includes(${JSON.stringify(text)})`);

const fitsTheWidth = async ({ browser }: OpenedPage) =>
	assert.ok(
		await browser.evaluate(`document.documentElement.scrollWidth <= document.documentElement.clientWidth`),
		"nothing is wider than the page",
	);

/** Once what moves has come to rest. */
const shotsOf =
	({ browser }: OpenedPage, width: string) =>
	async (of: string) => {
		await pause(1800);
		await browser.screenshot(join(SHOTS, `health-${of}-${width}.png`));
	};
