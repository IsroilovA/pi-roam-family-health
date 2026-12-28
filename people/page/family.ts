// What the parts of the page need of the family: where it is, who is in it, and what the reader may change.
import type { WorkspaceId } from "@earendil-works/pi-roam/v1";
import type { Access } from "@earendil-works/pi-roam/v1/web";
import type { ScaleId, ScaleKind } from "../../scale/scale.ts";
import type { Person } from "../person.ts";

export type Correct = Access<typeof ScaleKind.contract, "correct">;

export type Family = {
	readonly workspace: WorkspaceId;
	readonly scale: ScaleId;
	/** In the order they are always shown. */
	readonly people: readonly Person[];
	/** `undefined` for who may only look. */
	readonly correct: Correct | undefined;
};
