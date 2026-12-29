// A drawn trend: its lines, what lies between them, and the weigh-ins around it. Whoever draws it gives its color and
// width: `--trend`, `--trend-width`.
import { useId } from "react";
import type { Drawing } from "../drawing.ts";
import styles from "./trend-shapes.module.css";

/** With more dots than this they are fainter. */
const MANY = 90;

type Props = {
	readonly drawing: Drawing;
	/** Filled below, fading to nothing. */
	readonly filled?: boolean;
	readonly dots?: boolean;
};

export function TrendShapes({
	drawing: { area, dots, shown, gaps, lines },
	filled = false,
	dots: hasDots = false,
}: Props) {
	const fade = useId();
	return (
		<>
			{filled ? (
				<>
					<linearGradient id={fade} x1="0" x2="0" y1="0" y2="1">
						<stop className={styles.fade} offset="0" stopOpacity="0.3" />
						<stop className={styles.fade} offset="1" stopOpacity="0" />
					</linearGradient>
					<path className={styles.area} d={area} fill={`url(#${fade})`} />
				</>
			) : null}
			{hasDots ? <path className={styles.dots} d={dots} data-many={shown.length > MANY ? "" : undefined} /> : null}
			{gaps.map((gap) => (
				<path className={styles.gap} d={gap} key={gap} />
			))}
			{lines.map((line) => (
				<path className={styles.line} d={line} key={line} pathLength={1} />
			))}
		</>
	);
}
