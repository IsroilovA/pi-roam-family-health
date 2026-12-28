// A trend at a glance: its line, and where it ends. What it says stands beside it in words.
import type { EpochMs } from "@earendil-works/pi-roam/v1";
import { useId } from "react";
import { drawingOf } from "../drawing.ts";
import type { Point, Range } from "../trend.ts";
import styles from "./trend.module.css";
import { useWidth } from "./use-box.ts";

type Props = {
	readonly points: readonly Point[];
	readonly range: Range;
	readonly now: EpochMs;
	readonly least: number;
	readonly height: number;
	/** Filled down to its bottom edge, as part of a card. */
	readonly filled?: boolean;
};

export function MiniTrend({ points, range, now, least, height, filled = false }: Props) {
	const [box, width] = useWidth();
	const fade = useId();
	const inset = filled ? { top: 6, right: 14, bottom: 10, left: 0 } : { top: 5, right: 5, bottom: 5, left: 3 };
	const drawing =
		width === 0 ? undefined : drawingOf(points, range, now, { least, dots: false, frame: { width, height, inset } });
	return (
		<span aria-hidden className={styles.chart} ref={box} style={{ blockSize: height }}>
			{drawing === undefined ? null : (
				// biome-ignore lint/a11y/noSvgWithoutTitle: hidden, as the words beside it say it.
				<svg height={height} width={width}>
					{filled ? (
						<>
							<linearGradient id={fade} x1="0" x2="0" y1="0" y2="1">
								<stop className={styles.fade} offset="0" stopOpacity="0.3" />
								<stop className={styles.fade} offset="1" stopOpacity="0" />
							</linearGradient>
							<path d={drawing.area} fill={`url(#${fade})`} />
						</>
					) : null}
					{drawing.gaps.map((gap) => (
						<path className={styles.gap} d={gap} key={gap} />
					))}
					{drawing.lines.map((line) => (
						<path className={styles.line} d={line} key={line} />
					))}
					<circle
						className={styles.mark}
						cx={drawing.x(drawing.end.at)}
						cy={drawing.y(drawing.end.value)}
						r={filled ? 4 : 3}
					/>
				</svg>
			)}
		</span>
	);
}
