// The body values of a weigh-in, worked out here in the page for whoever is entered.
import { Stack } from "@earendil-works/elanor-react";
import { RowHeading, RowList, RowNote, useMessages, usePageSlot, ValueRow } from "@earendil-works/pi-roam/v1/web";
import { type BodyValues, xiaomiBody } from "../../body/xiaomi.ts";
import { messages } from "../../messages.ts";
import type { ScaleId, WeighIn } from "../scale.ts";
import { PersonEntered, personOf } from "./person.ts";

/** Every value with its unit, in the order shown. */
const UNITS = {
	fatPercent: "percent",
	fatMassKg: "kg",
	fatFreeMassKg: "kg",
	muscleKg: "kg",
	skeletalMuscleKg: "kg",
	waterPercent: "percent",
	waterMassKg: "kg",
	proteinPercent: "percent",
	proteinMassKg: "kg",
	boneKg: "kg",
	visceralFat: "plain",
	bmi: "plain",
	bmrKcal: "kcal",
	idealWeightKg: "kg",
} as const satisfies Record<keyof BodyValues, string>;

type Props = { readonly scale: ScaleId; readonly weighIn: WeighIn | null };

export function BodyValueRows({ scale, weighIn }: Props) {
	const { t } = useMessages(messages);
	const body = useBody(scale, weighIn);
	return (
		<Stack align="stretch" gap="xxSmall">
			<RowHeading>{t("body")}</RowHeading>
			{typeof body === "string" ? (
				<RowNote>{t(body)}</RowNote>
			) : (
				<>
					<RowList>
						{/* Cast: `UNITS` has the values' names and no others. */}
						{(Object.keys(UNITS) as (keyof BodyValues)[]).map((name) => (
							<ValueRow
								data={{ "data-miscale-body": name }}
								key={name}
								label={t(name)}
								value={t(UNITS[name], body[name])}
							/>
						))}
					</RowList>
					<RowNote>{t("estimates")}</RowNote>
				</>
			)}
		</Stack>
	);
}

/** The values, or what is still missing for them. */
function useBody(scale: ScaleId, weighIn: WeighIn | null) {
	const [entered] = usePageSlot(PersonEntered, scale);
	const person = personOf(entered);
	if (weighIn === null || weighIn.z50 === null) return "needsBarefoot";
	const { weightKg, z50, z250 } = weighIn;
	if (z250 === null) return "needsSecond";
	if (person === undefined) return "needsYou";
	return xiaomiBody({ ...person, weightKg, z50, z250 });
}
