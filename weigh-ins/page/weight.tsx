// A weight as the largest thing around it, its unit small. `--weight-size` is how large.
import { useMessages } from "@earendil-works/pi-roam/v1/web";
import { messages } from "../../messages.ts";
import styles from "./weight.module.css";

export function Weight({ kg }: { readonly kg: number }) {
	const { t } = useMessages(messages);
	return (
		<span className={styles.weight}>
			{t("tenths", kg)}
			<small>{t("kgUnit")}</small>
		</span>
	);
}
