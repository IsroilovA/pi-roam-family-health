// An element's own width in pixels, as it changes; 0 until it is known.
import { type RefObject, useLayoutEffect, useRef, useState } from "react";

export function useWidth(): readonly [RefObject<HTMLDivElement | null>, number] {
	const ref = useRef<HTMLDivElement>(null);
	const [width, setWidth] = useState(0);
	useLayoutEffect(() => {
		const element = ref.current;
		if (element === null) return;
		setWidth(element.clientWidth);
		const sizes = new ResizeObserver(() => setWidth(element.clientWidth));
		sizes.observe(element);
		return () => sizes.disconnect();
	}, []);
	return [ref, width];
}
