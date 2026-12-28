// Someone the scale knows has just stepped on: their weight at once, and what their body is made of as it comes.
import { Button, Skeleton } from "@earendil-works/elanor-react";
import { type EpochMs, epochPlus } from "@earendil-works/pi-roam/v1";
import { useMessages } from "@earendil-works/pi-roam/v1/web";
import { useState } from "react";
import { bodyOf } from "../../body/values.ts";
import { messages } from "../../messages.ts";
import { colorOf, Face } from "../../people/page/face.tsx";
import type { Family } from "../../people/page/family.ts";
import type { Person } from "../../people/person.ts";
import { Sparkline } from "../../trend/page/sparkline.tsx";
import { useHasPassed } from "../../trend/page/use-now.ts";
import { useSentence } from "../../trend/page/use-sentence.ts";
import { sentenceOf } from "../../trend/sentence.ts";
import type { WeighIn } from "../weigh-in.ts";
import { useWeightTrend, WEIGHT_LEAST, WEIGHT_STEADY } from "./use-weights.ts";
import styles from "./weigh-ins.module.css";
import { WeightNumber } from "./weight-number.tsx";
import { WhoseSheet } from "./whose-sheet.tsx";

/**
 * How long the second impedance may still come before the page says "Weight only". A guess: on the one real scale it
 * came about a second after the weight, and a board on a slow connection takes a little longer. Socks were never tried.
 */
const SECOND_IMPEDANCE_WAIT_MS = 6000;

type Props = {
	readonly family: Family;
	readonly person: Person;
	readonly weighIn: WeighIn;
	readonly now: EpochMs;
	readonly onOpen: () => void;
};

export function LiveCard({ family, person, weighIn, now, onOpen }: Props) {
	const { t } = useMessages(messages);
	const [asking, setAsking] = useState(false);
	return (
		<section aria-label={person.name} className={styles.card} data-miscale-live={person.name} style={colorOf(person)}>
			<header>
				<Face person={person} />
				<b>{person.name}</b>
				<span className={styles.quiet}>{t("when", weighIn.at, now)}</span>
			</header>
			<Trend family={family} now={now} person={person} weighIn={weighIn} />
			<footer>
				<Button data-miscale-see-everything="" hierarchy="secondary" onClick={onOpen}>
					{t("seeEverything")}
				</Button>
				{family.correct === undefined ? null : (
					<Button data-miscale-not-them="" hierarchy="tertiary" onClick={() => setAsking(true)}>
						{t("notThem", person.name)}
					</Button>
				)}
			</footer>
			{asking && family.correct !== undefined ? (
				<WhoseSheet
					correct={family.correct}
					family={family}
					onClose={() => setAsking(false)}
					was={person.person}
					weighIn={weighIn}
				/>
			) : null}
		</section>
	);
}

function Trend({ family, person, weighIn, now }: Omit<Props, "onOpen">) {
	const { t } = useMessages(messages);
	const sentence = useSentence();
	const trend = useWeightTrend(family, person);
	const ready = trend.kind === "ready" && trend.points.length > 0 ? trend : undefined;
	const said = ready && sentenceOf(ready.points, ready.range, WEIGHT_STEADY, now);
	const words = said && sentence(said, (by) => t("kg", by));
	return (
		<>
			<WeightNumber kg={weighIn.weight / 10}>
				<span>
					{said?.kind === "first"
						? t("welcome", person.name)
						: said?.kind === "back"
							? t("welcomeBack", words!)
							: words}
				</span>
			</WeightNumber>
			<div className={styles.more}>
				{ready === undefined || ready.points.length < 2 ? null : (
					<Sparkline fresh height={84} least={WEIGHT_LEAST} now={now} points={ready.points} range={ready.range} />
				)}
				<FirstValues person={person} weighIn={weighIn} />
			</div>
		</>
	);
}

function FirstValues({ person, weighIn }: Pick<Props, "person" | "weighIn">) {
	const { t } = useMessages(messages);
	const waited = useHasPassed(epochPlus(weighIn.at, SECOND_IMPEDANCE_WAIT_MS));
	const body = bodyOf(person, weighIn)?.values;
	if (body === undefined && waited) return <p className={styles.quiet}>{t("weightOnly")}</p>;
	const values = [
		{ name: "fat", said: body && t("percent", body.fatPercent) },
		{ name: "muscle", said: body && t("kg", body.muscleKg) },
		{ name: "water", said: body && t("percent", body.waterPercent) },
	] as const;
	return (
		<dl className={styles.three}>
			{values.map(({ name, said }) => (
				<div key={name}>
					<dt>{t(name)}</dt>
					<dd>{said ?? <Skeleton loading>{t("kg", 0)}</Skeleton>}</dd>
				</div>
			))}
		</dl>
	);
}
