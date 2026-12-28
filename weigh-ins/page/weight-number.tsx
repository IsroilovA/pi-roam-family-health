// A weight, as large as what matters most.
import { useMessages } from "@earendil-works/pi-roam/v1/web";
import type { ReactNode } from "react";
import { messages } from "../../messages.ts";
import styles from "./weigh-ins.module.css";

/** `kg`, and what is said about it below. */
export function WeightNumber({ kg, children }: { readonly kg: number; readonly children: ReactNode }) {
	const { t } = useMessages(messages);
	return (
		<div className={styles.number}>
			<span className={styles.huge} data-miscale-weight={kg}>
				{t("tenths", kg)}
				<small> {t("kgUnit")}</small>
			</span>
			{children}
		</div>
	);
}
