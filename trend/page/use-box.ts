// An element's own size in pixels, as it changes; 0 until it is known.
import { type RefObject, useLayoutEffect, useRef, useState } from "react";

type Size = { readonly width: number; readonly height: number };

export function useBox(): readonly [RefObject<HTMLDivElement | null>, Size] {
	const ref = useRef<HTMLDivElement>(null);
	const [size, setSize] = useState<Size>({ width: 0, height: 0 });
	useLayoutEffect(() => {
		const element = ref.current;
		if (element === null) return;
		const measure = () => {
			const { clientWidth: width, clientHeight: height } = element;
			setSize((before) => (before.width === width && before.height === height ? before : { width, height }));
		};
		measure();
		const sizes = new ResizeObserver(measure);
		sizes.observe(element);
		return () => sizes.disconnect();
	}, []);
	return [ref, size];
}

export function useWidth(): readonly [RefObject<HTMLDivElement | null>, number] {
	const [ref, { width }] = useBox();
	return [ref, width];
}
