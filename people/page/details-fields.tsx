// Who someone is, for the body formulas: sex, birth date and height, the last two by turning.
import { SegmentedControl } from "@earendil-works/elanor-react";
import { ExpandLessIcon, ExpandMoreIcon, useMessages } from "@earendil-works/pi-roam/v1/web";
import { type ReactNode, useState } from "react";
import { messages } from "../../messages.ts";
import { Wheel } from "../../ui/wheel.tsx";
import { type Details, HEIGHTS, type Sex } from "../person.ts";
import styles from "./form.module.css";

/** What is entered so far. */
export type Draft = Partial<Details>;

export const isWhole = (draft: Draft): draft is Details =>
	draft.sex !== undefined && draft.bornOn !== undefined && draft.heightCm !== undefined;

/** Where the wheels start. */
const START = { bornOn: "1990-06-15", heightCm: 170 } as const;
const OLDEST = 110;

type Props = { readonly draft: Draft; readonly onChange: (change: Draft) => void };

export function DetailsFields({ draft, onChange }: Props) {
	const { t } = useMessages(messages);
	const [open, setOpen] = useState<"bornOn" | "height">();
	const { sex, bornOn, heightCm } = draft;
	/** Opened, a wheel shows something, and that is then what is entered. */
	const toggle = (one: "bornOn" | "height") => {
		setOpen(open === one ? undefined : one);
		if (one === "bornOn" && bornOn === undefined) onChange({ bornOn: START.bornOn });
		if (one === "height" && heightCm === undefined) onChange({ heightCm: START.heightCm });
	};
	return (
		<>
			<SegmentedControl.Root
				aria-label={t("sex")}
				className={styles.sexes}
				// Cast: the items' values.
				onValueChange={([value]) => value !== undefined && onChange({ sex: value as Sex })}
				value={sex === undefined ? [] : [sex]}
			>
				<SegmentedControl.Item data-health-sex="female" value="female">
					{t("female")}
				</SegmentedControl.Item>
				<SegmentedControl.Item data-health-sex="male" value="male">
					{t("male")}
				</SegmentedControl.Item>
			</SegmentedControl.Root>
			<Turned
				isOpen={open === "bornOn"}
				label={t("bornOn")}
				name="born-on"
				onToggle={() => toggle("bornOn")}
				value={bornOn === undefined ? undefined : t("date", bornOn)}
			>
				<DateWheels onChange={(bornOn) => onChange({ bornOn })} value={bornOn ?? START.bornOn} />
			</Turned>
			<Turned
				isOpen={open === "height"}
				label={t("height")}
				name="height"
				onToggle={() => toggle("height")}
				value={heightCm === undefined ? undefined : t("cm", heightCm)}
			>
				<HeightWheel onChange={(heightCm) => onChange({ heightCm })} value={heightCm ?? START.heightCm} />
			</Turned>
		</>
	);
}

type TurnedProps = {
	readonly label: string;
	readonly name: string;
	readonly value: string | undefined;
	readonly isOpen: boolean;
	readonly onToggle: () => void;
	readonly children: ReactNode;
};

/** A value, and the wheels that change it once it is pressed. */
function Turned({ label, name, value, isOpen, onToggle, children }: TurnedProps) {
	const { t } = useMessages(messages);
	return (
		<div className={styles.turned} data-open={isOpen ? "" : undefined}>
			<button aria-expanded={isOpen} data-health-field={name} onClick={onToggle} type="button">
				<span>{label}</span>
				<b data-empty={value === undefined ? "" : undefined}>{value ?? t("choose")}</b>
				{isOpen ? <ExpandLessIcon /> : <ExpandMoreIcon />}
			</button>
			{isOpen ? <div className={styles.wheels}>{children}</div> : null}
		</div>
	);
}

type WheelProps<T> = { readonly value: T; readonly onChange: (value: T) => void };

/** In whole centimeters. Typed as meters, 1.78, it is the same three digits. */
export function HeightWheel({ value, onChange }: WheelProps<number>) {
	const { t } = useMessages(messages);
	return (
		<Wheel
			label={t("height")}
			max={HEIGHTS.max}
			min={HEIGHTS.min}
			name="height"
			onChange={onChange}
			text={(cm) => t("cm", cm)}
			value={Math.round(value)}
		/>
	);
}

/** `value`: as `1986-04-12`. */
function DateWheels({ value, onChange }: WheelProps<string>) {
	const { t } = useMessages(messages);
	const [year = 0, month = 0, day = 0] = value.split("-").map(Number);
	const change = (to: { year?: number; month?: number; day?: number }) => {
		const next = { year, month, day, ...to };
		// The 31st of a shorter month is its last.
		const last = daysIn(next.year, next.month);
		onChange(`${next.year}-${two(next.month)}-${two(Math.min(next.day, last))}`);
	};
	const thisYear = new Date().getFullYear();
	return (
		<>
			<Wheel
				label={t("dayWheel")}
				max={daysIn(year, month)}
				min={1}
				name="day"
				onChange={(day) => change({ day })}
				text={String}
				value={day}
			/>
			<Wheel
				label={t("monthWheel")}
				max={12}
				min={1}
				name="month"
				onChange={(month) => change({ month })}
				text={(one) => t("monthName", one - 1)}
				value={month}
			/>
			<Wheel
				label={t("yearWheel")}
				max={thisYear}
				min={thisYear - OLDEST}
				name="year"
				onChange={(year) => change({ year })}
				text={String}
				value={year}
			/>
		</>
	);
}

const two = (number: number) => String(number).padStart(2, "0");
const daysIn = (year: number, month: number) => new Date(year, month, 0).getDate();
