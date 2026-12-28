// A person on the family's page: who, where their weight is going, and what it was last.

import type { EpochMs } from "@earendil-works/pi-roam/v1";
import { ErrorLine, useMessages } from "@earendil-works/pi-roam/v1/web";
import { messages } from "../../messages.ts";
import { Sparkline } from "../../trend/page/sparkline.tsx";
import { useSentence } from "../../trend/page/use-sentence.ts";
import { sentenceOf } from "../../trend/sentence.ts";
import { useWeightTrend, WEIGHT_LEAST, WEIGHT_STEADY } from "../../weigh-ins/page/use-weights.ts";
import type { Person } from "../person.ts";
import { colorOf, Face } from "./face.tsx";
import type { Family } from "./family.ts";
import styles from "./people.module.css";

type Props = {
	readonly family: Family;
	readonly person: Person;
	readonly now: EpochMs;
	readonly onOpen: () => void;
};

export function PersonRow({ family, person, now, onOpen }: Props) {
	const { t } = useMessages(messages);
	const sentence = useSentence();
	const trend = useWeightTrend(family, person);
	const points = trend.kind === "ready" ? trend.points : [];
	const last = points.at(-1);
	return (
		<li>
			<button
				className={styles.person}
				data-miscale-person={person.name}
				onClick={onOpen}
				style={colorOf(person)}
				type="button"
			>
				<Face person={person} />
				<span className={styles.lines}>
					<b>{person.name}</b>
					{trend.kind === "ready" ? (
						<span className={styles.quiet}>
							{last === undefined
								? t("stepOn")
								: sentence(sentenceOf(points, trend.range, WEIGHT_STEADY, now), (by) => t("kg", by))}
						</span>
					) : trend.kind === "failed" ? (
						<ErrorLine text={trend.error} />
					) : null}
				</span>
				<span>
					{trend.kind === "ready" && points.length > 1 ? (
						<Sparkline height={44} least={WEIGHT_LEAST} now={now} points={points} range={trend.range} />
					) : null}
				</span>
				{last === undefined ? null : (
					<span className={styles.lines} data-end="">
						<span className={styles.weight}>
							{t("tenths", last.value)}
							<small> {t("kgUnit")}</small>
						</span>
						<span className={styles.quiet}>{t("when", last.at, now)}</span>
					</span>
				)}
			</button>
		</li>
	);
}
