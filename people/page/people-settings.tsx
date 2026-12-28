// Everyone in the family as rows of the settings: who they are, and the way to change them.
import type { EpochMs } from "@earendil-works/pi-roam/v1";
import {
	ActionRow,
	ChevronRightIcon,
	ChoiceRow,
	PersonAddIcon,
	RowHeading,
	RowList,
	useMessages,
	ValueRow,
} from "@earendil-works/pi-roam/v1/web";
import { useState } from "react";
import { messages } from "../../messages.ts";
import { ageAt, type Person, type PersonId } from "../person.ts";
import { useFace } from "./face.tsx";
import type { Correct } from "./family.ts";
import { NewPersonSheet, PersonSheet } from "./person-sheet.tsx";

type Props = {
	readonly people: readonly Person[];
	/** `undefined` for who may only look. */
	readonly correct: Correct | undefined;
	readonly now: EpochMs;
};

export function PeopleSettings({ people, correct, now }: Props) {
	const { t } = useMessages(messages);
	const [open, setOpen] = useState<PersonId | "new">();
	const opened = people.find(({ person }) => person === open);
	const close = () => setOpen(undefined);
	if (people.length === 0 && correct === undefined) return null;
	return (
		<>
			<RowHeading>{t("people")}</RowHeading>
			<RowList>
				{people.map((person) => (
					<PersonLine
						key={person.person}
						now={now}
						onChoose={correct === undefined ? undefined : () => setOpen(person.person)}
						person={person}
					/>
				))}
				{correct === undefined ? null : (
					<ActionRow
						data={{ "data-miscale-add-person": "" }}
						Icon={PersonAddIcon}
						label={t("addPerson")}
						onChoose={() => setOpen("new")}
					/>
				)}
			</RowList>
			{correct === undefined ? null : open === "new" ? (
				<NewPersonSheet correct={correct} onClose={close} />
			) : opened === undefined ? null : (
				<PersonSheet correct={correct} key={opened.person} onClose={close} person={opened} />
			)}
		</>
	);
}

type LineProps = {
	readonly person: Person;
	readonly now: EpochMs;
	readonly onChoose: (() => void) | undefined;
};

function PersonLine({ person, now, onChoose }: LineProps) {
	const { t } = useMessages(messages);
	const face = useFace(person);
	const who = t("whoTheyAre", t(person.sex), ageAt(person.bornOn, now), person.heightCm);
	if (onChoose === undefined) return <ValueRow Icon={face} label={person.name} value={who} />;
	return (
		<ChoiceRow
			data={{ "data-miscale-person": person.name }}
			end={
				<>
					{who}
					<ChevronRightIcon />
				</>
			}
			Icon={face}
			name={person.name}
			onChoose={onChoose}
		/>
	);
}
