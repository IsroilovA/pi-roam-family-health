// A trend's sentence in the reader's words.
import { useMessages } from "@earendil-works/pi-roam/v1/web";
import type { Unit } from "../../body/values.ts";
import { messages } from "../../messages.ts";
import type { Said } from "../sentence.ts";

/** `unit`: what the value is in, which a change is said in too. */
export function useSentence(): (said: Said, unit: Unit) => string {
	const { t } = useMessages(messages);
	return (said, unit) => {
		switch (said.kind) {
			case "never":
			case "first":
			case "longAgo":
			case "notThen":
				return t(said.kind);
			case "back":
				return t("back", said.after.count, said.after.unit);
			case "few":
				return t("few", said.count);
			case "steady":
				return t("steady", said.span.count, said.span.unit);
			case "moved":
				return t("moved", said.by, unit, said.span.count, said.span.unit);
		}
	};
}
