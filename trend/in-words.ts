// A trend's sentence in words, in whatever language `say` speaks.
import type { MessagesOf, Translator } from "@earendil-works/pi-roam/v1";
import type { messages } from "../messages.ts";
import type { Said } from "./sentence.ts";
import type { Unit } from "./trend.ts";

export type SayTrend = Translator<(typeof messages)["namespace"], MessagesOf<typeof messages>>;

/** `unit`: what the value is in, which a change is said in too. */
export function sentenceInWords(say: SayTrend, said: Said, unit: Unit): string {
	switch (said.kind) {
		case "never":
		case "first":
		case "longAgo":
		case "notThen":
			return say(said.kind);
		case "back":
			return say("back", said.after.count, said.after.unit);
		case "few":
			return say("few", said.count);
		case "steady":
			return say("steady", said.span.count, said.span.unit);
		case "moved":
			return say("moved", said.by, unit, said.span.count, said.span.unit);
	}
}
