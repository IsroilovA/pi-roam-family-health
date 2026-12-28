// The large chart: the trend, the weigh-ins as faint dots around it, and what each was, by touch, mouse or arrow keys.
import type { EpochMs } from "@earendil-works/pi-roam/v1";
import { useMessages } from "@earendil-works/pi-roam/v1/web";
import { type KeyboardEvent, type PointerEvent, useMemo } from "react";
import { messages } from "../../messages.ts";
import { drawingOf, namedDays, roundValues } from "../drawing.ts";
import type { Point, Range } from "../trend.ts";
import styles from "./trend.module.css";
import { useWidth } from "./use-width.ts";

const INSET = { top: 10, right: 34, bottom: 24, left: 4 };
/** Room for one day's name. */
const NAME_WIDTH = 76;
const MANY = 90;

type Props = {
	readonly points: readonly Point[];
	readonly range: Range;
	readonly now: EpochMs;
	readonly least: number;
	readonly height: number;
	/** What it shows, and what it says. */
	readonly label: string;
	readonly unit: (value: number) => string;
	/** The one of `points` being read, which its owner keeps and says. */
	readonly read: Point | undefined;
	readonly onRead: (point: Point | undefined) => void;
};

export function Chart({ points, range, now, least, height, label, unit, read, onRead }: Props) {
	const { t } = useMessages(messages);
	const [box, width] = useWidth();
	const drawing = useMemo(
		() =>
			width === 0
				? undefined
				: drawingOf(points, range, now, { least, dots: true, frame: { width, height, inset: INSET } }),
		[points, range, now, least, width, height],
	);
	const shown = drawing?.shown ?? [];
	const at = read === undefined ? -1 : shown.indexOf(read);
	const mark = shown[at] ?? shown.at(-1);

	const point = (event: PointerEvent) => {
		if (drawing === undefined || box.current === null) return;
		const x = event.clientX - box.current.getBoundingClientRect().left;
		const away = (one: Point) => Math.abs(drawing.x(one.at) - x);
		onRead(shown.reduce((nearest, one) => (away(one) < away(nearest) ? one : nearest)));
	};
	const press = (event: KeyboardEvent) => {
		const from = at === -1 ? shown.length - 1 : at;
		const to = { ArrowLeft: from - 1, ArrowRight: from + 1, Home: 0, End: shown.length - 1 }[event.key];
		if (to === undefined) return;
		event.preventDefault();
		onRead(shown[Math.min(Math.max(to, 0), shown.length - 1)]);
	};
	return (
		<div
			aria-label={label}
			aria-valuemax={Math.max(0, shown.length - 1)}
			aria-valuemin={0}
			aria-valuenow={mark === undefined ? 0 : shown.indexOf(mark)}
			aria-valuetext={mark === undefined ? undefined : `${unit(mark.value)}, ${t("dayAndTime", mark.at)}`}
			className={`${styles.chart} ${styles.read}`}
			data-miscale-chart=""
			onBlur={() => onRead(undefined)}
			onKeyDown={press}
			onPointerDown={point}
			onPointerLeave={() => onRead(undefined)}
			onPointerMove={point}
			onPointerUp={(event) => (event.pointerType === "touch" ? onRead(undefined) : undefined)}
			ref={box}
			role="slider"
			style={{ blockSize: height }}
			tabIndex={0}
		>
			{drawing === undefined || mark === undefined ? null : (
				// biome-ignore lint/a11y/noSvgWithoutTitle: the slider around it says it.
				<svg aria-hidden height={height} width={width}>
					{points.length === 1 ? null : (
						<>
							{roundValues(drawing.lowest, drawing.highest).map((value) => (
								<g key={value}>
									<line
										className={styles.grid}
										x1={INSET.left}
										x2={width - INSET.right}
										y1={drawing.y(value)}
										y2={drawing.y(value)}
									/>
									<text className={styles.axis} textAnchor="end" x={width} y={drawing.y(value) + 4}>
										{t("tick", value)}
									</text>
								</g>
							))}
							{namedDays(drawing.from, drawing.to, Math.max(2, Math.floor(width / NAME_WIDTH))).map((day) => (
								<text
									className={styles.axis}
									key={day.at}
									// In the middle of it, unless the edge would cut it.
									textAnchor={drawing.x(day.at) < NAME_WIDTH / 4 ? "start" : "middle"}
									x={drawing.x(day.at)}
									y={height - 4}
								>
									{t(day.unit, day.at)}
								</text>
							))}
						</>
					)}
					<path className={styles.dots} d={drawing.dots} data-many={shown.length > MANY ? "" : undefined} />
					{drawing.gaps.map((gap) => (
						<path className={styles.gap} d={gap} key={gap} />
					))}
					{drawing.lines.map((line) => (
						<path className={styles.line} d={line} key={line} />
					))}
					{read === undefined ? null : (
						<line
							className={styles.reader}
							x1={drawing.x(mark.at)}
							x2={drawing.x(mark.at)}
							y1={INSET.top}
							y2={height - INSET.bottom}
						/>
					)}
					<circle className={styles.mark} cx={drawing.x(mark.at)} cy={drawing.y(mark.value)} r={5} />
				</svg>
			)}
		</div>
	);
}
