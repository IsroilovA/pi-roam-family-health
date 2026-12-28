// What is saved of each scale: its settings. The key is in Pi's Secrets; here is only where.
import { type FacetHost, keyed, method, nul, obj, type PiRoamPrincipal, str, union } from "@earendil-works/pi-roam/v1";
import { hashOf, isSameHash } from "../packets/board-secret.ts";
import { miscalePlugin } from "../plugin.ts";
import { ScaleId } from "./scale.ts";

/** `""` for what isn't there yet. */
const Settings = obj({
	/** The key's token in Secrets. */
	keyToken: str(),
	boardSecretHash: str(),
});

const Saved = miscalePlugin.document("settings", {
	schema: Settings,
	version: 1,
	keyed: true,
	persist: true,
	initial: () => ({ keyToken: "", boardSecretHash: "" }),
	// Each write stores all of it: only the latest is kept.
	checkpointWhen: () => true,
});

export const ScaleSettings = miscalePlugin.local("settings", {
	version: 1,
	params: {},
	members: {
		/** By scale. */
		settings: keyed(Settings),
		/** Answers the token it replaces, or `""`. */
		setKeyToken: method(obj({ scale: ScaleId, token: str() }), str()),
		setBoardSecret: method(obj({ scale: ScaleId, secret: str() })),
		/** The scale whose board has `secret`. */
		scaleOf: method(obj({ secret: str() }), union([ScaleId, nul()])),
		remove: method(obj({ scale: ScaleId })),
	},
});

export function serveScaleSettings(host: FacetHost<PiRoamPrincipal>): void {
	host.serve(ScaleSettings, (_params, self) => {
		const settings = self.document(Saved);
		return {
			settings,
			setKeyToken: ({ scale, token }, ctx) =>
				settings.change(
					scale,
					(draft) => {
						const before = draft.keyToken;
						draft.keyToken = token;
						return before;
					},
					ctx,
				),
			setBoardSecret: async ({ scale, secret }, ctx) => {
				await settings.change(
					scale,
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
				for await (const scale of settings.keys(ctx)) {
					const saved = await settings.get(scale, ctx);
					// Cast: every write is keyed by a scale's id.
					if (saved !== undefined && isSameHash(saved.boardSecretHash, hash)) return scale as ScaleId;
				}
				return null;
			},
			remove: async ({ scale }, ctx) => {
				await settings.retire(scale, ctx);
				return null;
			},
		};
	});
}
