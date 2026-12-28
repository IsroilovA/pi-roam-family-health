// What a body is made of, as one bar: muscle, fat and bone add up to the weight.
import { RowHeading, useMessages } from "@earendil-works/pi-roam/v1/web";
import { messages } from "../../messages.ts";
import type { Body } from "../values.ts";
import styles from "./body.module.css";

/** `isLatest`: it is of the last weigh-in, not of one before it that measured more. */
export function MadeOf({ body, isLatest }: { readonly body: Body; readonly isLatest: boolean }) {
	const { t } = useMessages(messages);
	const { muscleKg, fatMassKg, boneKg } = body.values;
	const parts = [
		{ name: "muscle", kg: muscleKg },
		{ name: "fat", kg: fatMassKg },
		{ name: "bone", kg: boneKg },
	] as const;
	const total = muscleKg + fatMassKg + boneKg;
	return (
		<>
			<RowHeading>{isLatest ? t("madeOf") : t("madeOfThen", body.at)}</RowHeading>
			<div className={styles.madeOf} data-miscale-made-of="">
				<div aria-hidden className={styles.bar}>
					{parts.map(({ name, kg }) => (
						<i data-part={name} key={name} style={{ flexGrow: kg }} />
					))}
				</div>
				<dl>
					{parts.map(({ name, kg }) => (
						<div data-part={name} key={name}>
							<dt>{t(name)}</dt>
							<dd>{t("kg", kg)}</dd>
							<dd className={styles.quiet}>{t("wholePercent", (kg / total) * 100)}</dd>
						</div>
					))}
				</dl>
			</div>
		</>
	);
}
