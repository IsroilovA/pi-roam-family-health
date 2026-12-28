// The family's page on a whole Pi in a real browser: from an empty one to a family with a history, at both widths. What a
// rule says is tested where the rule is; here is that people can see it and do it, and that Back works.
import assert from "node:assert/strict";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { it } from "node:test";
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
import { packet } from "./family-server.ts";
import { addMade, FAMILY } from "./made-family.ts";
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
			const { address } = await newFamily(page);
			await page.open(address);
			await there(page, "not-set-up");
			await shot("empty");
			await browser.click("[data-health-start]");
			await there(page, "waiting");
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
			// Who stepped on before the key was right is there too, and it can only be them.
			await browser.click("[data-health-its-me]");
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
				await there(page, "hero");
				await browser.wait(`document.querySelectorAll("[data-health-value]").length === 4`);
				await shot("me");
				// It is asked once.
				await page.open(address);
				await there(page, "hero");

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
				await there(page, "tab=me][aria-current=page");
			});
		},
	);

	it(`says who stepped on, and asks whose it is (${name})`, { skip: BROWSER_SKIP }, async () => {
		await onPage(shown, async (page) => {
			const { browser } = page;
			const shot = shotsOf(page, name);
			const { address, secret } = await withFamily(page, "Nora");
			await page.open(address);
			await there(page, "hero");

			await stepOn(page, secret, { weightKg: 83.8, pulse: 64, ohm: 470 });
			await there(page, "banner");
			await shows(page, "Theo just stepped on");
			await shot("banner");

			// Nora's and Mia's are 3 kg from this one.
			await stepOn(page, secret, { weightKg: 60.6, pulse: 71, ohm: 562 }, { ohm: 506 });
			await there(page, "asked='60.6'");
			await there(page, "asks");
			await shot("asked");
			await browser.click("[data-health-its-me]");
			await there(page, "weight='60.6'");
			await there(page, "first-values");
			await gone(page, "asked");
			await shot("live");

			// A guest: nobody of the family's, so only the family tab asks.
			await stepOn(page, secret, { weightKg: 95.3, pulse: 70, ohm: 480 }, { ohm: 430 });
			await there(page, "asks");
			await gone(page, "asked");
			await browser.click("[data-health-tab=family]");
			await browser.click("[data-health-asked='95.3'] [data-health-open-asked]");
			await browser.click("[data-health-see-values]");
			await browser.click("[data-health-sex=male]");
			await there(page, "values");
			await shot("guest");
			await browser.click("[data-health-keep]");
			await browser.click("[data-health-account='']");
			await browser.type("[data-health-name]", "Bert");
			await browser.click("[data-health-add-person]");
			await there(page, "person=Bert");
			await gone(page, "asked");

			// The cat, in socks and a while ago: a line until someone presses it.
			await stepOnAt(page, secret, 11 * 60_000, { weightKg: 12.5 });
			await browser.wait(`document.querySelector("button[data-health-asked='12.5']") !== null`);
			await shot("asked-line");
			await browser.click("[data-health-asked]");
			await browser.click("[data-health-open-asked]");
			await shows(page, "Body values need bare feet");
			await browser.click("[data-health-weigh-in] [data-health-delete]");
			await browser.click("[data-things-confirm-go]");
			await gone(page, "asked");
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
			await browser.click("[data-health-sex=female]");
			await turn(page, "born-on", "year", "1955");
			await turn(page, "height", "height", "159");
			await shot("add-someone");
			await browser.click("[data-health-add-person]");
			await there(page, "person-page=Ada");

			await browser.click("[data-health-back]");
			await browser.click("[data-health-person=Theo]");
			await there(page, "person-page=Theo");
			await browser.click("[data-health-edit-person]");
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
			await there(page, "tab=me][aria-current=page");
			assert.equal(await weight(page), "83.9");

			await browser.click("[data-health-edit-person]");
			await browser.click("[data-health-remove]");
			await browser.click("[data-things-confirm-go]");
			await gone(page, "edit");
			await browser.click("[data-health-tab=family]");
			await browser.wait(`document.querySelectorAll("[data-health-person]").length === 4`);
		});
	});
}

for (const [locale, me, kg] of [
	["ru-RU", "Я", "кг"],
	["uz-UZ", "Men", "kg"],
] as const)
	it(`speaks ${locale} where the device does`, { skip: BROWSER_SKIP }, async () => {
		await onPage({ viewport: PHONE }, async (page) => {
			const { browser } = page;
			const shot = shotsOf(page, locale);
			const { address, secret } = await withFamily(page, "Nora");
			await browser.call("Page.addScriptToEvaluateOnNewDocument", {
				source: `Object.defineProperty(navigator, "languages", { get: () => ["${locale}"] })`,
			});
			await page.open(address);
			await there(page, "hero");
			assert.equal(await browser.evaluate(`document.querySelector("[data-health-tab=me]").textContent`), me);
			await shows(page, ` ${kg}`);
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

it("opens the family seen last from Pi's home", { skip: BROWSER_SKIP }, async () => {
	await onPage({ viewport: DESKTOP }, async (page) => {
		await newFamily(page);
		const { address } = await withFamily(page, "Nora");
		await newFamily(page);
		await page.open(address);
		await there(page, "hero");
		await page.open("/");
		const tile = `document.querySelector("[data-app-tile='aisroilov.health.tile']")`;
		await page.browser.wait(`${tile} !== null`);
		await page.browser.screenshot(join(SHOTS, "health-home-desktop.png"));
		await page.browser.evaluate(`${tile}.click()`);
		await there(page, "hero");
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
async function withFamily(page: OpenedPage, reader?: string): Promise<{ address: string; secret: string }> {
	const { family, address } = await newFamily(page);
	const workspace = await piOf(page.server);
	const secret = await page.server.host.root(
		async (ctx) => {
			const ref = await ctx.get(FamilyKind.contract, { workspace, thing: family });
			await ref.setKey!({ key: ANNES.key }, ctx);
			return ref.makeBoardSecret!({}, ctx);
		},
		context,
		{ principal: await owner(page.server, context) },
	);
	const { person: account } = page.as;
	await addMade(
		page.server.host,
		family,
		FAMILY.map((one) => (one.name === reader ? { ...one, account } : one)),
	);
	return { address, secret };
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

const there = ({ browser }: OpenedPage, name: string) =>
	browser.wait(`document.querySelector(${JSON.stringify(`[data-health-${name}]`)}) !== null`);
const gone = ({ browser }: OpenedPage, name: string) =>
	browser.wait(`document.querySelector(${JSON.stringify(`[data-health-${name}]`)}) === null`);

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
		await new Promise((resolve) => setTimeout(resolve, 1800));
		await browser.screenshot(join(SHOTS, `health-${of}-${width}.png`));
	};
