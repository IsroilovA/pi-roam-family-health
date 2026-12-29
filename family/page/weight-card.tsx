// The card of a person's weight: the last one, as large as it can be, over the picture of where it is going. Calm most of the
// time, and alive while they have just stepped on.
import type { EpochMs } from "@earendil-works/pi-roam/v1";
import { EditIcon, useMessages } from "@earendil-works/pi-roam/v1/web";
import { useMemo, useState } from "react";
import { BmiRuler } from "../../body/page/bmi-ruler.tsx";
import { useValueText } from "../../body/page/use-value-text.ts";
import { type Body, WEIGHT_CARD_VALUES } from "../../body/values.ts";
import { messages } from "../../messages.ts";
import type { Person } from "../../people/person.ts";
import { drawingOf } from "../../trend/drawing.ts";
import { Readable } from "../../trend/page/readable.tsx";
import { TrendShapes } from "../../trend/page/trend-shapes.tsx";
import { useBox } from "../../trend/page/use-box.ts";
import { useSentence } from "../../trend/page/use-sentence.ts";
import { sentenceOf } from "../../trend/sentence.ts";
import type { Point, Range } from "../../trend/trend.ts";
import { Spoken } from "../../ui/spoken.tsx";
import { useCountUp } from "../../ui/use-count-up.ts";
import { Weight } from "../../weigh-ins/page/weight.tsx";
import { WEIGHT_LEAST, WEIGHT_STEADY } from "../../weigh-ins/weigh-in.ts";
import styles from "./weight-card.module.css";

type Props = {
	readonly person: Person;
	/** Their weights, the oldest first, from before `range` on. */
	readonly points: readonly Point[];
	readonly range: Range;
	readonly now: EpochMs;
	/** They have just stepped on. */
	readonly isLive: boolean;
	/** What the scale has just measured of it, once it is there. */
	readonly body: Body | undefined;
	/** Said under the sentence, where it helps. */
	readonly hint: string | undefined;
	/** `undefined`: the reader may not change them. */
	readonly onEdit: (() => void) | undefined;
};

export function WeightCard({ person, points, range, now, isLive, body, hint, onEdit }: Props) {
	const { t } = useMessages(messages);
	const sentence = useSentence();
	const [chosen, setChosen] = useState<Point>();
	// Once they step on, or for another range, the points are new ones, and nothing of them is read.
	const read = chosen !== undefined && points.includes(chosen) ? chosen : undefined;
	const last = points.at(-1);
	const said = sentence(sentenceOf(points, range, WEIGHT_STEADY, now), "kg");
	return (
		<section
			className={styles.card}
			data-empty={last === undefined ? "" : undefined}
			data-live={isLive ? "" : undefined}
			data-health-weight-card={person.name}
		>
			<div aria-live={isLive ? "polite" : undefined} className={styles.words}>
				{last === undefined ? (
					<p className={styles.empty}>{said}</p>
				) : (
					<>
						<p className={styles.when}>
							{read === undefined ? t("when", last.at, now) : t("dayAndTime", read.at)}
						</p>
						{/* Another weigh-in is another run of the number. */}
						<Weighed
							before={points.at(-2)?.value ?? last.value}
							heightCm={person.heightCm}
							isLive={isLive}
							key={last.at}
							last={last.value}
							read={read?.value}
							said={said}
						/>
					</>
				)}
				{hint === undefined ? null : <p className={styles.hint}>{hint}</p>}
			</div>
			{last === undefined ? null : (
				<Picture
					isLive={isLive}
					label={t("weightChart", person.name, said)}
					now={now}
					onRead={setChosen}
					points={points}
					range={range}
					read={read}
				/>
			)}
			{body === undefined ? null : <FirstValues body={body} />}
			{onEdit === undefined ? null : (
				<button
					aria-label={t("changePerson", person.name)}
					className={styles.edit}
					data-health-edit-person=""
					onClick={onEdit}
					type="button"
				>
					<EditIcon />
				</button>
			)}
		</section>
	);
}

type WeightProps = {
	readonly last: number;
	readonly before: number;
	readonly isLive: boolean;
	/** The one being read, which is shown as it is. */
	readonly read: number | undefined;
	/** The trend's sentence, which stands between the two. */
	readonly said: string;
	readonly heightCm: number;
};

/** The weight and its BMI, which move as one. */
function Weighed({ last, before, isLive, read, said, heightCm }: WeightProps) {
	const { t } = useMessages(messages);
	const run = useCountUp(last, before, isLive);
	const kg = read ?? last;
	return (
		<>
			<p className={styles.weight} data-long={kg >= 100 ? "" : undefined} data-health-weight={kg}>
				<span aria-hidden>
					<Weight kg={read ?? run} />
				</span>
				<Spoken>{t("kg", kg)}</Spoken>
			</p>
			<p className={styles.said}>{said}</p>
			<div className={styles.bmi}>
				<BmiRuler heightCm={heightCm} kg={read ?? run} saidKg={kg} />
			</div>
		</>
	);
}

function FirstValues({ body }: { readonly body: Body }) {
	const { t } = useMessages(messages);
	const text = useValueText();
	return (
		<dl className={styles.values} data-health-first-values="">
			{WEIGHT_CARD_VALUES.map((value) => (
				<div key={value.name}>
					<dt>{t(value.name)}</dt>
					<dd>{text.plain(value, value.of(body) ?? 0)}</dd>
				</div>
			))}
		</dl>
	);
}

/** Room for them, there from the start: the line doesn't move once they come. */
const VALUES_PX = 88;

type PictureProps = Pick<Props, "points" | "range" | "now" | "isLive"> & {
	readonly read: Point | undefined;
	readonly onRead: (point: Point | undefined) => void;
	readonly label: string;
};

/** The trend across the whole width, below the words. Only here a weigh-in is read. */
function Picture({ points, range, now, isLive, label, read, onRead }: PictureProps) {
	const { t } = useMessages(messages);
	const [box, { width, height }] = useBox();
	const bottom = isLive ? VALUES_PX : height * 0.25;
	const drawing = useMemo(
		() =>
			width === 0
				? undefined
				: drawingOf(points, range, now, {
						least: WEIGHT_LEAST,
						dots: true,
						frame: { width, height, inset: { top: 12, right: 28, bottom, left: 0 } },
					}),
		[points, range, now, width, height, bottom],
	);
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
					<TrendShapes dots drawing={drawing} filled />
					{read === undefined ? null : (
						<line className={styles.reader} x1={drawing.x(read.at)} x2={drawing.x(read.at)} y1={0} y2={height} />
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
