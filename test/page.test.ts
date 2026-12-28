// The scale's page on a whole Pi in a real browser, with the real packets: from its settings to the body values.
import assert from "node:assert/strict";
import { cpSync, mkdtempSync, rmSync } from "node:fs";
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
import { ScaleKind } from "../scale/scale.ts";
import { packetData } from "./made-packets.ts";
import { ANNES, BAREFOOT, BAREFOOT_SECOND, BENS } from "./real-packets.ts";

const ROOT = fileURLToPath(new URL("../", import.meta.url));

/** A copy of the plugin without its development packages: a Pi refuses a plugin folder that holds the Pi itself. */
const PLUGIN = mkdtempSync(join(tmpdir(), "pi-roam-miscale-plugin-"));
const LEFT_OUT = [join(ROOT, "node_modules"), join(ROOT, "board"), join(ROOT, ".git")];
cpSync(ROOT, PLUGIN, { recursive: true, filter: (path) => !LEFT_OUT.includes(path) });
process.on("exit", () => rmSync(PLUGIN, { recursive: true, force: true }));

for (const [name, viewport, colorScheme] of [
	["desktop", DESKTOP, "light"],
	["phone", PHONE, "dark"],
] as const)
	it(`shows a weigh-in as it comes in, once it is set up (${name})`, { skip: BROWSER_SKIP }, async () => {
		const page = await opened(viewport, owner, colorScheme);
		const { browser } = page;
		const shot = (of: string) => browser.screenshot(join(SHOTS, `miscale-${of}-${name}.png`));
		try {
			const scale = await scaleOf(page);
			await page.open(scale);
			await shows(page, "Set up the scale");
			await shot("empty");

			await browser.click("[data-miscale-set-up]");
			await browser.click("[data-miscale-make-secret]");
			await browser.wait(`document.querySelector("[data-miscale-secret] code") !== null`);
			const secret = await browser.evaluate<string>(
				`document.querySelector("[data-miscale-secret] code").textContent`,
			);
			await shot("settings");
			await post(page, secret, BAREFOOT);
			await browser.wait(`document.querySelector("[data-miscale-problem=noKey]") !== null`);
			await browser.type("[data-miscale-key]", BENS.key);
			await browser.click("[data-miscale-save]");
			await browser.wait(`document.querySelector("[data-miscale-problem=notOpened]") !== null`);
			await shot("wrong-key");
			await browser.type("[data-miscale-key]", ANNES.key);
			await browser.click("[data-miscale-save]");
			await browser.wait(`document.querySelector("[data-miscale-problem]") === null`);
			assert.ok(await browser.evaluate(`!document.documentElement.outerHTML.includes("${ANNES.key}")`));

			await page.open(scale);
			for (const said of ["69.9 kg", "92 bpm", "543.2 Ω", "The second impedance is still missing."])
				await shows(page, said);
			assert.ok(await browser.evaluate(`!document.body.textContent.includes("${secret}")`), "shown once");
			await post(page, secret, BAREFOOT_SECOND);
			await shows(page, "497.6 Ω");
			await shows(page, "Enter height, age and sex for these.");
			await browser.type("[data-miscale-height]", "175");
			await browser.type("[data-miscale-age]", "30");
			await browser.click("[data-miscale-sex]");
			await browser.click("[data-pick-option=male]");
			await browser.wait(`document.querySelector("[data-miscale-body=bmi]")?.textContent.includes("22.8") === true`);
			await shot("weigh-in");

			await browser.click("[data-miscale-details]");
			await browser.wait(`document.querySelectorAll("[data-miscale-packet]").length === 2`);
			await shows(page, BAREFOOT_SECOND);
			await browser.evaluate(`document.querySelector("[data-miscale-packet]").scrollIntoView({ block: "center" })`);
			await browser.settled("[data-miscale-packet]");
			await shot("details");
			// The next one has no second impedance yet: no body values, rather than some with the impedance before.
			await post(page, secret, packetData(ANNES, 12, { time: 1_744_250_700, weightKg: 71.2, pulse: 80, ohm: 530 }));
			await shows(page, "The second impedance is still missing.");
			assert.equal(await browser.evaluate(`document.querySelector("[data-miscale-weight]").textContent`), "71.2 kg");
			assert.ok(await browser.evaluate(`document.querySelector("[data-miscale-body]") === null`));
			assert.ok(
				await browser.evaluate(`document.documentElement.scrollWidth <= document.documentElement.clientWidth`),
				"nothing is wider than the page",
			);
		} finally {
			await page.close(context);
		}
	});

it("shows a Viewer the scale, and no way to change its settings", { skip: BROWSER_SKIP }, async () => {
	const page = await opened(DESKTOP, async (server) => {
		const workspace = await piOf(server);
		return person(server, { name: "Vera", in: [workspace], role: "viewer" }, context);
	});
	try {
		const scale = await scaleOf(page);
		await page.open(scale);
		await shows(page, "Set up the scale");
		await page.open(`${scale}/settings`);
		await shows(page, "Not entered");
		assert.ok(
			await page.browser.evaluate(
				`document.querySelector("[data-miscale-settings] button, [data-miscale-settings] input") === null`,
			),
		);
	} finally {
		await page.close(context);
	}
});

const opened = (viewport: Viewport, as: Parameters<typeof openPage>[0]["as"], colorScheme?: "light" | "dark") =>
	openPage({ plugins: [PLUGIN], as, viewport, ...(colorScheme === undefined ? {} : { colorScheme }) }, context);

const piOf = (server: TestServer) => server.host.root(async (ctx) => (await ctx.get(Things, {})).pi({}, ctx), context);

/** A new scale's address. */
async function scaleOf({ server }: OpenedPage): Promise<string> {
	const workspace = await piOf(server);
	const { thing } = await server.host.root(async (ctx) => {
		const by = { kind: "system", as: "owner" } as const;
		const things = await ctx.get(Things, {});
		return makeThing(things, ScaleKind, { workspace, name: "Bathroom", input: {}, by }, ctx);
	}, context);
	return `/at/w/${workspace}/t/${thing}`;
}

async function post({ origin }: OpenedPage, secret: string, data: string): Promise<void> {
	const packets = [{ address: ANNES.address, data, rssi: -60, age: 0 }];
	const answer = await fetch(`${origin}/x/aisroilov.miscale/packets`, {
		method: "POST",
		headers: { "x-board-secret": secret },
		body: JSON.stringify({ packets }),
	});
	assert.equal(answer.status, 200);
}

const shows = ({ browser }: OpenedPage, text: string) =>
	browser.wait(`document.body.textContent.includes(${JSON.stringify(text)})`);
