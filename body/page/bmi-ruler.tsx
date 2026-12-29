// The BMI, and where it is among its ranges, with what they weigh at this height where one ends. The whole family sees it,
// so it names no range. Whoever shows it gives its colors (`--ink`, `--soft`,
// `--trend`), and may make it larger (`--ruler-*`).
import { useMessages } from "@earendil-works/pi-roam/v1/web";
import type { CSSProperties } from "react";
import { messages } from "../../messages.ts";
import { Spoken } from "../../ui/spoken.tsx";
import { BMI_RANGES, bmiRangeOf, placeOnRuler, weightAt } from "../bmi.ts";
import { bmiOf } from "../xiaomi.ts";
import styles from "./bmi.module.css";
import { useKgRange } from "./use-kg-range.ts";

type Props = {
	readonly heightCm: number;
	readonly kg: number;
	/** What is said, while `kg` still runs there. */
	readonly saidKg: number;
};

export function BmiRuler({ heightCm, kg, saidKg }: Props) {
	const { t } = useMessages(messages);
	const kgRange = useKgRange(heightCm);
	const bmi = bmiOf(kg, heightCm);
	const said = bmiOf(saidKg, heightCm);
	const own = bmiRangeOf(bmi);
	const at = (place: number) => ({ "--at": `${place * 100}%` }) as CSSProperties;
	return (
		<div className={styles.ruler} data-health-bmi={bmi}>
			<Spoken>{t("bmiSaid", said, kgRange(bmiRangeOf(said)))}</Spoken>
			<p aria-hidden>
				{t("bmi")} <b>{t("index", bmi)}</b>
			</p>
			<div aria-hidden className={styles.bar}>
				{BMI_RANGES.map((range) => (
					<i
						data-own={range === own ? range.name : undefined}
						key={range.name}
						style={{ flexGrow: placeOnRuler(range.to ?? Infinity) - placeOnRuler(range.from ?? 0) }}
					/>
				))}
				<span className={styles.dot} style={at(placeOnRuler(bmi))} />
			</div>
			<div aria-hidden className={styles.breaks}>
				{BMI_RANGES.map(({ name, to }) =>
					to === undefined ? null : (
						<span key={name} style={at(placeOnRuler(to))}>
							{t("wholeKg", weightAt(to, heightCm))}
						</span>
					),
				)}
			</div>
		</div>
	);
}
