// Words for a screen reader alone, where the page shows the same in another way.
import type { ReactNode } from "react";
import styles from "./ui.module.css";

export const Spoken = ({ children }: { readonly children: ReactNode }) => (
	<span className={styles.spoken}>{children}</span>
);
