// The scale on the server: what it is for someone who may see it. The things layer decides who that is.
import { type FacetHost, invalid, type PiRoamPrincipal } from "@earendil-works/pi-roam/v1";
import { serveSelections, thingServer } from "@earendil-works/pi-roam/v1/server";
import { Secrets } from "@earendil-works/pi-roam/v1/server/secrets";
import { messages } from "../messages.ts";
import { newBoardSecret } from "../packets/board-secret.ts";
import { HeardPackets, serveHeardPackets } from "../packets/heard.ts";
import { keyProblemOf, measurementsOf } from "../packets/packet.ts";
import { readPackets } from "../packets/read-packets.ts";
import { RecentPackets, serveRecentPackets } from "../packets/recent-packets.ts";
import { servePacketsRoute } from "../packets/route.ts";
import { serveHistory } from "../weigh-ins/serve-history.ts";
import { FamilyStore, serveFamilyStore } from "../weigh-ins/store.ts";
import { ScaleKind, Scales } from "./scale.ts";
import { ScaleSettings, serveScaleSettings } from "./settings.ts";

export function serveScale(host: FacetHost<PiRoamPrincipal>): void {
	serveScaleSettings(host);
	serveFamilyStore(host);
	serveHistory(host);
	serveRecentPackets(host);
	serveHeardPackets(host);
	servePacketsRoute(host);
	serveSelections(host, [Scales]);
	thingServer(host, ScaleKind, {
		implement: ({ thing: scale, self }) => {
			const store = self.get(ScaleSettings, {});
			const settings = store.settings.at(scale);
			const recent = self.get(RecentPackets, {}).recent.at(scale);
			const secrets = self.get(Secrets, {});
			const family = self.get(FamilyStore, {});
			return {
				hasKey: () => self.derive([settings], ([{ keyToken }]) => keyToken !== ""),
				hasBoardSecret: () => self.derive([settings], ([{ boardSecretHash }]) => boardSecretHash !== ""),
				heard: () => self.get(HeardPackets, { scale }).heard,
				keyProblem: () =>
					self.derive([self.get(HeardPackets, { scale }).heard], ([heard]) =>
						heard === null ? null : keyProblemOf(heard.packets),
					),
				people: () => self.list("people", [[family.people.ofScale, { scale }]]).value,
				latest: () =>
					self.derive(
						[self.liveQuery(family.weighIns.newest, { scale }, { first: 1 })],
						([{ rows }]) => rows[0] ?? null,
					),
				asked: () =>
					self.derive(
						[
							self.liveQuery(family.weighIns.asked, { scale }, { first: 1 }),
							// As many as people leave unanswered.
							self.count(family.weighIns.asked, { scale }),
						],
						([{ rows }, count]) => ({ weighIn: rows[0]?.weighIn ?? null, more: Math.max(0, count - 1) }),
					),
				setKey: async ({ key }, ctx) => {
					const digits = key.trim();
					// The refusal leaves out what was entered: it may be the key but for one digit.
					if (!/^[0-9a-fA-F]{32}$/.test(digits))
						throw invalid("args", "miscale: no bind key", { message: messages.message("notAKey") });
					// A token of its own for each key: a new token is what has the packets read again.
					const token = await secrets.put({ thing: scale, value: Buffer.from(digits, "hex") }, ctx);
					const before = await store.setKeyToken({ scale, token }, ctx);
					if (before !== "") await secrets.remove({ thing: scale, token: before }, ctx);
					// Who stepped on before the key was right counts too.
					const read = await readPackets(secrets, { scale, keyToken: token, packets: recent.value.packets }, ctx);
					await family.take({ scale, heard: measurementsOf(read) }, ctx);
					return null;
				},
				makeBoardSecret: async (_args, ctx) => {
					const secret = newBoardSecret();
					await store.setBoardSecret({ scale, secret }, ctx);
					return secret;
				},
				addPerson: (person, ctx) => family.addPerson({ scale, person }, ctx),
				changePerson: (args, ctx) => family.changePerson({ scale, ...args }, ctx),
				removePerson: (args, ctx) => family.removePerson({ scale, ...args }, ctx),
				giveWeighIn: (args, ctx) => family.give({ scale, ...args }, ctx),
				deleteWeighIn: (args, ctx) => family.deleteWeighIn({ scale, ...args }, ctx),
			};
		},
		// Its key goes with it by itself.
		deleted: async (scale, ctx) => {
			await (await ctx.get(ScaleSettings, {})).remove({ scale }, ctx);
			await (await ctx.get(RecentPackets, {})).remove({ scale }, ctx);
			await (await ctx.get(FamilyStore, {})).remove({ scale }, ctx);
		},
	});
}
