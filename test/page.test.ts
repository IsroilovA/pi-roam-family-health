// The scale's page on a whole Pi in a real browser: from an empty scale to a family with a history, at both widths. What
// a rule says is tested where the rule is; here is that people can see it and do it, and that Back works.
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
import { xiaomiBody } from "../body/xiaomi.ts";
import { ageAt } from "../people/person.ts";
import { type ScaleId, ScaleKind } from "../scale/scale.ts";
import { addMade, FAMILY } from "./made-family.ts";
import { type Measured, packetData } from "./made-packets.ts";
import { copyPlugin } from "./plugin-copy.ts";
import { ANNES, BAREFOOT, BAREFOOT_SECOND, BENS } from "./real-packets.ts";
import { packet } from "./scale-server.ts";

const PLUGIN = mkdtempSync(join(tmpdir(), "pi-roam-miscale-plugin-"));
copyPlugin(fileURLToPath(new URL("../", import.meta.url)), PLUGIN);
process.on("exit", () => rmSync(PLUGIN, { recursive: true, force: true }));

const WIDTHS = [
	["desktop", DESKTOP, "light"],
	["phone", PHONE, "dark"],
] as const;

for (const [name, viewport, colorScheme] of WIDTHS) {
	it(`goes from an empty scale to someone's first weigh-in (${name})`, { skip: BROWSER_SKIP }, async () => {
		await onPage({ viewport, colorScheme }, async (page) => {
			const { browser } = page;
			const shot = shotsOf(page, name);
			const { address } = await newScale(page);
			await page.open(address);
			await shows(page, "Set up the scale");
			await shot("empty");

			await browser.click("[data-miscale-settings-link]");
			await browser.click("[data-miscale-make-secret]");
			await browser.wait(`document.querySelector("[data-miscale-secret] code") !== null`);
			const secret = await browser.evaluate<string>(
				`document.querySelector("[data-miscale-secret] code").textContent`,
			);
			await shot("settings");
			await post(page, secret, BAREFOOT);
			await shows(page, "Heard a scale. Enter its key");
			await browser.type("[data-miscale-key]", BENS.key);
			await browser.click("[data-miscale-save]");
			await shows(page, "the key doesn't open what it sends");
			await shot("wrong-key");
			await browser.type("[data-miscale-key]", ANNES.key);
			await browser.click("[data-miscale-save]");
			await browser.wait(`document.querySelector("[data-miscale-problem]") === null`);
			assert.ok(await browser.evaluate(`!document.documentElement.outerHTML.includes("${ANNES.key}")`));
			await browser.click("[data-miscale-details]");
			await browser.wait(`document.querySelectorAll("[data-miscale-packet]").length === 1`);
			await shot("details");

			// Who stepped on before the key was right is there, and nobody is yet.
			await page.open(address);
			await browser.wait(`document.querySelector("[data-miscale-asked='69.9']") !== null`);
			assert.ok(await browser.evaluate(`!document.body.textContent.includes("${secret}")`), "shown once");
			await browser.click("[data-miscale-someone-new]");
			await fillPerson(page, { name: "Bert", male: true, bornOn: "1996-02-03", height: "175" });
			await shot("new-person");
			await browser.click("[data-miscale-save-person]");
			await browser.wait(`document.querySelector("[data-miscale-live=Bert]") !== null`);
			await shows(page, "Welcome, Bert. Your trend starts here.");
			await post(page, secret, BAREFOOT_SECOND);
			const age = ageAt("1996-02-03", Date.now());
			const { fatPercent } = xiaomiBody({
				heightCm: 175,
				sex: "male",
				age,
				weightKg: 69.9,
				z50: 543.2,
				z250: 497.6,
			});
			await shows(page, `${fatPercent.toFixed(1)}%`);
			await shot("first-weigh-in");
			await fitsTheWidth(page);

			await browser.click("[data-miscale-see-everything]");
			await shows(page, "The trend starts here.");
			await shot("first-person");
			await browser.back();
			await browser.wait(`document.querySelector("[data-miscale-live=Bert]") !== null`);
		});
	});

	it(`shows a family, a person and a weigh-in, and Back from each (${name})`, { skip: BROWSER_SKIP }, async () => {
		await onPage({ viewport, colorScheme }, async (page) => {
			const { browser } = page;
			const shot = shotsOf(page, name);
			const { address } = await withFamily(page);
			await page.open(address);
			await browser.wait(`document.querySelectorAll("[data-miscale-person] svg").length === 3`);
			assert.deepEqual(
				await browser.evaluate(
					`[...document.querySelectorAll("[data-miscale-person]")].map((row) => row.dataset.miscalePerson)`,
				),
				["Nora", "Theo", "Mia", "Leo"],
			);
			for (const said of ["kg in 3 months", "First weigh-in", "Back after 5 months"]) await shows(page, said);
			await shot("family");
			await fitsTheWidth(page);

			await browser.click("[data-miscale-person=Nora]");
			await browser.wait(`document.querySelector("[data-miscale-chart] svg") !== null`);
			await shot("person");
			await browser.click("[data-miscale-value=water] button");
			await browser.wait(`document.querySelectorAll("[data-miscale-chart] svg").length === 2`);
			await shows(page, "Most of it is in the muscles.");
			await browser.click("[data-miscale-range=all]");
			await shows(page, "in 14 months");
			await browser.click("[data-miscale-all-values]");
			await browser.wait(`document.querySelectorAll("[data-miscale-value]").length === 12`);
			await shot("person-all");
			await fitsTheWidth(page);

			// The chart by its keys: the one before the last.
			const last = await weight(page);
			await browser.evaluate(`document.querySelector("[data-miscale-chart]").focus()`);
			await browser.call("Input.dispatchKeyEvent", { type: "keyDown", key: "ArrowLeft", code: "ArrowLeft" });
			await browser.wait(`document.querySelector("[data-miscale-weight]").dataset.miscaleWeight !== "${last}"`);
			assert.match(
				await browser.evaluate<string>(`document.activeElement.getAttribute("aria-valuetext")`),
				/^\d+\.\d kg, /,
			);

			await browser.click("[data-miscale-row]");
			await browser.wait(`document.querySelector("[data-miscale-weigh-in]") !== null`);
			await browser.settled("[data-miscale-weigh-in]");
			await shot("weigh-in");
			await browser.back();
			await browser.wait(`document.querySelector("[data-miscale-weigh-in]") === null`);
			assert.ok(await browser.evaluate(`document.querySelector("[data-miscale-person-screen=Nora]") !== null`));
			await browser.reload();
			await browser.wait(`document.querySelector("[data-miscale-person-screen=Nora] svg") !== null`);
			await browser.back();
			await browser.wait(`document.querySelectorAll("[data-miscale-person]").length === 4`);
		});
	});

	it(`corrects whose a weigh-in is, and deletes (${name})`, { skip: BROWSER_SKIP }, async () => {
		await onPage({ viewport, colorScheme }, async (page) => {
			const { browser } = page;
			const shot = shotsOf(page, name);
			const { address, secret } = await withFamily(page);
			await page.open(address);
			await browser.wait(`document.querySelectorAll("[data-miscale-person]").length === 4`);
			await stepOn(page, secret, { weightKg: 62.4, pulse: 70, ohm: 560 }, { ohm: 504 });
			await browser.wait(`document.querySelector("[data-miscale-live=Nora]") !== null`);
			assert.ok(await browser.evaluate(`document.querySelector("[data-miscale-person=Nora]") === null`), "once");
			await browser.wait(`/Fat\\d+\\.\\d%/.test(document.querySelector("[data-miscale-live]").textContent)`);
			await shot("live");
			await browser.click("[data-miscale-not-them]");
			await browser.settled("[data-miscale-whose]");
			await shot("whose");
			await browser.click("[data-miscale-whose] [data-miscale-choice=Mia]");
			await browser.wait(`document.querySelector("[data-miscale-live=Mia]") !== null`);
			await browser.wait(`document.querySelector("[data-miscale-whose]") === null`);

			// Socks, and somebody nobody is near to.
			await stepOn(page, secret, { weightKg: 86.3 });
			await browser.wait(`document.querySelector("[data-miscale-live=Theo]") !== null`);
			await shows(page, "Weight only this time.");
			await stepOn(page, secret, { weightKg: 12.5 });
			await browser.wait(`document.querySelector("[data-miscale-asked='12.5']") !== null`);
			await shot("asked");
			await fitsTheWidth(page);
			await browser.click("[data-miscale-nobodys]");
			await browser.click("[data-things-confirm-go]");
			await browser.wait(`document.querySelector("[data-miscale-asked]") === null`);
			await browser.wait(`document.querySelector("[data-miscale-live=Theo]") !== null`);

			// A weigh-in from its sheet, then the person themselves.
			await browser.click("[data-miscale-see-everything]");
			await browser.click("[data-miscale-row='86.3']");
			await browser.click("[data-miscale-delete]");
			await browser.click("[data-things-confirm-go]");
			await browser.wait(`document.querySelector("[data-miscale-row='86.3']") === null`);
			await browser.wait(`document.querySelector("[data-miscale-weigh-in]") === null`);
			await browser.click("[data-miscale-edit-person]");
			await browser.type("[data-miscale-name]", "Old ");
			await browser.click("[data-miscale-save-person]");
			await browser.wait(`document.querySelector("[data-miscale-person-screen='Old Theo']") !== null`);
			await browser.wait(`document.querySelector("[data-miscale-person-form]") === null`);
			await browser.click("[data-miscale-edit-person]");
			await browser.click("[data-miscale-remove-person]");
			await browser.settled("[data-things-confirm]");
			await shot("remove");
			await browser.click("[data-things-confirm-go]");
			await browser.wait(`document.querySelectorAll("[data-miscale-person], [data-miscale-live]").length === 3`);
			assert.ok(await browser.evaluate(`!document.body.textContent.includes("Theo")`));
			assert.ok(!(await browser.evaluate<string>("location.pathname")).includes("/-/"), "at the family's address");
		});
	});
}

it("opens from Pi's home", { skip: BROWSER_SKIP }, async () => {
	await onPage({ viewport: DESKTOP }, async (page) => {
		await withFamily(page);
		await page.open("/");
		await page.browser.wait(`document.querySelector("[data-app-tile='aisroilov.miscale.tile']") !== null`);
		await page.browser.evaluate(`document.querySelector("[data-app-tile='aisroilov.miscale.tile']").click()`);
		await page.browser.wait(`document.querySelectorAll("[data-miscale-person]").length === 4`);
	});
});

it("shows a Viewer everything, and no way to change it", { skip: BROWSER_SKIP }, async () => {
	const viewer = async (server: TestServer) =>
		person(server, { name: "Vera", in: [await piOf(server)], role: "viewer" }, context);
	await onPage({ viewport: DESKTOP, as: viewer }, async (page) => {
		const { browser } = page;
		const { address, secret } = await withFamily(page);
		await page.open(address);
		await browser.wait(`document.querySelectorAll("[data-miscale-person] svg").length === 3`);
		await stepOn(page, secret, { weightKg: 12.5 });
		await browser.wait(`document.querySelector("[data-miscale-asked]") !== null`);
		const changes = `document.querySelector("[data-miscale-choice], [data-miscale-someone-new], [data-miscale-nobodys], [data-miscale-add-person], [data-miscale-edit-person], [data-miscale-delete]")`;
		assert.ok(await browser.evaluate(`${changes} === null`));
		await browser.click("[data-miscale-person=Nora]");
		await browser.click("[data-miscale-row]");
		await browser.wait(`document.querySelector("[data-miscale-weigh-in]") !== null`);
		assert.ok(await browser.evaluate(`${changes} === null`));
		await page.open(`${address}/settings`);
		await shows(page, "Female · ");
		assert.ok(
			await browser.evaluate(
				`document.querySelector("[data-miscale-settings] :is(button:not([data-miscale-details]), input)") === null`,
			),
		);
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
	} finally {
		await page.close(context);
	}
}

const piOf = (server: TestServer) => server.host.root(async (ctx) => (await ctx.get(Things, {})).pi({}, ctx), context);

async function newScale({ server }: OpenedPage): Promise<{ scale: ScaleId; address: string }> {
	const workspace = await piOf(server);
	const { thing } = await server.host.root(async (ctx) => {
		const by = { kind: "system", as: "owner" } as const;
		const things = await ctx.get(Things, {});
		return makeThing(things, ScaleKind, { workspace, name: "Bathroom", input: {}, by }, ctx);
	}, context);
	return { scale: thing, address: `/at/w/${workspace}/t/${thing}` };
}

/** A scale that is set up, with the made-up family. */
async function withFamily(page: OpenedPage): Promise<{ address: string; secret: string }> {
	const { scale, address } = await newScale(page);
	const workspace = await piOf(page.server);
	const secret = await page.server.host.root(
		async (ctx) => {
			const ref = await ctx.get(ScaleKind.contract, { workspace, thing: scale });
			await ref.setKey!({ key: ANNES.key }, ctx);
			return ref.makeBoardSecret!({}, ctx);
		},
		context,
		{ principal: await owner(page.server, context) },
	);
	await addMade(page.server.host, scale, FAMILY);
	return { address, secret };
}

async function post({ origin }: OpenedPage, secret: string, ...data: string[]): Promise<void> {
	const answer = await fetch(`${origin}/x/aisroilov.miscale/packets`, {
		method: "POST",
		headers: { "x-board-secret": secret },
		body: JSON.stringify({ packets: data.map((one) => packet(one)) }),
	});
	assert.equal(answer.status, 200);
}

let packets = 0;
/** Someone steps on: each of `measured` as a packet of one weigh-in. */
const stepOn = (page: OpenedPage, secret: string, ...measured: Omit<Measured, "time">[]) => {
	const time = Math.floor(Date.now() / 1000) + packets;
	return post(page, secret, ...measured.map((one) => packetData(ANNES, packets++, { time, ...one })));
};

type Typed = { readonly name: string; readonly male: boolean; readonly bornOn: string; readonly height: string };

async function fillPerson({ browser }: OpenedPage, { name, male, bornOn, height }: Typed): Promise<void> {
	await browser.type("[data-miscale-name]", name);
	await browser.click(`[data-miscale-person-form] [data-miscale-sex=${male ? "male" : "female"}]`);
	// A date field takes no typed text: as its picker sets it.
	await browser.evaluate(`{
		const field = document.querySelector("[data-miscale-born-on]");
		Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value").set.call(field, "${bornOn}");
		field.dispatchEvent(new Event("input", { bubbles: true }));
	}`);
	await browser.type("[data-miscale-height]", height);
}

const weight = ({ browser }: OpenedPage) =>
	browser.evaluate<string>(`document.querySelector("[data-miscale-weight]").dataset.miscaleWeight`);

const shows = ({ browser }: OpenedPage, text: string) =>
	browser.wait(`document.body.textContent.includes(${JSON.stringify(text)})`);

const fitsTheWidth = async ({ browser }: OpenedPage) =>
	assert.ok(
		await browser.evaluate(`document.documentElement.scrollWidth <= document.documentElement.clientWidth`),
		"nothing is wider than the page",
	);

const shotsOf =
	({ browser }: OpenedPage, width: string) =>
	(of: string) =>
		browser.screenshot(join(SHOTS, `miscale-${of}-${width}.png`));
