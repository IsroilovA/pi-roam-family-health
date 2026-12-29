// The family's page in a real browser, as its tests and `scripts/pictures.ts` open it: the plugin copied for a Pi, made-up
// families, someone stepping on, and what a hand does on the page.
import { cpSync, mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import {
	type Ctx,
	BACKGROUND_CONTEXT as context,
	type PiRoamPrincipal,
	type Reference,
} from "@earendil-works/pi-roam/v1";
import { makeThing, Things } from "@earendil-works/pi-roam/v1/server";
import { type OpenedPage, openPage, owner, PHONE } from "@earendil-works/pi-roam/v1/testing";
import { type FamilyId, FamilyKind } from "../family/family.ts";
import { FamilyStore } from "../family/store.ts";
import type { PersonId } from "../people/person.ts";
import { packet, piOf } from "./family-server.ts";
import { addMade, FAMILY } from "./made-family.ts";
import { type Measured, packetData } from "./made-packets.ts";
import { ANNES } from "./real-packets.ts";

let plugin: string | undefined;

/** A Pi with the plugin, and its page at a phone's size, for its owner or for `as`. */
export function openHealth(as?: Parameters<typeof openPage>[0]["as"]): Promise<OpenedPage> {
	if (plugin === undefined) {
		const copy = mkdtempSync(join(tmpdir(), "pi-roam-health-plugin-"));
		// Without its development packages: a Pi refuses a plugin folder that holds a Pi itself.
		const from = fileURLToPath(new URL("../", import.meta.url));
		const leftOut = ["node_modules", "board", ".git", ".design"].map((name) => join(from, name));
		cpSync(from, copy, { recursive: true, filter: (path) => !leftOut.includes(path) });
		process.on("exit", () => rmSync(copy, { recursive: true, force: true }));
		plugin = copy;
	}
	return openPage({ plugins: [plugin], as: as ?? owner, viewport: PHONE }, context);
}

export type MadeFamily = {
	readonly family: FamilyId;
	readonly address: string;
	/** The board's. */
	readonly secret: string;
	readonly people: ReadonlyMap<string, PersonId>;
};

/** A family without a scale, and with nobody in it. */
export async function newFamily({ server }: OpenedPage): Promise<Pick<MadeFamily, "family" | "address">> {
	const workspace = await piOf(server);
	const { thing } = await server.host.root(async (ctx) => {
		const by = { kind: "system", as: "owner" } as const;
		const things = await ctx.get(Things, {});
		return makeThing(things, FamilyKind, { workspace, name: "Our family", input: {}, by }, ctx);
	}, context);
	return { family: thing, address: `/at/w/${workspace}/t/${thing}` };
}

/** The made-up family, or `made`, with its scale set up. `reader`: whoever of them the reader is. */
export async function withFamily(page: OpenedPage, reader?: string, made = FAMILY): Promise<MadeFamily> {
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
	const people = await addMade(
		page.server.host,
		family,
		made.map((one) => (one.name === reader ? { ...one, account } : one)),
	);
	return { family, address, secret, people };
}

/** Something happens to a family elsewhere, as on someone else's page. */
export const elsewhere = <T>(
	{ server }: OpenedPage,
	fn: (store: Reference<typeof FamilyStore>, ctx: Ctx<PiRoamPrincipal>) => Promise<T>,
): Promise<T> => server.host.root(async (ctx) => fn(await ctx.get(FamilyStore, {}), ctx), context);

/** What the board posts, heard `age` milliseconds ago. */
export async function post(page: OpenedPage, secret: string, data: readonly string[], age = 0): Promise<void> {
	const answer = await fetch(`${page.origin}/x/aisroilov.health/packets`, {
		method: "POST",
		headers: { "x-board-secret": secret },
		body: JSON.stringify({ packets: data.map((one) => packet(one, ANNES, age)) }),
	});
	if (answer.status !== 200) throw new Error(`the Pi answered ${answer.status}`);
}

let packets = 0;

/** Someone steps on: each of `measured` is a packet of one weigh-in. */
export function stepOn(page: OpenedPage, secret: string, ...measured: Omit<Measured, "time">[]): Promise<void> {
	const time = Math.floor(Date.now() / 1000) + packets;
	return post(
		page,
		secret,
		measured.map((one) => packetData(ANNES, packets++, { time, ...one })),
	);
}

/** `name` is one of the page's own, `data-health-<name>`. */
export const at = (name: string) => `[data-health-${name}]`;
export const element = (selector: string) => `document.querySelector(${JSON.stringify(selector)})`;

export const there = ({ browser }: OpenedPage, name: string) => browser.wait(`${element(at(name))} !== null`);
export const gone = ({ browser }: OpenedPage, name: string) => browser.wait(`${element(at(name))} === null`);
export const click = ({ browser }: OpenedPage, name: string) => browser.click(at(name));

/** A number and its word may stand together with a space that doesn't break. */
export const shows = ({ browser }: OpenedPage, text: string) =>
	browser.wait(`document.body.textContent.replaceAll("\\u00a0", " ").includes(${JSON.stringify(text)})`);

/** Everyone's card is there, with its trend. */
export const wholeFamily = ({ browser }: OpenedPage) =>
	browser.wait(`document.querySelectorAll("[data-health-person] svg").length === 4`);

/** Once what was done is drawn, and nothing moves any more but what repeats. */
export async function still({ browser }: OpenedPage): Promise<void> {
	await browser.evaluate("new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)))");
	await browser.wait(
		`document.getAnimations().every((one) => one.playState !== "running" || one.effect.getComputedTiming().iterations > 1)`,
	);
}

/** Opens `field` and types into one of its wheels. */
export async function turn(page: OpenedPage, field: string, wheel: string, digits: string): Promise<void> {
	const { browser } = page;
	const one = element(at(`wheel=${wheel}`));
	await click(page, `field=${field}`);
	await there(page, `wheel=${wheel}`);
	await browser.evaluate(`${one}.focus()`);
	for (const key of digits) await browser.call("Input.dispatchKeyEvent", { type: "keyDown", key });
	await browser.wait(`${one}.getAttribute("aria-valuenow") === "${digits}"`);
}

/** Runs `source` before anything else in each document from here on. Answers what ends that. */
export async function beforeEachLoad({ browser }: OpenedPage, source: string): Promise<() => Promise<unknown>> {
	const { identifier } = (await browser.call("Page.addScriptToEvaluateOnNewDocument", { source })) as {
		readonly identifier: string;
	};
	return () => browser.call("Page.removeScriptToEvaluateOnNewDocument", { identifier });
}

/** The device speaks `locale`. */
export const speaking = (locale: string) =>
	`Object.defineProperty(navigator, "languages", { get: () => ["${locale}"] })`;
