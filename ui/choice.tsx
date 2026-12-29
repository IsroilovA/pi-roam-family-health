// One of a few, side by side.
import { SegmentedControl } from "@earendil-works/elanor-react";
import styles from "./ui.module.css";

type Props<T extends string> = {
	readonly label: string;
	/** For the tests, as `data-health-<name>`. */
	readonly name: string;
	readonly options: readonly { readonly value: T; readonly label: string }[];
	readonly value: T | undefined;
	readonly onChange: (value: T) => void;
};

export const Choice = <T extends string>({ label, name, options, value, onChange }: Props<T>) => (
	<SegmentedControl.Root
		aria-label={label}
		className={styles.choice}
		// Pressed again it stays. Cast: the items' values.
		onValueChange={([next]) => next !== undefined && onChange(next as T)}
		value={value === undefined ? [] : [value]}
	>
		{options.map((option) => (
			<SegmentedControl.Item {...{ [`data-health-${name}`]: option.value }} key={option.value} value={option.value}>
				{option.label}
			</SegmentedControl.Item>
		))}
	</SegmentedControl.Root>
);
