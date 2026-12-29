// Whose details they are: the face, and the name, which is typed where no account has it.
import { useMessages } from "@earendil-works/pi-roam/v1/web";
import { messages } from "../../messages.ts";
import { Face } from "./face.tsx";
import styles from "./form.module.css";

type Props = {
	readonly color: number;
	/** Their account's name; `undefined`: they have none. */
	readonly accountName: string | undefined;
	readonly name: string;
	readonly onName: (name: string) => void;
};

export function Who({ color, accountName, name, onName }: Props) {
	const { t } = useMessages(messages);
	return (
		<div className={styles.who}>
			<Face color={color} name={accountName ?? (name.trim() || "?")} size="large" />
			{accountName === undefined ? (
				<input
					aria-label={t("name")}
					autoComplete="off"
					className={styles.name}
					data-health-name=""
					maxLength={100}
					onChange={(event) => onName(event.currentTarget.value)}
					placeholder={t("name")}
					value={name}
				/>
			) : (
				<b>{accountName}</b>
			)}
		</div>
	);
}
