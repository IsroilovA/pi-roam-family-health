// The scale on the server: what it is for someone who may see it. The things layer decides who that is.
import { type FacetHost, invalid, type PiRoamPrincipal } from "@earendil-works/pi-roam/v1";
import { thingServer } from "@earendil-works/pi-roam/v1/server";
import { Secrets } from "@earendil-works/pi-roam/v1/server/secrets";
import { messages } from "../messages.ts";
import { newBoardSecret } from "./board-secret.ts";
import { LiveScale, serveLiveScale } from "./live-scale.ts";
import { servePacketsRoute } from "./packets-route.ts";
import { RecentPackets, serveRecentPackets } from "./recent-packets.ts";
import { ScaleKind } from "./scale.ts";
import { ScaleSettings, serveScaleSettings } from "./settings.ts";

export function serveScale(host: FacetHost<PiRoamPrincipal>): void {
	serveScaleSettings(host);
	serveRecentPackets(host);
	serveLiveScale(host);
	servePacketsRoute(host);
	thingServer(host, ScaleKind, {
		implement: ({ thing: scale, self }) => {
			const store = self.get(ScaleSettings, {});
			const settings = store.settings.at(scale);
			const secrets = self.get(Secrets, {});
			return {
				hasKey: () => self.derive([settings], ([{ keyToken }]) => keyToken !== ""),
				hasBoardSecret: () => self.derive([settings], ([{ boardSecretHash }]) => boardSecretHash !== ""),
				live: () => self.get(LiveScale, { scale }).live,
				setKey: async ({ key }, ctx) => {
					const digits = key.trim();
					// The refusal leaves out what was entered: it may be the key but for one digit.
					if (!/^[0-9a-fA-F]{32}$/.test(digits))
						throw invalid("args", "miscale: no bind key", { message: messages.message("notAKey") });
					// A token of its own for each key: a new token is what has the packets read again.
					const token = await secrets.put({ thing: scale, value: Buffer.from(digits, "hex") }, ctx);
					const before = await store.setKeyToken({ scale, token }, ctx);
					if (before !== "") await secrets.remove({ thing: scale, token: before }, ctx);
					return null;
				},
				makeBoardSecret: async (_args, ctx) => {
					const secret = newBoardSecret();
					await store.setBoardSecret({ scale, secret }, ctx);
					return secret;
				},
			};
		},
		// Its key goes with it by itself.
		deleted: async (scale, ctx) => {
			await (await ctx.get(ScaleSettings, {})).remove({ scale }, ctx);
			await (await ctx.get(RecentPackets, {})).remove({ scale }, ctx);
		},
	});
}
