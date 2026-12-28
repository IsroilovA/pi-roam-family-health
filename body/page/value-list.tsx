// The body values, a row each with its small trend; pressed, a row opens on its chart and what the value is.
import { Button } from "@earendil-works/elanor-react";
import type { EpochMs } from "@earendil-works/pi-roam/v1";
import {
	ExpandLessIcon,
	ExpandMoreIcon,
	RowHeading,
	RowList,
	RowNote,
	useMessages,
} from "@earendil-works/pi-roam/v1/web";
import { useMemo, useState } from "react";
import { messages } from "../../messages.ts";
import { Chart } from "../../trend/page/chart.tsx";
import { Sparkline } from "../../trend/page/sparkline.tsx";
import { useSentence } from "../../trend/page/use-sentence.ts";
import { sentenceOf } from "../../trend/sentence.ts";
import type { Point, Range } from "../../trend/trend.ts";
import { type Body, VALUES, type Value } from "../values.ts";
import styles from "./body.module.css";
import { useValueText } from "./use-value-text.ts";

/** What a chart's height shows at least, in moves that count. */
const LEAST_IN_STEADY = 6;

type Shown = { readonly bodies: readonly Body[]; readonly range: Range; readonly now: EpochMs };

/** `bodies`: the oldest first, at least one. */
export function ValueList(shown: Shown) {
	const { t } = useMessages(messages);
	const [open, setOpen] = useState<Value["name"]>();
	const [all, setAll] = useState(false);
	return (
		<>
			<RowHeading>{t("bodyValues")}</RowHeading>
			<RowList>
				{VALUES.filter(({ first }) => first || all).map((value) => (
					<ValueRow
						key={value.name}
						{...shown}
						isOpen={open === value.name}
						onPress={() => setOpen(open === value.name ? undefined : value.name)}
						value={value}
					/>
				))}
			</RowList>
			<div className={styles.foot}>
				<Button aria-expanded={all} data-miscale-all-values="" hierarchy="tertiary" onClick={() => setAll(!all)}>
					{all ? t("fewerValues") : t("allValues", VALUES.length)}
				</Button>
			</div>
			{all ? <RowNote>{t("estimates")}</RowNote> : null}
		</>
	);
}

type RowProps = Shown & { readonly value: Value; readonly isOpen: boolean; readonly onPress: () => void };

function ValueRow({ value, bodies, range, now, isOpen, onPress }: RowProps) {
	const { t } = useMessages(messages);
	const text = useValueText();
	const points = useMemo(
		() =>
			bodies.flatMap((body): Point[] => {
				const number = value.of(body);
				return number === null ? [] : [{ at: body.at, value: number }];
			}),
		[bodies, value],
	);
	const last = bodies.findLast((body) => value.of(body) !== null);
	if (last === undefined) return null;
	const hasTrend = value.trendless !== true && points.length > 1;
	return (
		<li className={styles.value} data-miscale-value={value.name}>
			<button aria-expanded={isOpen} onClick={onPress} type="button">
				<span>{t(value.name)}</span>
				<span>
					{hasTrend && !isOpen ? (
						<Sparkline
							height={30}
							least={value.steady * LEAST_IN_STEADY}
							now={now}
							points={points}
							range={range}
						/>
					) : null}
				</span>
				<span className={styles.said}>{text.whole(value, last)}</span>
				{isOpen ? <ExpandLessIcon /> : <ExpandMoreIcon />}
			</button>
			{isOpen ? (
				<div className={styles.opened}>
					{hasTrend ? <ValueChart now={now} points={points} range={range} value={value} /> : null}
					<p className={styles.quiet}>{t(`${value.name}Note`)}</p>
				</div>
			) : null}
		</li>
	);
}

type ChartProps = Omit<Shown, "bodies"> & { readonly value: Value; readonly points: readonly Point[] };

function ValueChart({ value, points, range, now }: ChartProps) {
	const { t } = useMessages(messages);
	const text = useValueText();
	const sentence = useSentence();
	const [read, setRead] = useState<Point>();
	const unit = (number: number) => text.plain(value, number);
	const said = sentence(sentenceOf(points, range, value.steady, now), unit);
	return (
		<>
			<p>
				{read === undefined ? (
					said
				) : (
					<>
						<b>{unit(read.value)}</b> · {t("dayAndTime", read.at)}
					</>
				)}
			</p>
			<Chart
				height={150}
				label={t("chartOf", t(value.name), said)}
				least={value.steady * LEAST_IN_STEADY}
				now={now}
				onRead={setRead}
				points={points}
				range={range}
				read={read}
				unit={unit}
			/>
		</>
	);
}
