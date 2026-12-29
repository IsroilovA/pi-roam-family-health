// The time, for what a page says about it.
import { type EpochMs, epochNow } from "@earendil-works/pi-roam/v1";
import { useEffect, useState } from "react";

/** The time now, told anew every half minute: "Just now" and "Today" don't go stale on an open page. */
export function useNow(): EpochMs {
	const [now, setNow] = useState(epochNow);
	useEffect(() => {
		const timer = setInterval(() => setNow(epochNow()), 30_000);
		return () => clearInterval(timer);
	}, []);
	return now;
}

/** Whether `time` has passed, told anew when it does. `undefined`: long ago. */
export function useHasPassed(time: EpochMs | undefined): boolean {
	const [, setLast] = useState<EpochMs>();
	const passed = time === undefined || epochNow() >= time;
	useEffect(() => {
		if (passed) return;
		const timer = setTimeout(() => setLast(time), time - epochNow());
		return () => clearTimeout(timer);
	}, [passed, time]);
	return passed;
}
