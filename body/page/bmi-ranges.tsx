// The four ranges of the BMI, each with what it weighs at someone's height. Their own is lit.
import { useMessages } from "@earendil-works/pi-roam/v1/web";
import { messages } from "../../messages.ts";
import { BMI_RANGES, bmiRangeOf } from "../bmi.ts";
import styles from "./bmi.module.css";
import { useKgRange } from "./use-kg-range.ts";

export function BmiRanges({ bmi, heightCm }: { readonly bmi: number; readonly heightCm: number }) {
	const { t } = useMessages(messages);
	const kgRange = useKgRange(heightCm);
	const own = bmiRangeOf(bmi);
	return (
		<table className={styles.ranges}>
			<tbody>
				{BMI_RANGES.map((range) => (
					<tr
						aria-current={range === own ? "true" : undefined}
						data-health-bmi-range={range.name}
						key={range.name}
					>
						<th scope="row">{t(range.name)}</th>
						<td>{t("bmiRange", range.from, range.to)}</td>
						<td>{kgRange(range)}</td>
					</tr>
				))}
			</tbody>
		</table>
	);
}
