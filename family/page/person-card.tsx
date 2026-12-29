// A person among the family: their color, what they weigh, and where it is going.
import type { EpochMs } from "@earendil-works/pi-roam/v1";
import { AddIcon, ErrorLine, useMessages } from "@earendil-works/pi-roam/v1/web";
import { messages } from "../../messages.ts";
import { colorOf, Face } from "../../people/page/face.tsx";
import type { Family } from "../../people/page/family.ts";
import type { Person } from "../../people/person.ts";
import { MiniTrend } from "../../trend/page/mini-trend.tsx";
import { useSentence } from "../../trend/page/use-sentence.ts";
import { sentenceOf } from "../../trend/sentence.ts";
import { useWeightTrend } from "../../weigh-ins/page/use-weights.ts";
import { Weight } from "../../weigh-ins/page/weight.tsx";
import { WEIGHT_LEAST, WEIGHT_STEADY } from "../../weigh-ins/weigh-in.ts";
import styles from "./person-card.module.css";

type Props = {
	readonly family: Family;
	readonly person: Person;
	readonly now: EpochMs;
	readonly onOpen: () => void;
};

export function PersonCard({ family, person, now, onOpen }: Props) {
	const { t } = useMessages(messages);
	const sentence = useSentence();
	const trend = useWeightTrend(family, person);
	const ready = trend.kind === "ready" ? trend : undefined;
	const last = ready?.points.at(-1);
	return (
		<button
			className={styles.card}
			data-health-person={person.name}
			onClick={onOpen}
			style={colorOf(person.color)}
			type="button"
		>
			<span className={styles.who}>
				<Face color={person.color} name={person.name} />
				<span>
					<b>{person.name}</b>
					{person === family.me ? <small>{t("you")}</small> : null}
				</span>
			</span>
			{last === undefined ? null : (
				<span className={styles.weight}>
					<Weight kg={last.value} />
				</span>
			)}
			{ready === undefined ? null : (
				<span className={styles.said}>
					{sentence(sentenceOf(ready.points, ready.range, WEIGHT_STEADY, now), "kg")}
				</span>
			)}
			{trend.kind === "failed" ? <ErrorLine text={trend.error} /> : null}
			<span className={styles.trend}>
				{ready === undefined || last === undefined ? null : (
					<MiniTrend filled height={64} least={WEIGHT_LEAST} now={now} points={ready.points} range={ready.range} />
				)}
			</span>
		</button>
	);
}

/** Where the next one will be. */
export function AddCard({ onAdd }: { readonly onAdd: () => void }) {
	const { t } = useMessages(messages);
	return (
		<button className={styles.add} data-health-add-someone="" onClick={onAdd} type="button">
			<span>
				<AddIcon />
			</span>
			<b>{t("addSomeone")}</b>
		</button>
	);
}
