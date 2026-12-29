// Something that may go: it folds up, and what is below moves up with it.
import { type ReactNode, useEffect, useState } from "react";
import styles from "./ui.module.css";

/** As in `ui.module.css`. */
const FOLD_MS = 350;

/** `children`: `undefined` once they are gone. */
export function Folding({ children }: { readonly children: ReactNode | undefined }) {
	const isGone = children === undefined;
	/** What was there last, until it is folded. */
	const [last, setLast] = useState(children);
	if (!isGone && children !== last) setLast(children);
	useEffect(() => {
		if (!isGone) return;
		const timer = setTimeout(() => setLast(undefined), FOLD_MS);
		return () => clearTimeout(timer);
	}, [isGone]);
	return (
		<div className={styles.folding} data-gone={isGone ? "" : undefined} inert={isGone}>
			<div>{children ?? last}</div>
		</div>
	);
}
