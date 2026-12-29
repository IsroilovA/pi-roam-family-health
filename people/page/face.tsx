// A person's initial in their color, and that color for whatever else is theirs. Pi has no pictures of people.
import { type ComponentType, type CSSProperties, useMemo } from "react";
import type { Person } from "../person.ts";
import styles from "./face.module.css";

/** Sets `--person` for everything below. `undefined`: nobody's color. */
export const colorOf = (color: number | undefined) =>
	({
		"--person": color === undefined ? "var(--semantic-color-text-secondary)" : `var(--person-${color})`,
	}) as CSSProperties;

type Props = {
	readonly name: string;
	readonly color: number | undefined;
	readonly size?: "icon" | "small" | "medium" | "large";
};

/** Hidden from a screen reader: the name stands beside it. */
export const Face = ({ name, color, size = "medium" }: Props) => (
	<span aria-hidden className={`${styles.colors} ${styles.face}`} data-size={size} style={colorOf(color)}>
		{Array.from(name)[0]?.toUpperCase()}
	</span>
);

/** What `colorOf` needs around it. */
export const { colors } = styles;

/** The face as the icon of a row or a sheet; `undefined` for nobody. */
export function useFace(person: Pick<Person, "name" | "color"> | undefined): ComponentType | undefined {
	const { name, color } = person ?? {};
	return useMemo(
		() =>
			name === undefined || color === undefined ? undefined : () => <Face color={color} name={name} size="icon" />,
		[name, color],
	);
}
