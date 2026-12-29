// Something that may go: it folds up, and what is below moves up with it.
import { type ReactNode, useEffect, useState } from "react";
import styles from "./ui.module.css";

/** As in `ui.module.css`. */
const FOLD_MS = 350;

type Props = {
	/** `undefined` once it is gone. */
	readonly children: ReactNode | undefined;
	/** The page it is on. On another page it is gone at once. */
	readonly on: string;
};

export function Folding({ children, on }: Props) {
	const isGone = children === undefined;
	/** What was there last, until it is folded. */
	const [last, setLast] = useState<Props>();
	if (!isGone && (children !== last?.children || on !== last?.on)) setLast({ children, on });
	useEffect(() => {
		if (!isGone) return;
		const timer = setTimeout(() => setLast(undefined), FOLD_MS);
		return () => clearTimeout(timer);
	}, [isGone]);
	return (
		<div className={styles.folding} data-gone={isGone ? "" : undefined} inert={isGone}>
			<div>{children ?? (last?.on === on ? last.children : undefined)}</div>
		</div>
	);
}
