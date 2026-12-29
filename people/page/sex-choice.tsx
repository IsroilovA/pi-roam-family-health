// Which of the two the formulas are asked for.
import { useMessages } from "@earendil-works/pi-roam/v1/web";
import { messages } from "../../messages.ts";
import { Choice } from "../../ui/choice.tsx";
import type { Sex } from "../person.ts";

type Props = { readonly value: Sex | undefined; readonly onChange: (sex: Sex) => void };

export function SexChoice(props: Props) {
	const { t } = useMessages(messages);
	const options = [
		{ value: "female", label: t("female") },
		{ value: "male", label: t("male") },
	] as const;
	return <Choice label={t("sex")} name="sex" options={options} {...props} />;
}
