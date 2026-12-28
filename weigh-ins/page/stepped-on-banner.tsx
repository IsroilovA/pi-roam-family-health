// Says that somebody else has just stepped on, and leads there.
import { useMessages } from "@earendil-works/pi-roam/v1/web";
import { messages } from "../../messages.ts";
import { colors, Face } from "../../people/page/face.tsx";
import type { Person } from "../../people/person.ts";
import type { WeighIn } from "../weigh-in.ts";
import styles from "./asked.module.css";

type Props = {
	/** `undefined`: nobody knows yet. */
	readonly person: Person | undefined;
	readonly weighIn: WeighIn;
	readonly onOpen: () => void;
};

export function SteppedOnBanner({ person, weighIn, onOpen }: Props) {
	const { t } = useMessages(messages);
	return (
		<button className={`${colors} ${styles.banner}`} data-health-banner="" onClick={onOpen} type="button">
			{person === undefined ? null : <Face color={person.color} name={person.name} size="small" />}
			<b>{person === undefined ? t("someoneSteppedOn") : t("steppedOn", person.name)}</b>
			<span>{t("kg", weighIn.weight / 10)}</span>
		</button>
	);
}
