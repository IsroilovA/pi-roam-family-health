// The top of a person's page: their last weight, as large as it can be, over the picture of where it is going. Calm most of
// the time, and alive while they have just stepped on.
import type { EpochMs } from "@earendil-works/pi-roam/v1";
import { useMessages } from "@earendil-works/pi-roam/v1/web";
import { type ReactNode, useId, useMemo } from "react";
import type { Body } from "../../body/values.ts";
import { messages } from "../../messages.ts";
import { drawingOf } from "../../trend/drawing.ts";
import { Readable } from "../../trend/page/readable.tsx";
import { useBox } from "../../trend/page/use-box.ts";
import { useSentence } from "../../trend/page/use-sentence.ts";
import { sentenceOf } from "../../trend/sentence.ts";
import type { Point, Range } from "../../trend/trend.ts";
import { useCountUp } from "../../ui/use-count-up.ts";
import { WEIGHT_LEAST, WEIGHT_STEADY } from "../../weigh-ins/page/use-weights.ts";
import type { Person } from "../person.ts";
import styles from "./hero.module.css";

type Props = {
	readonly person: Person;
	/** Their weights, the oldest first, from before `range` on. */
	readonly points: readonly Point[];
	readonly range: Range;
	readonly now: EpochMs;
	/** They have just stepped on. `body`: what the scale has measured of it so far. */
	readonly live: { readonly body: Body | undefined } | undefined;
	/** Said under the sentence, where it helps. */
	readonly hint: string | undefined;
	readonly read: Point | undefined;
	readonly onRead: (point: Point | undefined) => void;
	/** The line on top: the tabs, or whose page it is. */
	readonly top: ReactNode;
	/** What has to be said before anything else. */
	readonly above: ReactNode;
};

export function Hero({ person, points, range, now, live, hint, read, onRead, top, above }: Props) {
	const { t } = useMessages(messages);
	const sentence = useSentence();
	const last = points.at(-1);
	const isLive = live !== undefined;
	const [wordsBox, words] = useBox();
	const said = sentence(sentenceOf(points, range, WEIGHT_STEADY, now), "kg");
	return (
		<section className={styles.hero} data-live={isLive ? "" : undefined} data-health-hero={person.name}>
			{top}
			{above}
			<div className={styles.stage}>
				<Picture
					below={words.height}
					isLive={isLive}
					label={t("weightChart", person.name, said)}
					now={now}
					onRead={onRead}
					points={points}
					range={range}
					read={read}
				/>
				<div aria-live={isLive ? "polite" : undefined} className={styles.words} ref={wordsBox}>
					{last === undefined ? (
						<p className={styles.empty}>{said}</p>
					) : (
						<>
							<p className={styles.when}>
								{read === undefined ? t("when", last.at, now) : t("dayAndTime", read.at)}
							</p>
							{/* Another weigh-in is another run of the number. */}
							<Weight
								before={points.at(-2)?.value ?? last.value}
								isLive={isLive}
								key={last.at}
								kg={read?.value ?? last.value}
							/>
							<p className={styles.said}>{said}</p>
						</>
					)}
					{hint === undefined ? null : <p className={styles.hint}>{hint}</p>}
				</div>
				{live?.body === undefined ? null : <FirstValues body={live.body} />}
			</div>
		</section>
	);
}

function Weight({ kg, before, isLive }: { readonly kg: number; readonly before: number; readonly isLive: boolean }) {
	const { t } = useMessages(messages);
	const shown = useCountUp(kg, before, isLive);
	const text = t("tenths", shown);
	return (
		<p className={styles.weight} data-long={text.length > 4 ? "" : undefined} data-health-weight={kg}>
			<span aria-hidden>
				{text}
				<small>{t("kgUnit")}</small>
			</span>
			<span className={styles.spoken}>{t("kg", kg)}</span>
		</p>
	);
}

function FirstValues({ body: { values } }: { readonly body: Body }) {
	const { t } = useMessages(messages);
	const shown = [
		{ name: "fat", said: t("percent", values.fatPercent) },
		{ name: "muscle", said: t("kg", values.muscleKg) },
		{ name: "water", said: t("percent", values.waterPercent) },
	] as const;
	return (
		<dl className={styles.values} data-health-first-values="">
			{shown.map(({ name, said }) => (
				<div key={name}>
					<dt>{t(name)}</dt>
					<dd>{said}</dd>
				</div>
			))}
		</dl>
	);
}

type PictureProps = Pick<Props, "points" | "range" | "now" | "read" | "onRead"> & {
	readonly isLive: boolean;
	readonly label: string;
	/** The height of the words it stays below. */
	readonly below: number;
};

/** The trend across the whole width, as part of the picture. */
function Picture({ points, range, now, isLive, label, below, read, onRead }: PictureProps) {
	const { t } = useMessages(messages);
	const [box, { width, height }] = useBox();
	const drawing = useMemo(
		() =>
			width === 0
				? undefined
				: drawingOf(points, range, now, {
						least: WEIGHT_LEAST,
						dots: true,
						frame: { width, height, inset: { top: below + 24, right: 28, bottom: height * 0.16, left: 0 } },
					}),
		[points, range, now, width, height, below],
	);
	const fade = useId();
	// At the end of the trend, or at the weigh-in being read.
	const mark = read ?? drawing?.end;
	return (
		<Readable
			box={box}
			className={styles.picture}
			drawing={drawing}
			label={label}
			name="weight"
			onRead={onRead}
			read={read}
			text={(point) => `${t("kg", point.value)}, ${t("dayAndTime", point.at)}`}
		>
			{drawing === undefined || mark === undefined ? null : (
				// Drawn anew when they step on, or for another range.
				// biome-ignore lint/a11y/noSvgWithoutTitle: the slider around it says it.
				<svg
					aria-hidden
					data-draws={isLive ? "" : undefined}
					height={height}
					key={`${isLive} ${range}`}
					width={width}
				>
					<linearGradient id={fade} x1="0" x2="0" y1="0" y2="1">
						<stop className={styles.fade} offset="0" stopOpacity="0.32" />
						<stop className={styles.fade} offset="1" stopOpacity="0" />
					</linearGradient>
					<path className={styles.area} d={drawing.area} fill={`url(#${fade})`} />
					<path className={styles.dots} d={drawing.dots} data-many={drawing.shown.length > 90 ? "" : undefined} />
					{drawing.gaps.map((gap) => (
						<path className={styles.gap} d={gap} key={gap} />
					))}
					{drawing.lines.map((line) => (
						<path className={styles.line} d={line} key={line} pathLength={1} />
					))}
					{read === undefined ? null : (
						<line
							className={styles.reader}
							x1={drawing.x(read.at)}
							x2={drawing.x(read.at)}
							y1={below + 8}
							y2={height}
						/>
					)}
					<g className={styles.end}>
						{isLive && read === undefined ? (
							<circle className={styles.ring} cx={drawing.x(mark.at)} cy={drawing.y(mark.value)} r={7} />
						) : null}
						<circle className={styles.mark} cx={drawing.x(mark.at)} cy={drawing.y(mark.value)} r={7} />
					</g>
				</svg>
			)}
		</Readable>
	);
}
