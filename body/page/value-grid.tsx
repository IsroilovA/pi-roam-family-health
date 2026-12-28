// A weigh-in's body values, all of them, in two columns.
import { useMessages } from "@earendil-works/pi-roam/v1/web";
import { messages } from "../../messages.ts";
import { type Body, VALUES } from "../values.ts";
import styles from "./body.module.css";
import { useValueText } from "./use-value-text.ts";

export function ValueGrid({ body }: { readonly body: Body }) {
	const { t } = useMessages(messages);
	const text = useValueText();
	return (
		<dl className={styles.grid} data-health-values="">
			{VALUES.filter((value) => value.of(body) !== null).map((value) => (
				<div key={value.name}>
					<dt>{t(value.name)}</dt>
					<dd>{text.whole(value, body)}</dd>
				</div>
			))}
		</dl>
	);
}
