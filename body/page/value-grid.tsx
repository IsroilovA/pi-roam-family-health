// A weigh-in's body values in two columns, beside its bar, which has muscle and bone.
import { useMessages } from "@earendil-works/pi-roam/v1/web";
import { messages } from "../../messages.ts";
import { type Body, VALUES, type Value } from "../values.ts";
import styles from "./body.module.css";
import { useValueText } from "./use-value-text.ts";

const IN_BAR: ReadonlySet<Value["name"]> = new Set(["muscle", "bone"]);

/** What is there without bare feet. */
export function BmiGrid({ bmi }: { readonly bmi: number }) {
	const { t } = useMessages(messages);
	return (
		<dl className={styles.grid} data-health-values="">
			<div>
				<dt>{t("bmi")}</dt>
				<dd>{t("index", bmi)}</dd>
			</div>
		</dl>
	);
}

export function ValueGrid({ body }: { readonly body: Body }) {
	const { t } = useMessages(messages);
	const text = useValueText();
	return (
		<dl className={styles.grid} data-health-values="">
			{VALUES.filter((value) => !IN_BAR.has(value.name) && value.of(body) !== null).map((value) => (
				<div key={value.name}>
					<dt>{t(value.name)}</dt>
					<dd>{text.whole(value, body)}</dd>
				</div>
			))}
		</dl>
	);
}
