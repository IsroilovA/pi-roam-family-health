// A range of the BMI in kg at someone's height, in the reader's words.
import { useMessages } from "@earendil-works/pi-roam/v1/web";
import { messages } from "../../messages.ts";
import { type bmiRangeOf, weightAt } from "../bmi.ts";

export function useKgRange(heightCm: number) {
	const { t } = useMessages(messages);
	const kg = (bmi: number | undefined) => (bmi === undefined ? undefined : weightAt(bmi, heightCm));
	return ({ from, to }: ReturnType<typeof bmiRangeOf>) => t("kgRange", kg(from), kg(to));
}
