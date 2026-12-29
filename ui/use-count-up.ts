// A number that runs up or down to where it is, once.
import { useEffect, useState } from "react";

const RUN_MS = 1100;

/** `value`, reached from `from` if it `runs`; without motion for who asked for less of it. */
export function useCountUp(value: number, from: number, runs: boolean): number {
	const moves = runs && !matchMedia("(prefers-reduced-motion: reduce)").matches;
	const [done, setDone] = useState(moves ? 0 : 1);
	useEffect(() => {
		if (!moves) return setDone(1);
		const start = performance.now();
		let frame = requestAnimationFrame(function step(now) {
			const part = Math.min(1, (now - start) / RUN_MS);
			setDone(1 - (1 - part) ** 4);
			if (part < 1) frame = requestAnimationFrame(step);
		});
		return () => cancelAnimationFrame(frame);
	}, [moves]);
	return from + (value - from) * done;
}
