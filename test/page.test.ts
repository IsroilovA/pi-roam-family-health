// What only the page can get wrong, on a whole Pi in a real browser: what a press does, what is seen, moves or empties, and
// the way from one page to the next. What a rule says is tested where the rule is. Full pages, as a component's test can't
// load this plugin (AGENTS.md). At a phone's size, where there is least room; the cases share a Pi and a browser, and each
// has a family of its own.
import assert from "node:assert/strict";
import { after, afterEach, before, beforeEach, describe, it } from "node:test";
import { BACKGROUND_CONTEXT as context } from "@earendil-works/pi-roam/v1";
import {
	BROWSER_SKIP,
	type OpenedPage,
	PHONE,
	person,
	thingsStore,
	type Viewport,
} from "@earendil-works/pi-roam/v1/testing";
import { bodyOf, buildOf } from "../body/values.ts";
import { bmiOf } from "../body/xiaomi.ts";
import { HealthApp } from "../family/family.ts";
import { dayHere } from "../people/person.ts";
import { healthPlugin } from "../plugin.ts";
import { piOf } from "./family-server.ts";
import { sealed } from "./made-packets.ts";
import {
	at,
	beforeEachLoad,
	click,
	element,
	elsewhere,
	gone,
	letIn,
	type MadeFamily,
	newFamily,
	openHealth,
	post,
	shows,
	speaking,
	stepOn,
	still,
	there,
	turn,
	wholeFamily,
	withFamily,
} from "./page-tools.ts";
import { ANNES, BAREFOOT, BAREFOOT_SECOND, BENS } from "./real-packets.ts";

const NORAS_HEIGHT = 168;
const NARROW: Viewport = { ...PHONE, width: 360 };

let page: OpenedPage;
/** Ends what a case set up in the browser. */
const ends: (() => Promise<unknown>)[] = [];

/** One page for all cases of a `describe`, for its owner or for `as`. */
function shareAPage(as?: Parameters<typeof openHealth>[0]): void {
	before(async () => {
		page = await openHealth(as);
	});
	after(() => page?.close(context));
	beforeEach(async () => {
		await page.browser.size(PHONE);
		await page.browser.call("Emulation.setEmulatedMedia", { features: [] });
		// The mouse rests on nothing.
		await page.browser.call("Input.dispatchMouseEvent", { type: "mouseMoved", x: 0, y: 0 });
	});
	afterEach(async () => {
		for (const end of ends.splice(0)) await end();
		await page.browser.leave();
		assert.deepEqual(page.browser.errors.splice(0), []);
		assert.deepEqual(page.server.errors, []);
	});
}

describe("the page", { skip: BROWSER_SKIP }, () => {
	shareAPage();
	before(async () => {
		await person(page.server, { name: "Ada", in: [await piOf(page.server)], role: "participant" }, context);
	});

	describe("setting it up", () => {
		it("goes from nothing to a scale that is heard and a key that fits", async () => {
			const { browser } = page;
			await page.open((await newFamily(page)).address);
			const browsersOwn = await browser.evaluate<string>("Intl.DateTimeFormat().resolvedOptions().timeZone");
			await click(page, "start");
			await there(page, "waiting");
			await click(page, "make-secret");
			await there(page, "secret");
			const code = element("[data-health-secret] code");
			const secret = await browser.evaluate<string>(`${code}.textContent`);
			assert.ok(await browser.evaluate(`${code}.getBoundingClientRect().right <= innerWidth`), "it is whole");
			await post(page, secret, [BAREFOOT]);
			await there(page, "problem=noKey");
			await browser.type(at("key"), BENS.key);
			await click(page, "save-key");
			await there(page, "problem=notOpened");
			assert.ok(!(await isThere("ready")));
			await browser.type(at("key"), ANNES.key);
			await click(page, "save-key");
			await there(page, "ready");
			assert.equal(await browser.evaluate(`${element(at("key"))}.value`), "", "a saved key isn't shown");
			assert.ok(!(await browser.evaluate<string>("document.documentElement.outerHTML")).includes(ANNES.key));
			// It came with the key.
			await browser.click(`${at("time-zone")}[data-health-time-zone="${browsersOwn}"]`);
			await there(page, "zone");
			await browser.back();
			await gone(page, "zone");
			await click(page, "time-zone");
			await browser.type(at("city"), "buenos");
			await browser.click("[data-health-zone$=Buenos_Aires]");
			await gone(page, "zone");
			await shows(page, "Buenos Aires");
			await click(page, "to-family");
			await there(page, "which");
		});

		it("tells its Admin on the family's page once the key no longer fits", async () => {
			const { secret } = await asNora();
			assert.ok(!(await isThere("problem")));
			const underAnother = sealed({ ...ANNES, key: BENS.key }, 1, Buffer.from("166e0901bb52e154ed26f767", "hex"));
			await post(page, secret, [underAnother]);
			await there(page, "problem=notOpened");
		});
	});

	describe("who the reader is", () => {
		it("is new here, and their first weigh-in shows what the scale measured", async () => {
			const family = await withFamily(page, undefined, []);
			await page.open(family.address);
			await click(page, "new-here");
			await click(page, "sex=male");
			await turn(page, "born-on", "year", "1996");
			await turn(page, "height", "height", "175");
			await click(page, "add-person");
			await shows(page, "Step on barefoot");
			await post(page, family.secret, [BAREFOOT]);
			await there(page, "weight='69.9'");
			assert.doesNotMatch(await text(), /barefoot/i, "the rest of it may still come");
			await post(page, family.secret, [BAREFOOT_SECOND]);
			await there(page, "first-values");
			const [[reader], [weighIn]] = [await peopleOf(family), await weighInsOf(family)];
			const { values } = bodyOf(buildOf(reader!, dayHere(weighIn!.at)), weighIn!)!;
			const { fatPercent, muscleKg, waterPercent, fatMassKg, boneKg } = values;
			assert.deepEqual(await texts("[data-health-first-values] dd"), [
				`${fatPercent.toFixed(1)}%`,
				`${muscleKg.toFixed(1)} kg`,
				`${waterPercent.toFixed(1)}%`,
			]);
			assert.deepEqual(
				await texts("[data-health-made-of] dt + dd"),
				[muscleKg, fatMassKg, boneKg].map((kg) => `${kg.toFixed(1)} kg`),
			);
		});

		it("is nobody here, or one of those who are, and is asked once", async () => {
			const family = await withFamily(page);
			await page.open(family.address);
			await click(page, "not-here");
			await there(page, "family");
			await page.open(family.address);
			await there(page, "family");
			assert.ok(!(await isThere("which")));
			await click(page, "tab=me");
			await click(page, "i-am=Nora");
			await there(page, "weight-card");
			assert.equal(await accountOf(family, "Nora"), page.as.person);
		});
	});

	describe("from page to page", () => {
		it("each opens at its top, and Back finds the place it was left at", async () => {
			const { browser } = page;
			await browser.size({ ...PHONE, height: 500 });
			await asNora();
			await there(page, "value");
			/** Where the page's first line stands: above the window once it is scrolled. */
			const top = `${element("[data-health-tab=family], [data-health-back]")}.getBoundingClientRect().top`;
			const start = await browser.evaluate<number>(top);
			const isAt = (place: number) => browser.wait(`Math.abs(${top} - ${place}) < 30`);
			const scrollTo = async (name: string) => {
				await browser.evaluate(`${element(at(name))}.scrollIntoView({ block: "center" })`);
				await still(page);
				const place = await browser.evaluate<number>(top);
				assert.ok(place < start - 100, `it has scrolled to ${name}`);
				return place;
			};
			// Not the driver's click, which scrolls to what it presses.
			const press = (name: string) => browser.evaluate(`${element(at(name))}.click()`);

			const onMe = await scrollTo("row");
			await press("tab=family");
			await wholeFamily(page);
			await isAt(start);
			const onFamily = await scrollTo("person=Leo");
			await press("person=Leo");
			await there(page, "person-page=Leo");
			await isAt(start);
			await browser.back();
			await wholeFamily(page);
			await isAt(onFamily);
			await browser.back();
			await there(page, `weight-card=${JSON.stringify(page.as.name)}`);
			await isAt(onMe);
		});

		it("the reader is first in the family, and their card leads to Me", async () => {
			await asNora();
			await click(page, "tab=family");
			await wholeFamily(page);
			assert.deepEqual(await all("person"), [page.as.name, "Theo", "Mia", "Leo"]);
			await click(page, "person");
			await there(page, "tab=me][aria-current=page");
		});

		it("Pi's home has it once and leads to its app, which its settings stay in", async () => {
			const { browser } = page;
			await withFamily(page, "Nora");
			await page.open("/");
			const tiles = `[...document.querySelectorAll("[data-app-tile^='aisroilov.health']")]`;
			await browser.wait(`${tiles}.length > 0`);
			assert.equal(await browser.evaluate(`${tiles}.length`), 1);
			await browser.evaluate(`${tiles}[0].click()`);
			await there(page, "tab");
			await isInApp();

			const { address } = await newFamily(page);
			await page.open(`${address}?app=${HealthApp}`);
			await click(page, "start");
			await there(page, "settings");
			await isInApp();
			await browser.back();
			await there(page, "start");
		});
	});

	describe("whose a weigh-in is", () => {
		it("is who they say it is, of those it could be", async () => {
			const family = await asNora();
			// Nora's and Mia's are within 3 kg of both.
			await stepOn(page, family.secret, { weightKg: 60.6, pulse: 71, ohm: 562 }, { ohm: 506 });
			await click(page, "its-me");
			await there(page, "weight='60.6'");
			await there(page, "first-values");
			await stepOn(page, family.secret, { weightKg: 59.9 });
			await click(page, "asked='59.9'] [data-health-its-them");
			await gone(page, "asked");
			assert.equal(await ownerOf(family, 59.9), "Mia");
			assert.equal(await weight(), "60.6");
		});

		it("is asked only on Family where it could be nobody's here, and it can be deleted", async () => {
			const family = await asNora();
			await stepOn(page, family.secret, { weightKg: 12.5 });
			await there(page, "asks");
			assert.ok(!(await isThere("asked")));
			await click(page, "stepped-on=''");
			await there(page, "asked='12.5'] [data-health-someone-else");
			await still(page);
			// A press anywhere on the card but its answers opens it.
			await pressAt(await placeOf("[data-health-asked] h2"));
			await click(page, "weigh-in] [data-health-delete");
			await page.browser.click("[data-things-confirm-go]");
			await gone(page, "weigh-in");
			await gone(page, "asked");
			assert.equal(await ownerOf(family, 12.5), undefined);
		});

		it("can be changed from its window, to anyone, the nearest first", async () => {
			const family = await asNora();
			const kg = Number(await weight());
			await click(page, "row");
			await click(page, "change-whose");
			await there(page, "whose");
			assert.deepEqual(await all("choice"), [page.as.name, "Mia", "Leo", "Theo"]);
			await click(page, "choice=Theo");
			await gone(page, "weigh-in");
			assert.equal(await ownerOf(family, kg), "Theo");
		});

		it("is someone new's, added for it", async () => {
			const family = await asNora();
			await stepOn(page, family.secret, { weightKg: 60.6 });
			await click(page, "someone-else");
			await click(page, "someone-new");
			await click(page, "account=Ada");
			await click(page, "sex=female");
			for (const field of ["born-on", "height"]) await click(page, `field=${field}`);
			await click(page, "add-person");
			await gone(page, "whose");
			assert.equal(await ownerOf(family, 60.6), "Ada");
		});

		it("is a guest's, who sees their body values and is kept, also while another steps on", async () => {
			const { browser } = page;
			const family = await asNora();
			await click(page, "tab=family");
			await stepOn(page, family.secret, { weightKg: 95.3, pulse: 70, ohm: 480 }, { ohm: 430 });
			await click(page, "asked='95.3'] [data-health-open-asked");
			await click(page, "see-values");
			await click(page, "sex=male");
			await there(page, "values");
			await click(page, "keep");
			await click(page, "account=''");
			await browser.type(at("name"), "Be");
			await stepOn(page, family.secret, { weightKg: 20.3 });
			await there(page, "asked='20.3'");
			await browser.type(at("name"), "rt");
			await click(page, "add-person");
			await there(page, "person=Bert");
			await gone(page, "weigh-in");
			assert.deepEqual([await ownerOf(family, 95.3), await ownerOf(family, 20.3)], ["Bert", null]);
		});

		for (const motion of ["no-preference", "reduce"])
			it(`goes by what was seen as it was pressed (motion: ${motion})`, async () => {
				const features = [{ name: "prefers-reduced-motion", value: motion }];
				await page.browser.call("Emulation.setEmulatedMedia", { features });
				const family = await asNora();
				await stepOn(page, family.secret, { weightKg: 60.4 });
				await stepOn(page, family.secret, { weightKg: 60.6 });
				await there(page, "asked='60.6'");
				await still(page);
				const itsMe = await placeOf(at("its-me"));

				// Twice, as people do: the next one is there by the second time.
				await pressAsItComes("asked='60.4'", itsMe);
				await pressAt(itsMe);
				await pressed();
				assert.deepEqual([await ownerOf(family, 60.6), await ownerOf(family, 60.4)], ["Nora", null]);

				// One more comes in just as they press.
				await pressAsItComes("asked='60.2'", itsMe);
				await stepOn(page, family.secret, { weightKg: 60.2 });
				await pressed();
				assert.equal(await ownerOf(family, 60.2), null);

				// Another answer comes to stand where one was.
				await pressAsItComes("its-them] ~ [data-health-its-them");
				await add(family, "Ida");
				await pressed();
				assert.equal(await ownerOf(family, 60.2), null);
				assert.ok(!(await isThere("weigh-in")));

				await pressAt(itsMe);
				await there(page, "weight='60.2'");
			});
	});

	describe("what is seen", () => {
		it("stays in its place when someone steps on, and from Me to Family", async () => {
			const { browser } = page;
			await browser.size(NARROW);
			const { secret } = await asNora();
			const pages = () => browser.box("nav:has([data-health-tab])");
			const [before, card] = [await pages(), await browser.box(at("weight-card"))];
			assert.ok(!(await isThere("stepped-on")), "nobody has just stepped on");

			await stepOn(page, secret, { weightKg: 83.8 });
			await there(page, "stepped-on=Theo");
			await still(page);
			const chip = await browser.box(at("stepped-on"));
			assert.ok(chip.x - before.x - before.width > 24, "with room for a digit more");
			assert.deepEqual([await pages(), await browser.box(at("weight-card"))], [before, card]);

			await stepOn(page, secret, { weightKg: 60.6 });
			await there(page, "asked");
			await still(page);
			const asked = await browser.box(at("asked"));
			await browser.evaluate(`void (window.card = ${element(at("asked"))})`);
			await click(page, "tab=family");
			await there(page, "person");
			assert.deepEqual([await pages(), await browser.box(at("asked"))], [before, asked], "also with a dot");
			assert.ok(await browser.evaluate(`${element(at("asked"))} === window.card`), "it is the same card");
		});

		it("folds up once it is answered, and is gone at once on a page that doesn't ask", async () => {
			const { browser } = page;
			const { secret } = await asNora();
			const top = `Math.round(${element(at("weight-card"))}?.getBoundingClientRect().y)`;
			const before = await browser.evaluate(top);
			await stepOn(page, secret, { weightKg: 60.6 });
			await there(page, "asked");
			await still(page);
			await watch(top);
			await click(page, "its-me");
			await browser.wait(`${element(at("asked"))} === null && ${top} === ${before}`);
			assert.ok((await seen()).length > 4, "what is below moves up with it");

			await stepOn(page, secret, { weightKg: 12.5 });
			await click(page, "tab=family");
			await there(page, "asked='12.5'");
			await watch(`${element(at("weight-card"))} === null ? undefined : ${element(at("asked"))} === null`);
			await click(page, "tab=me");
			await there(page, "weight-card");
			assert.deepEqual(await seen(), [true]);
		});

		it("is the weigh-in under a finger that moves sideways along the trend, its BMI too, and nothing elsewhere", async () => {
			const { browser } = page;
			await asNora();
			const large = `${element("[data-health-weight] > [aria-hidden]")}.textContent + " " + ${bmi}`;
			const touch = (type: string, x?: number, y?: number) =>
				browser.call("Input.dispatchTouchEvent", { type, touchPoints: x === undefined ? [] : [{ x, y }] });
			await watch(large);
			for (const name of ["weight", "bmi"]) {
				const { x, y } = await placeOf(at(name));
				await touch("touchStart", x, y);
				// To the right would open Pi's menu.
				for (const by of [15, 30, 60]) await touch("touchMove", x - by, y);
				await touch("touchEnd");
				await browser.call("Input.dispatchMouseEvent", { type: "mouseMoved", x, y });
			}
			assert.equal((await seen()).length, 1);

			const { y: line } = await placeOf(at("trend=weight"));
			await watch(large);
			await touch("touchStart", 330, line);
			for (const x of [315, 300, 290, 280, 270]) await touch("touchMove", x, line + 1);
			const read = await seen();
			assert.ok(read.length > 2);
			await touch("touchEnd");
			await watch(large);
			await touch("touchStart", 200, line);
			for (const up of [10, 30, 60, 90]) await touch("touchMove", 202, line - up);
			await touch("touchEnd");
			assert.deepEqual(await seen(), [read[0]], "back to the latest, which scrolling leaves");
			await click(page, "older");
			const weighed = (await all("row")).map(
				(kg): unknown => `${Number(kg).toFixed(1)}kg ${bmiOf(Number(kg), NORAS_HEIGHT)}`,
			);
			assert.deepEqual(
				read.filter((one) => !weighed.includes(one)),
				[],
			);
		});

		it("is who steps on, also while an older one is read, here by the keys, and the BMI runs there", async () => {
			const { browser } = page;
			const { secret } = await asNora();
			const before = await weight();
			await browser.evaluate(`${element(at("trend=weight"))}.focus()`);
			await browser.call("Input.dispatchKeyEvent", { type: "keyDown", key: "ArrowLeft", code: "ArrowLeft" });
			await browser.wait(`${element(at("weight"))}.dataset.healthWeight !== "${before}"`);
			await watch(bmi);
			await stepOn(page, secret, { weightKg: 60.1 });
			await click(page, "its-me");
			await there(page, "weight='60.1'");
			await browser.wait(`${bmi} === "${bmiOf(60.1, NORAS_HEIGHT)}"`);
			assert.ok((await seen()).length > 4);
		});

		it("has the BMI in socks too, with its ranges", async () => {
			const { browser } = page;
			const socks = { sex: "female", bornOn: "2016-06-21", heightCm: 140, name: "Zoe", weightKg: 30 } as const;
			const { weightKg, name, ...details } = socks;
			const family = await withFamily(page, undefined, []);
			await elsewhere(page, (store, ctx) =>
				store.addPerson({ family: family.family, account: page.as.person, name, details, color: 5 }, ctx),
			);
			await page.open(family.address);
			await there(page, "weight-card");
			await stepOn(page, family.secret, { weightKg });
			await browser.wait(`${bmi} === "15.3"`);
			await browser.wait(`${element(`${at("bmi")} > p`)}.textContent.endsWith("Underweight")`);
			await browser.click(`${at("value=bmi")} button`);
			await there(page, "bmi-range=underweight][aria-current");
			await click(page, "row");
			await there(page, "weigh-in] [data-health-values");
			assert.deepEqual(await texts("[data-health-weigh-in] [data-health-values] dd"), ["15.3"]);
		});

		it("fits a narrow phone in Uzbek, the widest", async () => {
			const { browser } = page;
			await browser.size(NARROW);
			await beforeLoad(speaking("uz-UZ"));
			const { secret, address } = await asNora();
			await shows(page, "Men");
			const fits = async (what: string) => {
				await still(page);
				assert.ok(await browser.evaluate("document.documentElement.scrollWidth <= innerWidth"), what);
			};
			await stepOn(page, secret, { weightKg: 104.3 });
			await there(page, "stepped-on");
			await still(page);
			const [chip, card] = [await browser.box(at("stepped-on")), await browser.box(at("weight-card"))];
			assert.ok(chip.x + chip.width <= card.x + card.width, "the chip has room");
			await stepOn(page, secret, { weightKg: 60.6 });
			await there(page, "asked");
			await fits("Me");
			await click(page, "tab=family");
			await wholeFamily(page);
			await fits("Family");
			await page.open(`${address}/settings`);
			await click(page, "details");
			await there(page, "packet");
			await fits("the settings");
			// Pi's own parts have no such texts, which it reports.
			browser.errors.length = 0;
		});
	});

	describe("over a slow line", () => {
		beforeEach(() =>
			beforeLoad(`{
				const { send } = WebSocket.prototype;
				WebSocket.prototype.send = function (data) {
					setTimeout(() => this.readyState === 1 && send.call(this, data), 300);
				};
			}`),
		);

		it("what is asked stays while someone is added, and opens whole", async () => {
			const { browser } = page;
			const family = await asNora();
			await stepOn(page, family.secret, { weightKg: 60.6 });
			await there(page, "asked");
			await watch(`${element(at("asked"))}?.closest("[inert]") === null`);
			await add(family, "Zoe");
			await there(page, "its-them] ~ [data-health-its-them");
			assert.deepEqual(await seen(), [true]);

			await click(page, "tab=family");
			await add(family, "Ida");
			await there(page, "person=Ida");
			await watch(`${count("whose")} === 0 ? undefined : ${count("choice")}`);
			// Not the driver's click, which waits: what Ida weighs isn't known yet.
			await browser.evaluate(`${element(at("someone-else"))}.click()`);
			await there(page, "choice=Ida");
			assert.deepEqual(await seen(), [6]);
		});

		it("a page stays while another range is on its way, and the accounts are there all at once", async () => {
			const { browser } = page;
			await asNora();
			await watch(`${count("row")} > 0`);
			await click(page, "range=all");
			await shows(page, "in 14 months");
			assert.deepEqual(await seen(), [true]);

			await click(page, "edit-person");
			await watch(`${count("accounts")} === 0 ? undefined : ${count("accounts] [data-health-account")}`);
			await click(page, "account-row");
			await there(page, "accounts] [data-health-account=Ada");
			assert.equal((await seen()).length, 1);
			await browser.back();
			await gone(page, "edit");

			await click(page, "tab=family");
			await watch(`${count("add")} === 0 ? undefined : ${count("add] [data-health-account")}`);
			await click(page, "add-someone");
			await there(page, "add] [data-health-account=Ada");
			assert.equal((await seen()).length, 1);
		});

		it("the settings don't wait for a board that was heard", async () => {
			const { address, secret } = await withFamily(page, "Nora");
			await stepOn(page, secret, { weightKg: 62 });
			await beforeLoad(watching(`${count("waiting")} > 0 || undefined`));
			await page.open(`${address}/settings`);
			await there(page, "ready");
			assert.deepEqual(await seen(), []);
		});
	});

	describe("a person", () => {
		it("is added by their account, and only their own page asks for bare feet", async () => {
			const family = await asNora();
			await click(page, "tab=family");
			await click(page, "add-someone");
			await click(page, "account=Ada");
			await click(page, "sex=female");
			await turn(page, "born-on", "year", "1955");
			await turn(page, "height", "height", "159");
			await click(page, "add-person");
			await there(page, "person-page=Ada");
			assert.doesNotMatch(await text(), /barefoot/i);
			assert.ok(await accountOf(family, "Ada"));
		});

		it("is changed only in what was changed, here the color, by the keys", async () => {
			const { browser } = page;
			const family = await asNora();
			await click(page, "edit-person");
			const color = (n: number) => element(at(`color='${n}'`));
			await browser.wait(`${color(1)}?.checked`);
			assert.equal(await browser.evaluate(`${color(2)}.getAttribute("aria-label")`), "Orange, Theo");
			// Meanwhile, elsewhere.
			await elsewhere(page, (store, ctx) =>
				store.changePerson(
					{ family: family.family, person: family.people.get("Nora")!, change: { heightCm: 171 } },
					ctx,
				),
			);
			await browser.evaluate(`${color(1)}.focus()`);
			const right = { key: "ArrowRight", code: "ArrowRight", windowsVirtualKeyCode: 39 };
			for (const type of ["keyDown", "keyUp"]) await browser.call("Input.dispatchKeyEvent", { type, ...right });
			await browser.wait(`${color(2)}.checked`);
			await click(page, "save-person");
			await gone(page, "edit");
			const [nora] = await peopleOf(family);
			assert.deepEqual([nora!.color, nora!.heightCm], [2, 171]);
		});

		it("takes over the reader's account once that is confirmed, and Me is theirs", async () => {
			const { browser } = page;
			const family = await asNora();
			const accounts = async () => [await accountOf(family, "Nora"), await accountOf(family, "Theo")];
			const readers = `accounts] [data-health-account=${JSON.stringify(page.as.name)}`;
			await click(page, "tab=family");
			await click(page, "person=Theo");
			await click(page, "edit-person");
			await click(page, "account-row");
			await click(page, readers);
			await browser.wait(`${element("[data-things-confirm-go]")} !== null`);
			assert.deepEqual(await accounts(), [page.as.person, null]);
			await browser.click("[data-things-confirm-go]");
			await gone(page, "accounts");
			assert.deepEqual(await accounts(), [null, page.as.person]);
			// Chosen again it is still theirs, and nothing is asked.
			await click(page, "account-row");
			await click(page, readers);
			await gone(page, "accounts");
			await browser.back();
			await there(page, "tab=me][aria-current=page");
			assert.equal(await weight(), "83.9");
		});

		it("is removed once that is confirmed", async () => {
			const family = await asNora();
			await click(page, "tab=family");
			await click(page, "person=Leo");
			await click(page, "edit-person");
			await click(page, "remove");
			await page.browser.click("[data-things-confirm-go]");
			await there(page, "family");
			assert.deepEqual(
				(await peopleOf(family)).map(({ name }) => name),
				["Nora", "Theo", "Mia"],
			);
		});
	});
});

describe("the page of someone who may not do everything", { skip: BROWSER_SKIP }, () => {
	shareAPage(async (server) => person(server, { name: "Vera", in: [await piOf(server)], role: "viewer" }, context));

	const become = async (role: "viewer" | "participant") => {
		const things = await thingsStore(page.server.host, context);
		const party = { kind: "person", person: page.as.person } as const;
		const by = { kind: "plugin", plugin: healthPlugin.name } as const;
		await things.setRole(
			{ workspace: await piOf(page.server), party, role, source: { kind: "manual" }, by },
			context,
		);
	};

	it("shows a Viewer everyone, and no way to change anything", async () => {
		await become("viewer");
		const { address, secret } = await withFamily(page);
		const changes = `[${["its-me", "its-them", "someone-else", "add-someone", "edit-person", "change-whose", "delete"]
			.map((name) => JSON.stringify(at(name)))
			.join()}].filter((one) => document.querySelector(one))`;
		await page.open(address);
		await wholeFamily(page);
		await stepOn(page, secret, { weightKg: 12.5 });
		await there(page, "asked");
		assert.deepEqual(await page.browser.evaluate(changes), []);
		await click(page, "person=Nora");
		await click(page, "row");
		await there(page, "weigh-in");
		assert.deepEqual(await page.browser.evaluate(changes), []);
	});

	it("lets a Participant change a person, but not remove them", async () => {
		await become("participant");
		await asNora();
		await click(page, "edit-person");
		await there(page, "account-row");
		assert.ok(!(await isThere("remove")));
	});

	it("tells a Participant that an Admin can set it up", async () => {
		await become("participant");
		const { address } = await newFamily(page);
		await page.open(address);
		await there(page, "not-set-up");
		assert.match(await text(), /Admin/);
		assert.ok(!(await isThere("start")));
		await page.open(`${address}/settings`);
		await shows(page, "for Admins");
		assert.ok(!(await isThere("settings")));
	});
});

describe("the page of someone who has only the family", { skip: BROWSER_SKIP }, () => {
	shareAPage((server) => person(server, { name: "Rosa" }, context));

	it("is on their home once they are let in, and is where a reload and Back find it", async () => {
		const { browser } = page;
		const { family } = await withFamily(page, "Nora");
		await page.open(`/?app=${HealthApp}`);
		await there(page, "no-family");
		await letIn(page, family);

		await page.open("/");
		await browser.click(`[data-app-tile="${HealthApp}"]`);
		await there(page, "weight-card");
		await click(page, "tab=family");
		await click(page, "person=Leo");
		await there(page, "person-page=Leo");
		await browser.reload();
		await there(page, "person-page=Leo");
		await isInApp();
		await browser.back();
		await wholeFamily(page);
		await browser.back();
		await there(page, "weight-card");
		await browser.back();
		await browser.wait(`${element("[data-home-guest]")} !== null`);
	});
});

/** The made-up family with the reader as Nora, on her page. */
async function asNora(): Promise<MadeFamily> {
	const family = await withFamily(page, "Nora");
	await page.open(family.address);
	await there(page, "weight-card");
	return family;
}

/** Someone is added elsewhere. */
const add = ({ family }: MadeFamily, name: string) => {
	const details = { sex: "female", bornOn: "1990-06-15", heightCm: 170 } as const;
	return elsewhere(page, (store, ctx) => store.addPerson({ family, account: null, name, details, color: 5 }, ctx));
};

// What is saved.

const peopleOf = ({ family }: MadeFamily) =>
	elsewhere(page, async (store, ctx) => (await store.people.ofFamily.page({ family }, 20, ctx)).items);

/** The latest first. */
const weighInsOf = ({ family }: MadeFamily) =>
	elsewhere(page, async (store, ctx) => (await store.weighIns.newest.page({ family }, 10, ctx)).items);

const accountOf = async (family: MadeFamily, name: string) => {
	const people = await peopleOf(family);
	return people.find((one) => one.name === name)?.account;
};

/** Whose the latest weigh-in of `kg` is; `null`: nobody has said yet; `undefined`: there is none. */
async function ownerOf(family: MadeFamily, kg: number): Promise<string | null | undefined> {
	const weighIn = (await weighInsOf(family)).find(({ weight }) => weight === Math.round(kg * 10));
	if (!weighIn?.person) return weighIn?.person;
	return (await peopleOf(family)).find(({ person }) => person === weighIn.person)?.name;
}

// What the page shows.

const beforeLoad = async (source: string) => void ends.push(await beforeEachLoad(page, source));
/** With nothing of another app around it. */
const isInApp = () => page.browser.wait(`new URL(location.href).searchParams.get("app") === "${HealthApp}"`);
const isThere = (name: string) => page.browser.evaluate<boolean>(`${element(at(name))} !== null`);
const count = (name: string) => `document.querySelectorAll(${JSON.stringify(at(name))}).length`;
const text = () => page.browser.evaluate<string>("document.body.textContent");
const texts = (selector: string) =>
	page.browser.evaluate<string[]>(
		`[...document.querySelectorAll(${JSON.stringify(selector)})].map((one) => one.textContent.replaceAll("\\u00a0", " "))`,
	);
/** What each `name` says of itself, in their order. */
const all = (name: string) =>
	page.browser.evaluate<string[]>(
		`[...document.querySelectorAll("${at(name)}")].map((one) => one.getAttribute("data-health-${name}"))`,
	);
const bmi = `${element(at("bmi"))}?.dataset.healthBmi`;
/** The large one, in kg. */
const weight = () => page.browser.evaluate<string>(`${element(at("weight"))}.dataset.healthWeight`);

/** Looks at `look` in each frame from here on. */
const watching = (look: string) => `{
	const seen = (window.seen = new Set());
	(function frame() {
		const one = ${look};
		if (one !== undefined) seen.add(one);
		if (window.seen === seen) requestAnimationFrame(frame);
	})();
}`;
const watch = (look: string) => page.browser.evaluate(watching(look));
/** What it was, each once and but for `undefined`, the frame that is there included. */
const seen = () =>
	page.browser.evaluate<unknown[]>(
		"new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(() => resolve([...window.seen]))))",
	);

type Place = { readonly x: number; readonly y: number };

/** Its middle. */
async function placeOf(selector: string): Promise<Place> {
	const { x, y, width, height } = await page.browser.box(selector);
	return { x: x + width / 2, y: y + height / 2 };
}

/** On whatever lies there. */
async function pressAt(place: Place): Promise<void> {
	for (const type of ["mousePressed", "mouseReleased"])
		await page.browser.call("Input.dispatchMouseEvent", { type, ...place, button: "left", clickCount: 1 });
}

/** A press at `place`, or else on `name`, in the very frame in which `name` comes, however slow the machine is. */
const pressAsItComes = (name: string, place?: Place) =>
	page.browser.evaluate(`void (window.pressed = new Promise((resolve) => {
		(function look() {
			const one = ${element(at(name))};
			if (one === null) return requestAnimationFrame(look);
			const { x, y, width, height } = one.getBoundingClientRect();
			const place = ${JSON.stringify(place ?? null)} ?? { x: x + width / 2, y: y + height / 2 };
			document.elementFromPoint(place.x, place.y).click();
			resolve();
		})();
	}))`);

/** It was, and what it did is done. */
async function pressed(): Promise<void> {
	await page.browser.evaluate("window.pressed");
	await still(page);
}
