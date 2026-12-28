// The family on the server: what it is for someone who may see it. The things layer decides who that is.
import { type Ctx, type FacetHost, invalid, type PiRoamPrincipal } from "@earendil-works/pi-roam/v1";
import { People, serveSelections, Things, thingServer } from "@earendil-works/pi-roam/v1/server";
import { Secrets } from "@earendil-works/pi-roam/v1/server/secrets";
import { messages } from "../messages.ts";
import type { AccountId } from "../people/person.ts";
import { peopleOf, serveAccounts } from "../people/serve-people.ts";
import { newBoardSecret } from "../scale/board-secret.ts";
import { HeardPackets, serveHeardPackets } from "../scale/heard.ts";
import { keyProblemOf, measurementsOf } from "../scale/packet.ts";
import { readPackets } from "../scale/read-packets.ts";
import { RecentPackets, serveRecentPackets } from "../scale/recent-packets.ts";
import { servePacketsRoute } from "../scale/route.ts";
import { ScaleSettings, serveScaleSettings } from "../scale/settings.ts";
import { serveHistory } from "../weigh-ins/serve-history.ts";
import { Families, FamilyKind } from "./family.ts";
import { mayOpen } from "./may.ts";
import { FamilyStore, serveFamilyStore } from "./store.ts";

export function serveFamily(host: FacetHost<PiRoamPrincipal>): void {
	serveFamilyStore(host);
	serveAccounts(host);
	serveHistory(host);
	serveScaleSettings(host);
	serveRecentPackets(host);
	serveHeardPackets(host);
	servePacketsRoute(host);
	serveSelections(host, [Families]);
	thingServer(host, FamilyKind, {
		implement: ({ thing: family, workspace, self }) => {
			const store = self.get(FamilyStore, {});
			const accounts = self.get(People, {});
			const things = self.get(Things, {});
			const scale = self.get(ScaleSettings, {});
			const settings = scale.settings.at(family);
			const recent = self.get(RecentPackets, {}).recent.at(family);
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
				asked: () => self.list("asked", [[store.asked.ofFamily, { family }]]).value,
				addPerson: async ({ who, ...details }, ctx) => {
					if (who.kind === "name") return store.addPerson({ family, account: null, name: who.name, details }, ctx);
					const { account } = who;
					await checkMayOpen(account, ctx);
					const named = await accounts.named({ person: account }, ctx);
					return store.addPerson({ family, account, name: named?.name ?? "", details }, ctx);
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
				heard: () => self.get(HeardPackets, { family }).heard,
				keyProblem: () =>
					self.derive([self.get(HeardPackets, { family }).heard], ([heard]) =>
						heard === null ? null : keyProblemOf(heard.packets),
					),
				setKey: async ({ key }, ctx) => {
					const digits = key.trim();
					// The refusal leaves out what was entered: it may be the key but for one digit.
					if (!/^[0-9a-fA-F]{32}$/.test(digits))
						throw invalid("args", "health: no bind key", { message: messages.message("notAKey") });
					// A token of its own for each key: a new token is what has the packets read again.
					const token = await secrets.put({ thing: family, value: Buffer.from(digits, "hex") }, ctx);
					const before = await scale.setKeyToken({ family, token }, ctx);
					if (before !== "") await secrets.remove({ thing: family, token: before }, ctx);
					// Who stepped on before the key was right counts too.
					const read = await readPackets(secrets, { family, keyToken: token, packets: recent.value.packets }, ctx);
					await store.take({ family, heard: measurementsOf(read) }, ctx);
					return null;
				},
				makeBoardSecret: async (_args, ctx) => {
					const secret = newBoardSecret();
					await scale.setBoardSecret({ family, secret }, ctx);
					return secret;
				},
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
