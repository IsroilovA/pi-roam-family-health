// The body values, a row each with its small trend; pressed, a row opens on its chart and what the value is.
import type { EpochMs } from "@earendil-works/pi-roam/v1";
import { ExpandLessIcon, ExpandMoreIcon, RowList, RowNote, useMessages } from "@earendil-works/pi-roam/v1/web";
import { useMemo, useState } from "react";
import { messages } from "../../messages.ts";
import { Chart } from "../../trend/page/chart.tsx";
import { MiniTrend } from "../../trend/page/mini-trend.tsx";
import { useSentence } from "../../trend/page/use-sentence.ts";
import { sentenceOf } from "../../trend/sentence.ts";
import type { Point, Range } from "../../trend/trend.ts";
import { Pill } from "../../ui/pill.tsx";
import { BMI, type Body, VALUES, type Value } from "../values.ts";
import { BmiRanges } from "./bmi-ranges.tsx";
import styles from "./body.module.css";
import { useValueText } from "./use-value-text.ts";

/** What a chart's height shows at least, in moves that count. */
const LEAST_IN_STEADY = 6;

type Shown = {
	/** The oldest first, at least one. */
	readonly bodies: readonly Body[];
	/** The BMI of each weigh-in, also of those in socks. */
	readonly bmis: readonly Point[];
	readonly heightCm: number;
	readonly range: Range;
	readonly now: EpochMs;
};

type ListProps = Shown & {
	/** The BMI stands above, by itself. */
	readonly isWithoutBmi: boolean;
};

export function ValueList({ isWithoutBmi, ...shown }: ListProps) {
	const { t } = useMessages(messages);
	const [open, setOpen] = useState<Value["name"]>();
	const [all, setAll] = useState(false);
	const values = isWithoutBmi ? VALUES.filter((value) => value !== BMI) : VALUES;
	return (
		<>
			<RowList>
				{values
					.filter(({ first }) => first || all)
					.map((value) => (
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
				<Pill isOpen={all} name="all-values" onPress={() => setAll(!all)} tone="soft">
					{all ? t("fewerValues") : t("allValues", values.length)}
				</Pill>
			</div>
			{all ? <RowNote>{t("estimates")}</RowNote> : null}
		</>
	);
}

/** What is there of a body without bare feet. */
export function BmiAlone(shown: Omit<Shown, "bodies">) {
	const [isOpen, setOpen] = useState(false);
	return (
		<RowList>
			<ValueRow {...shown} bodies={[]} isOpen={isOpen} onPress={() => setOpen(!isOpen)} value={BMI} />
		</RowList>
	);
}

type RowProps = Shown & { readonly value: Value; readonly isOpen: boolean; readonly onPress: () => void };

function ValueRow({ value, bodies, bmis, heightCm, range, now, isOpen, onPress }: RowProps) {
	const { t } = useMessages(messages);
	const text = useValueText();
	const [read, setRead] = useState<Point>();
	const points = useMemo(
		() =>
			value === BMI
				? bmis
				: bodies.flatMap((body): Point[] => {
						const number = value.of(body);
						return number === null ? [] : [{ at: body.at, value: number }];
					}),
		[bodies, bmis, value],
	);
	const last = points.at(-1);
	if (last === undefined) return null;
	const hasTrend = value.trendless !== true && points.length > 1;
	const { note } = value;
	const opens = hasTrend || note !== undefined;
	return (
		<li className={styles.value} data-health-value={value.name}>
			<button aria-expanded={opens ? isOpen : undefined} disabled={!opens} onClick={onPress} type="button">
				<span>{t(value.name)}</span>
				<span>
					{hasTrend && !isOpen ? (
						<MiniTrend
							height={30}
							least={value.steady * LEAST_IN_STEADY}
							now={now}
							points={points}
							range={range}
						/>
					) : null}
				</span>
				<span className={styles.said}>
					{value.mass === undefined ? text.plain(value, last.value) : text.whole(value, bodies.at(-1)!)}
				</span>
				{!opens ? null : isOpen ? <ExpandLessIcon /> : <ExpandMoreIcon />}
			</button>
			{isOpen && opens ? (
				<div className={styles.opened}>
					{hasTrend ? (
						<ValueChart now={now} onRead={setRead} points={points} range={range} read={read} value={value} />
					) : null}
					{note === undefined ? null : <p className={styles.quiet}>{t(note)}</p>}
					{value === BMI ? <BmiRanges bmi={(read ?? last).value} heightCm={heightCm} /> : null}
				</div>
			) : null}
		</li>
	);
}

type ChartProps = Pick<Shown, "range" | "now"> & {
	readonly value: Value;
	readonly points: readonly Point[];
	/** The one being read. */
	readonly read: Point | undefined;
	readonly onRead: (point: Point | undefined) => void;
};

function ValueChart({ value, points, range, now, read, onRead }: ChartProps) {
	const { t } = useMessages(messages);
	const text = useValueText();
	const sentence = useSentence();
	const unit = (number: number) => text.plain(value, number);
	const said = sentence(sentenceOf(points, range, value.steady, now), value.unit);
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
				label={t("valueChart", t(value.name), said)}
				least={value.steady * LEAST_IN_STEADY}
				now={now}
				onRead={onRead}
				points={points}
				range={range}
				read={read}
				unit={unit}
			/>
		</>
	);
}
