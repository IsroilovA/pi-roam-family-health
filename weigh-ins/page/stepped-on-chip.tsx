// Says that somebody else has just stepped on, and leads there.
import { useMessages } from "@earendil-works/pi-roam/v1/web";
import { messages } from "../../messages.ts";
import { Face } from "../../people/page/face.tsx";
import type { Person } from "../../people/person.ts";
import { Spoken } from "../../ui/spoken.tsx";
import type { WeighIn } from "../weigh-in.ts";
import styles from "./stepped-on-chip.module.css";

type Props = {
	/** `undefined`: nobody knows yet. */
	readonly person: Person | undefined;
	readonly weighIn: WeighIn;
	readonly onOpen: () => void;
};

export function SteppedOnChip({ person, weighIn, onOpen }: Props) {
	const { t } = useMessages(messages);
	return (
		<button className={styles.chip} data-health-stepped-on={person?.name ?? ""} onClick={onOpen} type="button">
			<Spoken>{person === undefined ? t("someoneSteppedOn") : t("steppedOn", person.name)}. </Spoken>
			{person === undefined ? null : <Face color={person.color} name={person.name} size="small" />}
			{t("kg", weighIn.weight / 10)}
		</button>
	);
}
