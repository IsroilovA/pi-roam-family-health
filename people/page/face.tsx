// A person's initial in their color, and that color for whatever else is theirs. Pi has no pictures of people.
import { type ComponentType, type CSSProperties, useMemo } from "react";
import type { Person } from "../person.ts";
import styles from "./face.module.css";

/** Sets `--person` for everything below. */
export const colorOf = (color: number) => ({ "--person": `var(--person-${color})` }) as CSSProperties;

type Props = { readonly name: string; readonly color: number; readonly size?: "small" | "medium" | "large" };

/** Hidden from a screen reader: the name stands beside it. */
export const Face = ({ name, color, size = "medium" }: Props) => (
	<span aria-hidden className={`${styles.colors} ${styles.face}`} data-size={size} style={colorOf(color)}>
		{Array.from(name)[0]?.toUpperCase()}
	</span>
);

/** What `colorOf` needs around it. */
export const { colors } = styles;

/** The face as the icon of a row or a sheet. */
export const useFace = ({ name, color }: Pick<Person, "name" | "color">): ComponentType =>
	useMemo(() => () => <Face color={color} name={name} size="small" />, [name, color]);
