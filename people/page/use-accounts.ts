// The Pi accounts a person here could be. Asked for anew each time someone chooses: a role given meanwhile counts.
import { useAction } from "@earendil-works/pi-roam/v1/web";
import { useEffect, useState } from "react";
import type { Account } from "../person.ts";
import type { Correct } from "./family.ts";

type Asked = { readonly accounts: readonly Account[] | undefined; readonly error: string | undefined };

export function useAccounts(correct: Correct): Asked {
	const [accounts, setAccounts] = useState<readonly Account[]>();
	const { overlap, error } = useAction(correct);
	const { accounts: ask } = correct;
	useEffect(() => {
		void overlap((ctx) => ask({}, ctx)).then((answer) => {
			if (answer.kind === "done") setAccounts(answer.value);
		});
	}, [ask, overlap]);
	return { accounts, error };
}
