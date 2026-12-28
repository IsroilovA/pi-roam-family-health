// A trend's sentence in the reader's words.
import { useMessages } from "@earendil-works/pi-roam/v1/web";
import { messages } from "../../messages.ts";
import type { Said, Span } from "../sentence.ts";

const RANGES = { month: "spanMonth", quarter: "spanQuarter", year: "spanYear" } as const;

/** `unit`: how the value is said, which a change is said in too. */
export function useSentence(): (said: Said, unit: (value: number) => string) => string {
	const { t } = useMessages(messages);
	const span = (span: Span) => (span.kind === "range" ? t(RANGES[span.range]) : t("spanOf", span.count, span.unit));
	return (said, unit) => {
		switch (said.kind) {
			case "never":
			case "first":
			case "longAgo":
			case "notThen":
				return t(said.kind);
			case "back":
				return t("back", span(said.after));
			case "few":
				return t("few", said.count);
			case "steady":
				return t("steady", span(said.span));
			case "moved":
				return t(said.by < 0 ? "down" : "up", unit(Math.abs(said.by)), span(said.span));
		}
	};
}
