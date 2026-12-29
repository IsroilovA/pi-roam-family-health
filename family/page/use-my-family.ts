// The family the app opens for the reader. Asked for anew each time it is opened: they may have been let in meanwhile.

import { useAction, useHeld } from "@earendil-works/pi-roam/v1/web";
import { useEffect, useState } from "react";
import { type FamilyPlace, MyFamily } from "../family.ts";

/** `null`: there is none. `undefined`: it isn't known yet. */
type Found = FamilyPlace | null | undefined;

export function useMyFamily(): { readonly found: Found; readonly error: string | undefined } {
	const [found, setFound] = useState<Found>();
	const hold = useHeld(MyFamily, {}, []);
	const plain = hold.kind === "ready" ? hold.held.plain : undefined;
	const { overlap, error } = useAction(plain);
	const find = plain?.find;
	useEffect(() => {
		if (find === undefined) return;
		void overlap((ctx) => find({}, ctx)).then((answer) => {
			if (answer.kind === "done") setFound(answer.value);
		});
	}, [find, overlap]);
	return { found, error: hold.kind === "failed" ? hold.error : error };
}
