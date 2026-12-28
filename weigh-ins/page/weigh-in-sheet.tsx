// One weigh-in: whose it is, what it says of the body, and its end. Its weight can't be changed: a wrong one is deleted.
import {
	ActionRow,
	ConfirmSheet,
	DeleteIcon,
	MonitoringIcon,
	RowHeading,
	RowList,
	RowNote,
	RowSheet,
	useMessages,
	ValueRow,
} from "@earendil-works/pi-roam/v1/web";
import { useState } from "react";
import { useValueText } from "../../body/page/use-value-text.ts";
import { bodyOf, VALUES } from "../../body/values.ts";
import { messages } from "../../messages.ts";
import type { Family } from "../../people/page/family.ts";
import { ageAt, type Person } from "../../people/person.ts";
import type { WeighIn } from "../weigh-in.ts";
import { WhoseSheet } from "./whose-sheet.tsx";

type Props = {
	readonly family: Family;
	readonly person: Person;
	readonly weighIn: WeighIn;
	readonly onClose: () => void;
};

export function WeighInSheet({ family, person, weighIn, onClose }: Props) {
	const { t } = useMessages(messages);
	const [open, setOpen] = useState<"whose" | "delete">();
	const { correct } = family;
	const weight = t("kg", weighIn.weight / 10);
	const time = t("dayAndTime", weighIn.at);
	const close = () => setOpen(undefined);
	return (
		<>
			<RowSheet
				data={{ "data-miscale-weigh-in": "" }}
				Icon={MonitoringIcon}
				line={time}
				onClose={onClose}
				title={weight}
			>
				{() => (
					<>
						<RowList>
							{correct === undefined ? (
								<ValueRow label={t("whoseRow")} value={person.name} />
							) : (
								<>
									<ValueRow
										data={{ "data-miscale-change-whose": "" }}
										label={t("whoseRow")}
										onChoose={() => setOpen("whose")}
										value={person.name}
									/>
									<ActionRow
										danger
										data={{ "data-miscale-delete": "" }}
										Icon={DeleteIcon}
										label={t("delete")}
										onChoose={() => setOpen("delete")}
									/>
								</>
							)}
						</RowList>
						<Values person={person} weighIn={weighIn} />
					</>
				)}
			</RowSheet>
			{open === "whose" && correct !== undefined ? (
				<WhoseSheet correct={correct} family={family} onClose={close} was={person.person} weighIn={weighIn} />
			) : null}
			{open === "delete" && correct !== undefined ? (
				<ConfirmSheet
					act={t("delete")}
					onClose={close}
					onConfirm={(ctx) => correct.deleteWeighIn({ weighIn: weighIn.weighIn, was: person.person }, ctx)}
					text={time}
					title={t("deleteWeighIn", weight)}
				/>
			) : null}
		</>
	);
}

function Values({ person, weighIn }: Pick<Props, "person" | "weighIn">) {
	const { t } = useMessages(messages);
	const text = useValueText();
	const body = bodyOf(person, weighIn);
	if (body === undefined) return <RowNote>{t("onlyWeight")}</RowNote>;
	return (
		<>
			<RowHeading>{t("bodyValuesAt", ageAt(person.bornOn, weighIn.at))}</RowHeading>
			<RowList>
				{VALUES.map((value) =>
					value.of(body) === null ? null : (
						<ValueRow key={value.name} label={t(value.name)} value={text.whole(value, body)} />
					),
				)}
			</RowList>
		</>
	);
}
