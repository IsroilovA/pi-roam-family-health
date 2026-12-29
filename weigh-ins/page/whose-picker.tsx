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
import type { Person } from "../../people/person.ts";
import { nearestFirst } from "../matching.ts";
import type { WeighIn } from "../weigh-in.ts";
import { type KnownPerson, useKnown } from "./use-weights.ts";

type Props = {
	readonly correct: Correct;
	readonly family: Family;
	readonly weighIn: WeighIn;
	readonly onClose: () => void;
	/** It is given, or deleted. */
	readonly onDone: () => void;
};

export function WhosePicker({ correct, family, weighIn, onClose, onDone }: Props) {
	const { t } = useMessages(messages);
	const action = useAction(correct);
	const known = useKnown(family);
	const [open, setOpen] = useState<"new" | "delete">();
	const close = () => setOpen(undefined);
	const { person: was } = weighIn;
	const seen = { weighIn: weighIn.weighIn, was };
	// No row may move under a finger.
	if (known === undefined) return null;
	return (
		<>
			<RowSheet
				data={{ "data-health-whose": "" }}
				Icon={MonitoringIcon}
				line={t("dayAndTime", weighIn.at)}
				onClose={onClose}
				title={t("whoseIs", weighIn.weight / 10)}
			>
				{() => (
					<>
						<RowList>
							{nearestFirst(known, weighIn.weight).map((one) => (
								<Choice
									isTheirs={one.person === was}
									key={one.person}
									onChoose={() =>
										void action.run(async (ctx) => {
											await correct.giveWeighIn({ ...seen, person: one.person }, ctx);
											onDone();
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
								danger
								data={{ "data-health-delete": "" }}
								Icon={DeleteIcon}
								label={t("delete")}
								onChoose={() => setOpen("delete")}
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
					onAdd={(person, ctx) => correct.addPerson({ ...person, gets: seen }, ctx)}
					onAdded={onDone}
					onClose={close}
				/>
			) : null}
			{open === "delete" ? (
				<DeleteWeighIn
					correct={correct}
					onClose={close}
					onDone={onDone}
					owner={family.people.find(({ person }) => person === was)}
					weighIn={weighIn}
				/>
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
			end={isTheirs ? <CheckIcon /> : person.last === undefined ? t("notWeighed") : t("kg", person.last / 10)}
			Icon={useFace(person)}
			name={person.name}
			onChoose={onChoose}
		/>
	);
};

type DeleteProps = Omit<Props, "family"> & { readonly owner: Person | undefined };

/** Asks once, and deletes. */
export function DeleteWeighIn({ correct, weighIn, owner, onClose, onDone }: DeleteProps) {
	const { t } = useMessages(messages);
	const at = t("dayAndTime", weighIn.at);
	return (
		<ConfirmSheet
			act={t("delete")}
			onClose={onClose}
			onConfirm={async (ctx) => {
				await correct.deleteWeighIn({ weighIn: weighIn.weighIn, was: weighIn.person }, ctx);
				onDone();
			}}
			text={owner === undefined ? at : `${owner.name}, ${at}`}
			title={t("deleteWeighIn", weighIn.weight / 10)}
		/>
	);
}
