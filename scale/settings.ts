// What is saved of a family's scale: its settings. The key is in Pi's Secrets; here is only where.
import {
	type FacetHost,
	invalid,
	keyed,
	method,
	nul,
	obj,
	type PiRoamPrincipal,
	str,
	union,
} from "@earendil-works/pi-roam/v1";
import { FamilyId } from "../family/family.ts";
import { healthPlugin } from "../plugin.ts";
import { hashOf, isSameHash } from "./board-secret.ts";
import { isTimeZone, NO_TIME_ZONE } from "./time-zone.ts";

/** `""` for what isn't there yet. */
const Settings = obj({
	/** The key's token in Secrets. */
	keyToken: str(),
	boardSecretHash: str(),
	/** Where the scale stands. */
	timeZone: str(),
});

const Saved = healthPlugin.document("settings", {
	schema: Settings,
	version: 1,
	keyed: true,
	persist: true,
	initial: () => ({ keyToken: "", boardSecretHash: "", timeZone: "" }),
	// Each write stores all of it: only the latest is kept.
	checkpointWhen: () => true,
});

export const ScaleSettings = healthPlugin.local("settings", {
	version: 1,
	params: {},
	members: {
		/** By family. */
		settings: keyed(Settings),
		/** Answers the token it replaces, or `""`. `timeZone`: taken where there is none yet. */
		setKeyToken: method(obj({ family: FamilyId, token: str(), timeZone: str() }), str()),
		setTimeZone: method(obj({ family: FamilyId, timeZone: str() })),
		timeZoneOf: method(obj({ family: FamilyId }), str()),
		setBoardSecret: method(obj({ family: FamilyId, secret: str() })),
		/** The family whose board has `secret`. */
		familyOf: method(obj({ secret: str() }), union([FamilyId, nul()])),
		remove: method(obj({ family: FamilyId })),
	},
});

export function serveScaleSettings(host: FacetHost<PiRoamPrincipal>): void {
	host.serve(ScaleSettings, (_params, self) => {
		const settings = self.document(Saved);
		return {
			settings,
			setKeyToken: ({ family, token, timeZone }, ctx) =>
				settings.change(
					family,
					(draft) => {
						const before = draft.keyToken;
						draft.keyToken = token;
						// A name only the browser knows is no reason to refuse a key.
						if (draft.timeZone === "" && isTimeZone(timeZone)) draft.timeZone = timeZone;
						return before;
					},
					ctx,
				),
			setTimeZone: async ({ family, timeZone }, ctx) => {
				if (!isTimeZone(timeZone)) throw invalid("args", "health: no time zone");
				await settings.change(
					family,
					(draft) => {
						draft.timeZone = timeZone;
					},
					ctx,
				);
				return null;
			},
			timeZoneOf: async ({ family }, ctx) => (await settings.get(family, ctx))?.timeZone || NO_TIME_ZONE,
			setBoardSecret: async ({ family, secret }, ctx) => {
				await settings.change(
					family,
					(draft) => {
						draft.boardSecretHash = hashOf(secret);
					},
					ctx,
				);
				return null;
			},
			familyOf: async ({ secret }, ctx) => {
				const hash = hashOf(secret);
				// A Pi has few families.
				for await (const family of settings.keys(ctx)) {
					const saved = await settings.get(family, ctx);
					// Cast: every write is keyed by a family's id.
					if (saved !== undefined && isSameHash(saved.boardSecretHash, hash)) return family as FamilyId;
				}
				return null;
			},
			remove: async ({ family }, ctx) => {
				await settings.retire(family, ctx);
				return null;
			},
		};
	});
}
