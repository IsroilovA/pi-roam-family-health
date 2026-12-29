// A trend's sentence in the reader's words.
import { useMessages } from "@earendil-works/pi-roam/v1/web";
import { messages } from "../../messages.ts";
import { sentenceInWords } from "../in-words.ts";
import type { Said } from "../sentence.ts";
import type { Unit } from "../trend.ts";

export function useSentence(): (said: Said, unit: Unit) => string {
	const { t } = useMessages(messages);
	return (said, unit) => sentenceInWords(t, said, unit);
}
