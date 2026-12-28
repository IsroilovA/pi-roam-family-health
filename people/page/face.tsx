// A person's initial in their color, and the color for whatever else is theirs.
import { PersonInitial } from "@earendil-works/pi-roam/v1/web/chrome";
import { type ComponentType, type CSSProperties, useMemo } from "react";
import type { Person } from "../person.ts";
import styles from "./people.module.css";

/** Sets `--person` for everything below. */
export const colorOf = ({ color }: Person) =>
	({ "--person": `var(--semantic-color-text-message-sender-${color})` }) as CSSProperties;

export const Face = ({ person }: { readonly person: Person }) => (
	<span className={styles.face} style={colorOf(person)}>
		<PersonInitial name={person.name} />
	</span>
);

/** The face as the icon of a row or a sheet. */
export const useFace = (person: Person): ComponentType => useMemo(() => () => <Face person={person} />, [person]);
