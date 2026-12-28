// Our own button: round, and only as loud as what it does.
import type { ReactNode } from "react";
import styles from "./ui.module.css";

type Props = {
	/** `color`: the one thing to do, in the color around it. `soft`: also fine. `quiet`: seldom wanted. */
	readonly tone: "color" | "soft" | "quiet";
	/** For the tests, as `data-health-<name>`. */
	readonly name: string;
	readonly onPress: () => void;
	readonly disabled?: boolean;
	/** Its act is out: it waits, and can't be pressed again. */
	readonly pending?: boolean;
	readonly isOpen?: boolean;
	readonly children: ReactNode;
};

export const Pill = ({ tone, name, onPress, disabled = false, pending = false, isOpen, children }: Props) => (
	<button
		{...{ [`data-health-${name}`]: "" }}
		aria-busy={pending || undefined}
		aria-expanded={isOpen}
		className={styles.pill}
		data-tone={tone}
		disabled={disabled || pending}
		onClick={onPress}
		type="button"
	>
		{children}
	</button>
);
