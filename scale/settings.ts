// What is saved of each scale: its settings. The key is in Pi's Secrets; here is only where.
import { type FacetHost, keyed, method, nul, obj, type PiRoamPrincipal, str, union } from "@earendil-works/pi-roam/v1";
import { FamilyId } from "../family/family.ts";
import { healthPlugin } from "../plugin.ts";
import { hashOf, isSameHash } from "./board-secret.ts";

/** `""` for what isn't there yet. */
const Settings = obj({
	/** The key's token in Secrets. */
	keyToken: str(),
	boardSecretHash: str(),
});

const Saved = healthPlugin.document("settings", {
	schema: Settings,
	version: 1,
	keyed: true,
	persist: true,
	initial: () => ({ keyToken: "", boardSecretHash: "" }),
	// Each write stores all of it: only the latest is kept.
	checkpointWhen: () => true,
});

export const ScaleSettings = healthPlugin.local("settings", {
	version: 1,
	params: {},
	members: {
		/** By scale. */
		settings: keyed(Settings),
		/** Answers the token it replaces, or `""`. */
		setKeyToken: method(obj({ family: FamilyId, token: str() }), str()),
		setBoardSecret: method(obj({ family: FamilyId, secret: str() })),
		/** The scale whose board has `secret`. */
		scaleOf: method(obj({ secret: str() }), union([FamilyId, nul()])),
		remove: method(obj({ family: FamilyId })),
	},
});

export function serveScaleSettings(host: FacetHost<PiRoamPrincipal>): void {
	host.serve(ScaleSettings, (_params, self) => {
		const settings = self.document(Saved);
		return {
			settings,
			setKeyToken: ({ family, token }, ctx) =>
				settings.change(
					family,
					(draft) => {
						const before = draft.keyToken;
						draft.keyToken = token;
						return before;
					},
					ctx,
				),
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
			scaleOf: async ({ secret }, ctx) => {
				const hash = hashOf(secret);
				// A Pi has a few scales. Looking at each keeps every comparison's time the same.
				for await (const family of settings.keys(ctx)) {
					const saved = await settings.get(family, ctx);
					// Cast: every write is keyed by a scale's id.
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
