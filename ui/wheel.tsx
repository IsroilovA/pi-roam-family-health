// A number picked by turning: with a finger, a mouse wheel, the arrow keys, or by typing it.
import { type CSSProperties, type KeyboardEvent, useLayoutEffect, useRef } from "react";
import styles from "./ui.module.css";

/** In rem: a finger's row. */
const ROW = 2.5;
/** Digits typed within this time are one number. */
const TYPING_MS = 1200;

type Props = {
	readonly label: string;
	readonly min: number;
	readonly max: number;
	readonly value: number;
	readonly onChange: (value: number) => void;
	readonly text: (value: number) => string;
	/** For the tests. */
	readonly name: string;
};

export function Wheel({ label, min, max, value, onChange, text, name }: Props) {
	const scroller = useRef<HTMLDivElement>(null);
	const typed = useRef({ digits: "", at: 0 });
	const row = () => scroller.current!.scrollHeight / (max - min + 1 + 4);
	const shown = () => min + Math.round(scroller.current!.scrollTop / row());
	const clamp = (one: number) => Math.min(Math.max(one, min), max);

	useLayoutEffect(() => {
		// While it is turned it is already there.
		if (shown() !== value) scroller.current!.scrollTop = (value - min) * row();
	});

	const press = (event: KeyboardEvent) => {
		const to = {
			ArrowUp: value - 1,
			ArrowDown: value + 1,
			PageUp: value - 10,
			PageDown: value + 10,
			Home: min,
			End: max,
		}[event.key];
		if (to !== undefined) {
			event.preventDefault();
			onChange(clamp(to));
			return;
		}
		if (!/^\d$/.test(event.key)) return;
		const before = typed.current;
		const digits = (event.timeStamp - before.at < TYPING_MS ? before.digits : "") + event.key;
		typed.current = { digits, at: event.timeStamp };
		const number = Number(digits);
		// A number on its way (`17` of `178`) is no value yet.
		if (number >= min && number <= max) onChange(number);
	};
	return (
		<div
			aria-label={label}
			aria-valuemax={max}
			aria-valuemin={min}
			aria-valuenow={value}
			aria-valuetext={text(value)}
			className={styles.wheel}
			data-health-wheel={name}
			onKeyDown={press}
			onScroll={() => {
				const turned = clamp(shown());
				if (turned !== value) onChange(turned);
			}}
			ref={scroller}
			role="spinbutton"
			style={{ "--row": `${ROW}rem` } as CSSProperties}
			tabIndex={0}
		>
			{Array.from({ length: max - min + 1 }, (_, i) => min + i).map((one) => (
				// biome-ignore lint/a11y/noStaticElementInteractions lint/a11y/useKeyWithClickEvents: the wheel around it has the keys.
				<div data-current={one === value ? "" : undefined} key={one} onClick={() => onChange(one)}>
					{text(one)}
				</div>
			))}
		</div>
	);
}
