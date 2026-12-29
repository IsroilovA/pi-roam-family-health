// Everyone of the family, the reader first.
import type { EpochMs } from "@earendil-works/pi-roam/v1";
import { useState } from "react";
import { AddPerson } from "../../people/page/add-person.tsx";
import { colors } from "../../people/page/face.tsx";
import type { Family } from "../../people/page/family.ts";
import type { PersonId } from "../../people/person.ts";
import styles from "./family.module.css";
import { AddCard, PersonCard } from "./person-card.tsx";

type Props = {
	readonly family: Family;
	readonly now: EpochMs;
	readonly onPerson: (person: PersonId) => void;
};

export function FamilyTab({ family, now, onPerson }: Props) {
	const [adding, setAdding] = useState(false);
	const { me, correct } = family;
	const meFirst = me === undefined ? family.people : [me, ...family.people.filter((person) => person !== me)];
	return (
		<div className={`${colors} ${styles.cards}`} data-health-family="">
			{meFirst.map((person) => (
				<PersonCard
					family={family}
					key={person.person}
					now={now}
					onOpen={() => onPerson(person.person)}
					person={person}
				/>
			))}
			{correct === undefined ? null : <AddCard onAdd={() => setAdding(true)} />}
			{adding && correct !== undefined ? (
				<AddPerson
					correct={correct}
					family={family}
					onAdd={correct.addPerson}
					onAdded={onPerson}
					onClose={() => setAdding(false)}
				/>
			) : null}
		</div>
	);
}
