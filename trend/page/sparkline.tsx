// A trend at a glance: its line, and where it ends. What it says stands beside it in words.
import type { EpochMs } from "@earendil-works/pi-roam/v1";
import { drawingOf } from "../drawing.ts";
import type { Point, Range } from "../trend.ts";
import styles from "./trend.module.css";
import { useWidth } from "./use-width.ts";

type Props = {
	readonly points: readonly Point[];
	readonly range: Range;
	readonly now: EpochMs;
	readonly least: number;
	readonly height: number;
	/** The last weigh-in has just come in: it is marked instead of the line's end. */
	readonly fresh?: boolean;
};

export function Sparkline({ points, range, now, least, height, fresh = false }: Props) {
	const [box, width] = useWidth();
	const inset = { top: 5, right: fresh ? 22 : 5, bottom: 5, left: 3 };
	const drawing =
		width === 0 ? undefined : drawingOf(points, range, now, { least, dots: fresh, frame: { width, height, inset } });
	const mark = fresh ? points.at(-1) : drawing?.end;
	return (
		<span aria-hidden className={styles.chart} ref={box} style={{ blockSize: height }}>
			{drawing === undefined || mark === undefined ? null : (
				// biome-ignore lint/a11y/noSvgWithoutTitle: hidden, as the words beside it say it.
				<svg height={height} width={width}>
					{drawing.gaps.map((gap) => (
						<path className={styles.gap} d={gap} key={gap} />
					))}
					{drawing.lines.map((line) => (
						<path className={styles.line} d={line} key={line} />
					))}
					{fresh ? (
						<circle className={styles.ring} cx={drawing.x(mark.at)} cy={drawing.y(mark.value)} r={5} />
					) : null}
					<circle className={styles.mark} cx={drawing.x(mark.at)} cy={drawing.y(mark.value)} r={fresh ? 5 : 3} />
				</svg>
			)}
		</span>
	);
}
