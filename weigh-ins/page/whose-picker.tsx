// Everyone a weigh-in could be given to, nearest weight first, someone new, and its end.
import {
	ActionRow,
	CheckIcon,
	ChoiceRow,
	ConfirmSheet,
	DeleteIcon,
	ErrorLine,
	MonitoringIcon,
	PersonAddIcon,
	RowList,
	RowSheet,
	useAction,
	useMessages,
} from "@earendil-works/pi-roam/v1/web";
import { useState } from "react";
import { messages } from "../../messages.ts";
import { AddPerson } from "../../people/page/add-person.tsx";
import { useFace } from "../../people/page/face.tsx";
import type { Correct, Family } from "../../people/page/family.ts";
import type { Person, PersonId } from "../../people/person.ts";
import { nearestFirst } from "../matching.ts";
import type { WeighIn } from "../weigh-in.ts";
import { type KnownPerson, useKnown } from "./use-weights.ts";

type Props = {
	readonly correct: Correct;
	readonly family: Family;
	readonly weighIn: WeighIn;
	/** Whose it is now. */
	readonly owner: Person | undefined;
	readonly onClose: () => void;
};

export function WhosePicker({ correct, family, weighIn, owner, onClose }: Props) {
	const { t } = useMessages(messages);
	const action = useAction(correct);
	const known = useKnown(family) ?? [];
	const [open, setOpen] = useState<"new" | "delete">();
	const was = owner?.person ?? null;
	const { weighIn: id } = weighIn;
	const kg = weighIn.weight / 10;
	return (
		<>
			<RowSheet
				data={{ "data-health-whose": "" }}
				Icon={MonitoringIcon}
				line={t("dayAndTime", weighIn.at)}
				onClose={onClose}
				title={t("whoseIs", kg)}
			>
				{({ close }) => (
					<>
						<RowList>
							{nearestFirst(known, weighIn.weight).map((one) => (
								<Choice
									isTheirs={one.person === was}
									key={one.person}
									onChoose={() =>
										void action.run(async (ctx) => {
											await correct.giveWeighIn({ weighIn: id, was, person: one.person }, ctx);
											close();
										})
									}
									person={one}
								/>
							))}
							<ActionRow
								data={{ "data-health-someone-new": "" }}
								Icon={PersonAddIcon}
								label={t("someoneNew")}
								onChoose={() => setOpen("new")}
							/>
							<ActionRow
								data={{ "data-health-delete": "" }}
								Icon={DeleteIcon}
								label={t("delete")}
								onChoose={() => setOpen("delete")}
								plain
							/>
						</RowList>
						<ErrorLine text={action.error} />
					</>
				)}
			</RowSheet>
			{open === "new" ? (
				<AddPerson
					correct={correct}
					family={family}
					onAdded={(person: PersonId, ctx) => correct.giveWeighIn({ weighIn: id, was, person }, ctx)}
					onClose={onClose}
				/>
			) : null}
			{open === "delete" ? (
				<DeleteWeighIn correct={correct} onClose={() => setOpen(undefined)} owner={owner} weighIn={weighIn} />
			) : null}
		</>
	);
}

const Choice = ({ person, isTheirs, onChoose }: { person: KnownPerson; isTheirs: boolean; onChoose: () => void }) => {
	const { t } = useMessages(messages);
	return (
		<ChoiceRow
			current={isTheirs}
			data={{ "data-health-choice": person.name }}
			end={isTheirs ? <CheckIcon /> : person.last === undefined ? t("notWeighed") : t("last", person.last / 10)}
			Icon={useFace(person)}
			name={person.name}
			onChoose={onChoose}
		/>
	);
};

/** Asks once, and deletes. */
export function DeleteWeighIn({ correct, weighIn, owner, onClose }: Omit<Props, "family">) {
	const { t } = useMessages(messages);
	return (
		<ConfirmSheet
			act={t("delete")}
			onClose={onClose}
			onConfirm={(ctx) => correct.deleteWeighIn({ weighIn: weighIn.weighIn, was: owner?.person ?? null }, ctx)}
			text={owner === undefined ? t("deleteText") : `${owner.name}, ${t("dayAndTime", weighIn.at)}`}
			title={t("deleteWeighIn", weighIn.weight / 10)}
		/>
	);
}
