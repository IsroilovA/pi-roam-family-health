// One of a few, side by side in a pill, and the fill of the chosen one slides over to the next. Our own, not Pi's
// `SegmentedControl`: one for the pages, the range and female or male, also with none chosen yet.
import type { CSSProperties, ReactNode } from "react";
import styles from "./ui.module.css";

type Props<T extends string> = {
	readonly label: string;
	/** For the tests, as `data-health-<name>`. */
	readonly name: string;
	readonly options: readonly {
		readonly value: T;
		readonly label: ReactNode;
		/** For a screen reader, where the label doesn't say it all. */
		readonly spoken?: string | undefined;
	}[];
	/** `undefined`: none yet. */
	readonly value: T | undefined;
	readonly onChange: (value: T) => void;
	/** Each is a page. It is the larger one then, and only as wide as it needs to be. */
	readonly isPages?: boolean;
};

export function Switch<T extends string>({ label, name, options, value, onChange, isPages = false }: Props<T>) {
	const at = options.findIndex((option) => option.value === value);
	const Group = isPages ? "nav" : "fieldset";
	return (
		<Group
			aria-label={label}
			className={styles.switch}
			data-none={at < 0 ? "" : undefined}
			data-pages={isPages ? "" : undefined}
			style={{ "--count": options.length, "--at": Math.max(0, at) } as CSSProperties}
		>
			{options.map((option, i) => (
				<button
					{...{ [`data-health-${name}`]: option.value }}
					{...(isPages ? { "aria-current": i === at ? "page" : undefined } : { "aria-pressed": i === at })}
					aria-label={option.spoken}
					key={option.value}
					onClick={() => onChange(option.value)}
					type="button"
				>
					{option.label}
				</button>
			))}
		</Group>
	);
}
