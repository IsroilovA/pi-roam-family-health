// The family on the server: what it is for someone who may see it. The things layer decides who that is.
import { type Ctx, type FacetHost, invalid, type PiRoamPrincipal } from "@earendil-works/pi-roam/v1";
import { People, serveSelections, Things, thingServer } from "@earendil-works/pi-roam/v1/server";
import { Secrets } from "@earendil-works/pi-roam/v1/server/secrets";
import { estimate, history, overview } from "../agents/serve-agents.ts";
import { messages } from "../messages.ts";
import type { AccountId } from "../people/person.ts";
import { accountsOf, peopleOf } from "../people/serve-people.ts";
import { newBoardSecret } from "../scale/board-secret.ts";
import { keyProblemOf } from "../scale/packet.ts";
import { readPackets } from "../scale/read-packets.ts";
import { RecentPackets, serveRecentPackets } from "../scale/recent-packets.ts";
import { servePacketsRoute } from "../scale/route.ts";
import { ScaleSettings, serveScaleSettings } from "../scale/settings.ts";
import { NO_TIME_ZONE } from "../scale/time-zone.ts";
import { serveHistory } from "../weigh-ins/serve-history.ts";
import { Families, FamilyKind } from "./family.ts";
import { mayOpen } from "./may.ts";
import { serveMyFamily } from "./serve-my-family.ts";
import { FamilyStore, serveFamilyStore } from "./store.ts";

export function serveFamily(host: FacetHost<PiRoamPrincipal>): void {
	serveFamilyStore(host);
	serveHistory(host);
	serveScaleSettings(host);
	serveRecentPackets(host);
	servePacketsRoute(host);
	serveSelections(host, [Families]);
	serveMyFamily(host);
	thingServer(host, FamilyKind, {
		implement: ({ thing: family, workspace, self }) => {
			const store = self.get(FamilyStore, {});
			const pisPeople = self.get(People, {});
			const things = self.get(Things, {});
			const scale = self.get(ScaleSettings, {});
			const settings = scale.settings.at(family);
			const heard = self.get(RecentPackets, {});
			const recent = heard.recent.at(family);
			const secrets = self.get(Secrets, {});
			const checkMayOpen = async (account: AccountId, ctx: Ctx<PiRoamPrincipal>) => {
				if (!(await mayOpen(things, { workspace, family }, account, ctx)))
					throw invalid("args", "health: noAccess", { message: messages.message("noAccess") });
			};
			return {
				people: () => peopleOf(self, family),
				latest: () =>
					self.derive(
						[self.liveQuery(store.weighIns.newest, { family }, { first: 1 })],
						([{ rows }]) => rows[0] ?? null,
					),
				asked: () => self.list("asked", [[store.weighIns.asked, { family }]]).value,
				accounts: (_args, ctx) => accountsOf({ workspace, family }, ctx),
				addPerson: async ({ who, color, gets, sex, bornOn, heightCm }, ctx) => {
					const add = (account: AccountId | null, name: string) =>
						store.addPerson(
							{
								family,
								account,
								name,
								details: { sex, bornOn, heightCm },
								color,
								...(gets === undefined ? {} : { gets }),
							},
							ctx,
						);
					if (who.kind === "name") return add(null, who.name);
					await checkMayOpen(who.account, ctx);
					return add(who.account, (await pisPeople.named({ person: who.account }, ctx))?.name ?? "");
				},
				changePerson: (args, ctx) => store.changePerson({ family, ...args }, ctx),
				connectPerson: async (connection, ctx) => {
					if (connection.account !== null) await checkMayOpen(connection.account, ctx);
					return store.connect({ family, connection }, ctx);
				},
				removePerson: (args, ctx) => store.removePerson({ family, ...args }, ctx),
				giveWeighIn: (args, ctx) => store.give({ family, ...args }, ctx),
				deleteWeighIn: (args, ctx) => store.deleteWeighIn({ family, ...args }, ctx),

				isSetUp: () =>
					self.derive([settings], ([{ keyToken, boardSecretHash }]) => keyToken !== "" && boardSecretHash !== ""),
				hasKey: () => self.derive([settings], ([{ keyToken }]) => keyToken !== ""),
				hasBoardSecret: () => self.derive([settings], ([{ boardSecretHash }]) => boardSecretHash !== ""),
				packets: () => self.derive([recent], ([{ packets }]) => packets),
				keyProblem: () => self.derive([recent], ([{ packets }]) => keyProblemOf(packets)),
				timeZone: () => self.derive([settings], ([{ timeZone }]) => timeZone || NO_TIME_ZONE),
				setTimeZone: (args, ctx) => scale.setTimeZone({ family, ...args }, ctx),
				setKey: async ({ key, timeZone }, ctx) => {
					const digits = key.trim();
					// The refusal leaves out what was entered: it may be the key but for one digit.
					if (!/^[0-9a-fA-F]{32}$/.test(digits))
						throw invalid("args", "health: no bind key", { message: messages.message("notAKey") });
					const token = await secrets.put({ thing: family, value: Buffer.from(digits, "hex") }, ctx);
					const before = await scale.setKeyToken({ family, token, timeZone }, ctx);
					if (before !== "") await secrets.remove({ thing: family, token: before }, ctx);
					// To show whether it fits. Nothing of them is saved: some may have been deleted.
					const packets = await readPackets(
						secrets,
						{ family, keyToken: token, packets: recent.value.packets },
						ctx,
					);
					await heard.add({ family, packets }, ctx);
					return null;
				},
				makeBoardSecret: async (_args, ctx) => {
					const secret = newBoardSecret();
					await scale.setBoardSecret({ family, secret }, ctx);
					return secret;
				},

				overview: (_args, ctx) => overview(family, ctx),
				history: (args, ctx) => history(family, args, ctx),
				estimate: (args, ctx) => estimate(family, args, ctx),
				deleteUnassigned: (args, ctx) => store.deleteUnassigned({ family, ...args }, ctx),
			};
		},
		// The scale's key goes with it by itself.
		deleted: async (family, ctx) => {
			await (await ctx.get(ScaleSettings, {})).remove({ family }, ctx);
			await (await ctx.get(RecentPackets, {})).remove({ family }, ctx);
			await (await ctx.get(FamilyStore, {})).remove({ family }, ctx);
		},
	});
}
