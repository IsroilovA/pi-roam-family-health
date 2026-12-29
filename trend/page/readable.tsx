// What a trend is drawn in, so that one weigh-in can be read off it: by touch, by mouse, or by the arrow keys.
import { type KeyboardEvent, type PointerEvent, type ReactNode, type RefObject, useRef } from "react";
import type { Drawing } from "../drawing.ts";
import type { Point } from "../trend.ts";

/** A finger that has moved less than this hasn't said where it is going. */
const MOVED_PX = 8;

type Props = {
	readonly drawing: Drawing | undefined;
	/** The one being read, which its owner keeps and says. */
	readonly read: Point | undefined;
	readonly onRead: (point: Point | undefined) => void;
	/** What it shows, and what a point of it is, in words. */
	readonly label: string;
	readonly text: (point: Point) => string;
	readonly className: string | undefined;
	readonly height?: number;
	readonly box: RefObject<HTMLDivElement | null>;
	/** For the tests. */
	readonly name: string;
	readonly children: ReactNode;
};

export function Readable({ drawing, read, onRead, label, text, className, height, box, name, children }: Props) {
	const shown = drawing?.shown ?? [];
	const at = read === undefined ? shown.length - 1 : shown.indexOf(read);
	const now = shown[at];
	/** Where a finger landed, until it reads: most often it is there to scroll. */
	const landed = useRef<{ readonly x: number; readonly y: number }>(undefined);
	const land = (event: PointerEvent) => {
		if (event.pointerType === "touch") landed.current = { x: event.clientX, y: event.clientY };
		else point(event);
	};
	const point = (event: PointerEvent) => {
		if (drawing === undefined) return;
		if (landed.current !== undefined) {
			const away = Math.abs(event.clientX - landed.current.x);
			if (away < MOVED_PX || away <= Math.abs(event.clientY - landed.current.y)) return;
			landed.current = undefined;
		}
		const x = event.clientX - event.currentTarget.getBoundingClientRect().left;
		const away = (one: Point) => Math.abs(drawing.x(one.at) - x);
		onRead(shown.reduce((nearest, one) => (away(one) < away(nearest) ? one : nearest)));
	};
	const press = (event: KeyboardEvent) => {
		const to = { ArrowLeft: at - 1, ArrowRight: at + 1, Home: 0, End: shown.length - 1 }[event.key];
		if (to === undefined) return;
		event.preventDefault();
		onRead(shown[Math.min(Math.max(to, 0), shown.length - 1)]);
	};
	return (
		<div
			aria-label={label}
			aria-valuemax={Math.max(0, shown.length - 1)}
			aria-valuemin={0}
			aria-valuenow={Math.max(0, at)}
			aria-valuetext={now && text(now)}
			className={className}
			data-health-trend={name}
			onBlur={() => onRead(undefined)}
			onKeyDown={press}
			onPointerDown={land}
			onPointerLeave={() => onRead(undefined)}
			onPointerMove={point}
			onPointerUp={(event) => (event.pointerType === "touch" ? onRead(undefined) : undefined)}
			ref={box}
			role="slider"
			style={{ blockSize: height }}
			tabIndex={0}
		>
			{children}
		</div>
	);
}
