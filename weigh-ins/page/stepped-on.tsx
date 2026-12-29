// Says for a minute that somebody else has just stepped on, and leads there.
import { epochPlus } from "@earendil-works/pi-roam/v1";
import { useMessages } from "@earendil-works/pi-roam/v1/web";
import { messages } from "../../messages.ts";
import { Face } from "../../people/page/face.tsx";
import type { Family } from "../../people/page/family.ts";
import type { PersonId } from "../../people/person.ts";
import { useHasPassed } from "../../trend/page/use-now.ts";
import { Spoken } from "../../ui/spoken.tsx";
import { isNews } from "../matching.ts";
import type { WeighIn } from "../weigh-in.ts";
import styles from "./stepped-on.module.css";

const NEWS_MS = 60_000;

type Props = {
	readonly family: Family;
	readonly latest: WeighIn | null;
	/** What this page asks the person of. */
	readonly asked: readonly WeighIn[];
	readonly onPerson: (person: PersonId) => void;
	/** Where nobody knows yet who it was. */
	readonly onFamily: () => void;
};

export function SteppedOn({ family: { people, me }, latest, asked, onPerson, onFamily }: Props) {
	const { t } = useMessages(messages);
	const isOver = useHasPassed(latest === null ? undefined : epochPlus(latest.at, NEWS_MS));
	const owner = people.find(({ person }) => person === latest?.person);
	return (
		// There before anyone steps on, so a screen reader says who does.
		<div aria-live="polite">
			{latest === null || isOver || !isNews(latest, me?.person, asked) ? null : (
				<button
					className={styles.chip}
					data-health-stepped-on={owner?.name ?? ""}
					key={latest.weighIn}
					onClick={() => (owner === undefined ? onFamily() : onPerson(owner.person))}
					type="button"
				>
					<Spoken>{owner === undefined ? t("someoneSteppedOn") : t("steppedOn", owner.name)}. </Spoken>
					{owner === undefined ? null : <Face color={owner.color} name={owner.name} size="small" />}
					{t("kg", latest.weight / 10)}
				</button>
			)}
		</div>
	);
}
