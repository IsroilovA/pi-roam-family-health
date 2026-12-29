// A picture of every screen, to look at: in each language, at 360, 390 and 1280 px, light and dark. It checks nothing.
//
//   npm run pictures -- [en|ru|uz|360|390|1280 …]
//   npm run pictures -- readme
//
// Only those named, or all of them. They go to `/tmp/pi-roam-shots`, as `health-<screen>-<language>-<width>-<scheme>.png`.
// `readme` takes the README's own anew instead, into `docs/images`.
import { writeFile } from "node:fs/promises";
import { join } from "node:path";
import { BACKGROUND_CONTEXT as context } from "@earendil-works/pi-roam/v1";
import { OneThing } from "@earendil-works/pi-roam/v1/server";
import { DESKTOP, type OpenedPage, PHONE, person, SHOTS } from "@earendil-works/pi-roam/v1/testing";
import { HealthToolsKind } from "../agents/tools-kind.ts";
import { HealthApp } from "../family/family.ts";
import { piOf } from "../test/family-server.ts";
import {
	at,
	beforeEachLoad,
	click,
	element,
	gone,
	letIn,
	newFamily,
	openHealth,
	post,
	speaking,
	stepOn,
	still,
	there,
	turn,
	wholeFamily,
	withFamily,
} from "../test/page-tools.ts";
import { ANNES, BAREFOOT, BAREFOOT_SECOND, BENS } from "../test/real-packets.ts";

const only = process.argv.slice(2);
const chosen = (all: readonly string[]) =>
	all.some((one) => only.includes(one)) ? all.filter((one) => only.includes(one)) : all;

const README = join(import.meta.dirname, "../docs/images");

type Shot = (screen: string) => Promise<void>;

async function pictures(language: string, width: number): Promise<void> {
	const viewport = width === DESKTOP.width ? DESKTOP : { ...PHONE, width };
	const walk = async (as: Parameters<typeof openHealth>[0], fn: (page: OpenedPage, shot: Shot) => Promise<void>) => {
		const page = await openHealth(as);
		const { browser } = page;
		try {
			await browser.size(viewport);
			await beforeEachLoad(page, speaking(language));
			const look = (scheme: string) =>
				browser.call("Emulation.setEmulatedMedia", {
					features: [
						{ name: "prefers-color-scheme", value: scheme },
						// So that nothing has to come to rest.
						{ name: "prefers-reduced-motion", value: "reduce" },
					],
				});
			await look("light");
			await fn(page, async (screen) => {
				for (const scheme of ["dark", "light"]) {
					await look(scheme);
					await still(page);
					await browser.screenshot(join(SHOTS, `health-${screen}-${language}-${width}-${scheme}.png`));
					isStuck.refresh();
				}
			});
		} finally {
			await page.close(context);
		}
	};
	await walk(undefined, ofItsAdmin);
	await walk(
		async (server) => person(server, { name: "Vera", in: [await piOf(server)], role: "viewer" }, context),
		ofAViewer,
	);
	await walk((server) => person(server, { name: "Rosa" }, context), ofSomeoneWithTheFamilyAlone);
}

async function ofItsAdmin(page: OpenedPage, shot: Shot): Promise<void> {
	const { browser } = page;
	const confirm = `${element("[data-things-confirm-go]")} !== null`;

	await page.open((await newFamily(page)).address);
	await there(page, "start");
	await shot("not-set-up");
	await click(page, "start");
	await there(page, "waiting");
	await shot("setup");
	await click(page, "make-secret");
	await there(page, "secret");
	const secret = await browser.text("[data-health-secret] code");
	await post(page, secret, [BAREFOOT]);
	await browser.type(at("key"), BENS.key);
	await click(page, "save-key");
	await there(page, "problem=notOpened");
	await shot("setup-wrong-key");
	await browser.type(at("key"), ANNES.key);
	await click(page, "save-key");
	await there(page, "ready");
	await click(page, "details");
	await there(page, "packet");
	await shot("setup-ready");
	await browser.evaluate(`${element(at("time-zone"))}.scrollIntoView({ block: "end" })`);
	await shot("setup-end");
	await click(page, "time-zone");
	await there(page, "zone");
	await shot("time-zone");
	await browser.back();
	await gone(page, "zone");
	await click(page, "to-family");
	await there(page, "new-here");
	await shot("start-with-you");
	await click(page, "new-here");
	await click(page, "sex=male");
	await turn(page, "born-on", "year", "1996");
	await shot("add-me");
	await turn(page, "height", "height", "175");
	await click(page, "add-person");
	await there(page, "weight-card");
	await shot("before-the-first");
	await post(page, secret, [BAREFOOT, BAREFOOT_SECOND]);
	await there(page, "first-values");
	await shot("first-weigh-in");

	await page.open((await withFamily(page)).address);
	await there(page, "which");
	await shot("which-is-you");

	await page.open(await agentTools(page));
	await browser.wait(`${element("[data-switch=give]")} !== null`);
	await shot("agent-tools");

	const family = await withFamily(page, "Nora");
	await person(page.server, { name: "Ada", in: [await piOf(page.server)], role: "participant" }, context);
	await page.open(family.address);
	await there(page, "value");
	await shot("me");
	await click(page, "row");
	await there(page, "weigh-in");
	await shot("weigh-in");
	await click(page, "change-whose");
	await there(page, "whose");
	await shot("whose");
	await click(page, "whose] [data-health-delete");
	await browser.wait(confirm);
	await shot("delete");
	await page.open(family.address);
	await browser.click(`${at("value=water")} button`);
	await click(page, "all-values");
	await browser.evaluate(`${element(at("value=water"))}.scrollIntoView({ block: "start" })`);
	await shot("values");
	await browser.click(`${at("value=bmi")} button`);
	await browser.evaluate(`${element(at("value=bmi"))}.scrollIntoView({ block: "center" })`);
	await shot("bmi");
	await click(page, "edit-person");
	await there(page, "edit");
	await shot("edit");
	await browser.back();

	await browser.evaluate(`${element(at("tab=family"))}.click()`);
	await wholeFamily(page);
	await shot("family");
	await click(page, "add-someone");
	await there(page, "account=Ada");
	await shot("add-who");
	await click(page, "account=Ada");
	await there(page, "add-person");
	await shot("add-someone");
	await page.open(family.address);
	await click(page, "tab=family");
	await click(page, "person=Leo");
	await there(page, "person-page=Leo");
	await shot("person");
	await click(page, "edit-person");
	await click(page, "account-row");
	await there(page, "accounts");
	await shot("accounts");
	await click(page, `accounts] [data-health-account=${JSON.stringify(page.as.name)}`);
	await browser.wait(confirm);
	await shot("move-account");

	await page.open(family.address);
	await there(page, "weight-card");
	await stepOn(page, family.secret, { weightKg: 83.8 });
	await there(page, "stepped-on");
	await shot("stepped-on");
	await stepOn(page, family.secret, { weightKg: 60.6, pulse: 71, ohm: 562 }, { ohm: 506 });
	await there(page, "asked");
	await shot("asked");
	await click(page, "its-me");
	await there(page, "first-values");
	await shot("live");
	await browser.evaluate(`${element(at("trend=weight"))}.focus({ preventScroll: true })`);
	await browser.call("Input.dispatchKeyEvent", { type: "keyDown", key: "Home", code: "Home" });
	await shot("read");
	await stepOn(page, family.secret, { weightKg: 60.2 });
	await click(page, "its-me");
	await there(page, "value=bmi");
	await shot("socks");
	await click(page, "row");
	await there(page, "weigh-in");
	await shot("weigh-in-in-socks");
	await browser.back();
	await gone(page, "weigh-in");
	await stepOn(page, family.secret, { weightKg: 95.3, pulse: 70, ohm: 480 }, { ohm: 430 });
	await click(page, "tab=family");
	await click(page, "open-asked");
	await click(page, "see-values");
	await click(page, "sex=male");
	await there(page, "values");
	await shot("guest");

	await page.open("/");
	// Pi's home takes some seconds to show its tiles.
	// On a phone a new Pi asks for a model provider first, over everything.
	await browser.wait(`innerWidth > 800 || ${element("[role=dialog]")} !== null`);
	await browser.escape();
	await browser.settled("[data-app-tile='aisroilov.health.tile']");
	await shot("home");
	await browser.evaluate(`${element("[data-app-tile='aisroilov.health.tile']")}.click()`);
	await there(page, "tab");
	await shot("app");
}

/** Where Pi's settings say which of the family's tools agents have. */
const agentTools = ({ server }: OpenedPage) =>
	server.host.root(async (ctx) => {
		const { thing } = await ctx.get(OneThing, { kind: HealthToolsKind.name });
		return `/at/w/${await piOf(server)}/t/${thing.value}/settings`;
	}, context);

async function ofAViewer(page: OpenedPage, shot: Shot): Promise<void> {
	const nothing = await newFamily(page);
	await page.open(nothing.address);
	await there(page, "not-set-up");
	await shot("needs-admin");
	const family = await withFamily(page);
	await page.open(family.address);
	await wholeFamily(page);
	await stepOn(page, family.secret, { weightKg: 12.5 });
	await there(page, "asked");
	await shot("viewer");
}

async function ofSomeoneWithTheFamilyAlone(page: OpenedPage, shot: Shot): Promise<void> {
	await page.open(`/?app=${HealthApp}`);
	await there(page, "no-family");
	await shot("no-family");
	const { family } = await withFamily(page, "Nora");
	await letIn(page, family);
	await page.open("/");
	await page.browser.settled(`[data-app-tile="${HealthApp}"]`);
	await shot("guest-home");
	await page.browser.click(`[data-app-tile="${HealthApp}"]`);
	await there(page, "value");
	await shot("guest-app");
}

/** Each is two pages of a phone side by side, without Pi's bar, in English, light and dark. */
async function readmePictures(): Promise<void> {
	const page = await openHealth(async (server) =>
		person(server, { name: "Nora", in: [await piOf(server)], role: "admin" }, context),
	);
	const { browser } = page;
	const size = { ...PHONE, height: 860 };
	const [width, height] = [PHONE.width, 790];
	const capture = async (options: object) =>
		((await browser.call("Page.captureScreenshot", options)) as { readonly data: string }).data;
	/** The pages by scheme, as a phone shows them. */
	const shots = new Map<string, string>();
	const schemes = ["dark", "light"] as const;
	const look = (scheme: string) =>
		browser.call("Emulation.setEmulatedMedia", { features: [{ name: "prefers-color-scheme", value: scheme }] });
	const shot = async (screen: string) => {
		for (const scheme of schemes) {
			await look(scheme);
			await still(page);
			// The ring around today, which goes on for a while, always as wide.
			await browser.evaluate(`void document.getAnimations().forEach((one) => {
				if (one.playState !== "running") return;
				one.pause();
				one.currentTime = 1500;
			})`);
			const { y } = await browser.box("nav:has([data-health-tab])");
			const clip = { x: 0, y: y - 12, width, height, scale: 2 };
			shots.set(`${screen}-${scheme}`, await capture({ format: "png", clip }));
		}
	};
	try {
		await browser.size(size);
		await beforeEachLoad(page, speaking("en"));
		const { address, secret } = await withFamily(page, "Nora");
		await page.open(address);
		await there(page, "value");
		await shot("me");
		await click(page, "tab=family");
		await wholeFamily(page);
		await shot("family");
		await click(page, "tab=me");
		await stepOn(page, secret, { weightKg: 60.6, pulse: 71, ohm: 562 }, { ohm: 506 });
		await there(page, "asked");
		await shot("asked");
		await click(page, "its-me");
		await there(page, "first-values");
		await shot("live");

		await browser.call("Page.navigate", { url: "about:blank" });
		await browser.wait(`location.href === "about:blank" && document.body !== null`);
		await browser.call("Emulation.setDefaultBackgroundColorOverride", { color: { r: 0, g: 0, b: 0, a: 0 } });
		const whole = { width: 2 * width + 40, height: height + 8 };
		await browser.size({ ...PHONE, ...whole });
		for (const [name, ...screens] of [
			["me-and-family", "me", "family"],
			["step-on", "asked", "live"],
		] as const)
			for (const scheme of schemes) {
				const frames = screens.map(
					(screen) =>
						`<img src="data:image/png;base64,${shots.get(`${screen}-${scheme}`)}" style="width: ${width}px; height: ${height}px; border: 1px solid rgb(128 128 128 / 35%); border-radius: 32px">`,
				);
				await browser.evaluate(`document.body.style = "display: flex; gap: 30px; margin: 3px"`);
				await browser.evaluate(`void (document.body.innerHTML = ${JSON.stringify(frames.join(""))})`);
				await browser.evaluate("Promise.all([...document.images].map((one) => one.decode())).then(() => {})");
				await still(page);
				const data = await capture({ format: "webp", quality: 90, clip: { x: 0, y: 0, ...whole, scale: 2 } });
				await writeFile(join(README, `${name}-${scheme}.webp`), data, "base64");
			}
	} finally {
		await page.close(context);
	}
}
/** A screen that doesn't come is waited for without an end. */
const isStuck = setTimeout(() => {
	console.error("No picture for a minute: a screen didn't come.");
	process.exit(1);
}, 60_000);

if (only.includes("readme")) await readmePictures();
else {
	const widths = chosen(["360", "390", "1280"]).map(Number);
	for (const language of chosen(["en", "ru", "uz"]))
		await Promise.all(widths.map((width) => pictures(language, width)));
}
clearTimeout(isStuck);
console.log(`They are in ${only.includes("readme") ? README : SHOTS}`);
