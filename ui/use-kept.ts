// What the page shows while the next is on its way: over a slow line that is long enough to see it empty, and jump.
import { useState } from "react";

/** `value`, or while it is `undefined` what it was last. */
export function useKept<T>(value: T | undefined): T | undefined {
	const [last, setLast] = useState(value);
	if (value !== undefined && value !== last) setLast(value);
	return value ?? last;
}
