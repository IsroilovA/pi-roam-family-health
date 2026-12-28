// A number that runs up or down to where it is.
import { useEffect, useState } from "react";

const RUN_MS = 1100;

/** `value`, reached from `from` once `runs`; without motion for who asked for less of it. */
export function useCountUp(value: number, from: number, runs: boolean): number {
	const [shown, setShown] = useState(runs && movesAtAll() ? from : value);
	useEffect(() => {
		if (!runs || !movesAtAll()) {
			setShown(value);
			return;
		}
		const start = performance.now();
		let frame = requestAnimationFrame(function step(now) {
			const done = Math.min(1, (now - start) / RUN_MS);
			setShown(from + (value - from) * (1 - (1 - done) ** 4));
			if (done < 1) frame = requestAnimationFrame(step);
		});
		return () => cancelAnimationFrame(frame);
	}, [value, from, runs]);
	return shown;
}

const movesAtAll = () => !matchMedia("(prefers-reduced-motion: reduce)").matches;
