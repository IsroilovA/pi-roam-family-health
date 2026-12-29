// The eight colors, one of them theirs. One that somebody has shows whose it is, and can be taken too.
import { useMessages } from "@earendil-works/pi-roam/v1/web";
import { useId } from "react";
import { messages } from "../../messages.ts";
import { COLORS, type Person } from "../person.ts";
import { colorOf, Face } from "./face.tsx";
import styles from "./form.module.css";

type Props = {
	readonly value: number;
	/** Theirs, whose initial the color gets. */
	readonly name: string;
	readonly onChange: (color: number) => void;
	/** Who else is here. */
	readonly others: readonly Person[];
};

export function ColorChoice({ value, name, onChange, others }: Props) {
	const { t } = useMessages(messages);
	const group = useId();
	return (
		<fieldset aria-label={t("color")} className={styles.dots}>
			{COLORS.map((color) => {
				const holder = others.find((one) => one.color === color);
				return (
					<label key={color} style={colorOf(color)}>
						<input
							aria-label={
								holder === undefined ? t("colorName", color) : `${t("colorName", color)}, ${holder.name}`
							}
							checked={color === value}
							data-health-color={color}
							name={group}
							onChange={() => onChange(color)}
							type="radio"
						/>
						<Face color={color} name={color === value ? name : (holder?.name ?? "")} />
					</label>
				);
			})}
		</fieldset>
	);
}
