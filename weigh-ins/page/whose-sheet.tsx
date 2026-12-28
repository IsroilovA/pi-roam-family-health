// Gives a weigh-in to someone else.
import {
	ActionRow,
	CheckIcon,
	ChoiceRow,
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
import { useFace } from "../../people/page/face.tsx";
import type { Correct, Family } from "../../people/page/family.ts";
import { NewPersonSheet } from "../../people/page/person-sheet.tsx";
import type { Person, PersonId } from "../../people/person.ts";
import type { WeighIn } from "../weigh-in.ts";
import { useNearest } from "./use-weights.ts";

type Props = {
	readonly correct: Correct;
	readonly family: Family;
	readonly weighIn: WeighIn;
	readonly was: PersonId;
	readonly onClose: () => void;
};

export function WhoseSheet({ correct, family, weighIn, was, onClose }: Props) {
	const { t } = useMessages(messages);
	const action = useAction(correct);
	const nearest = useNearest(family, weighIn.weight);
	const [adding, setAdding] = useState(false);
	const give = (person: PersonId) => ({ weighIn: weighIn.weighIn, was, person });
	return (
		<>
			<RowSheet
				data={{ "data-miscale-whose": "" }}
				Icon={MonitoringIcon}
				line={t("dayAndTime", weighIn.at)}
				onClose={onClose}
				title={t("whoseIs", t("kg", weighIn.weight / 10))}
			>
				{({ close }) => (
					<>
						<RowList>
							{nearest.map(({ person, last }) => (
								<PersonChoice
									isTheirs={person.person === was}
									key={person.person}
									last={last === undefined ? undefined : t("kg", last / 10)}
									onChoose={() =>
										void action.run(async (ctx) => {
											await correct.giveWeighIn(give(person.person), ctx);
											close();
										})
									}
									person={person}
								/>
							))}
							<ActionRow
								data={{ "data-miscale-someone-new": "" }}
								Icon={PersonAddIcon}
								label={t("someoneNew")}
								onChoose={() => setAdding(true)}
							/>
						</RowList>
						<ErrorLine text={action.error} />
					</>
				)}
			</RowSheet>
			{adding ? (
				<NewPersonSheet
					correct={correct}
					onAdded={(person, ctx) => correct.giveWeighIn(give(person), ctx)}
					onClose={onClose}
				/>
			) : null}
		</>
	);
}

type ChoiceProps = {
	readonly person: Person;
	readonly last: string | undefined;
	readonly isTheirs: boolean;
	readonly onChoose: () => void;
};

const PersonChoice = ({ person, last, isTheirs, onChoose }: ChoiceProps) => (
	<ChoiceRow
		current={isTheirs}
		data={{ "data-miscale-choice": person.name }}
		end={isTheirs ? <CheckIcon /> : last}
		Icon={useFace(person)}
		name={person.name}
		onChoose={onChoose}
	/>
);
