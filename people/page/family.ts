// What the parts of the page need of the family: where it is, who is in it, who of them reads, and what they may change.
import type { WorkspaceId } from "@earendil-works/pi-roam/v1";
import type { Access } from "@earendil-works/pi-roam/v1/web";
import type { FamilyId, FamilyKind } from "../../family/family.ts";
import type { Account, Person } from "../person.ts";

export type Correct = Access<typeof FamilyKind.contract, "correct">;
export type Remove = Access<typeof FamilyKind.contract, "remove">;

export type Family = {
	readonly workspace: WorkspaceId;
	readonly id: FamilyId;
	/** In the order they were added. */
	readonly people: readonly Person[];
	/** The reader, if they are one of them. */
	readonly me: Person | undefined;
	/** The reader's own account. */
	readonly account: Account;
	/** `undefined` for who may only look. */
	readonly correct: Correct | undefined;
	/** `undefined`: they may not remove people. */
	readonly remove: Remove | undefined;
};
