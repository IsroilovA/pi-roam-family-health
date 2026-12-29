// When stepping on barefoot is asked for: only where it helps.
import type { EpochMs } from "@earendil-works/pi-roam/v1";
import type { Body } from "./values.ts";

/**
 * Before the first weigh-in with body values, and after one without. `bodies`: those there are, the oldest first; `last`:
 * when they last weighed.
 */
export function barefootHint(
	bodies: readonly Body[],
	last: EpochMs | undefined,
): "barefootFirst" | "barefootNext" | undefined {
	const body = bodies.at(-1);
	if (body === undefined) return "barefootFirst";
	return body.at === last ? undefined : "barefootNext";
}
