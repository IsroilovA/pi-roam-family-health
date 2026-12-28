// Everyone of the family, the reader first, and what still has to be answered.
import type { EpochMs } from "@earendil-works/pi-roam/v1";
import { useState } from "react";
import { AddPerson } from "../../people/page/add-person.tsx";
import { colors } from "../../people/page/face.tsx";
import type { Family } from "../../people/page/family.ts";
import { AddCard, PersonCard } from "../../people/page/person-card.tsx";
import type { PersonId } from "../../people/person.ts";
import { AskedCard } from "../../weigh-ins/page/asked-card.tsx";
import { useKnown } from "../../weigh-ins/page/use-weights.ts";
import type { WeighIn } from "../../weigh-ins/weigh-in.ts";
import styles from "./family.module.css";

type Props = {
	readonly family: Family;
	/** The latest first. */
	readonly asked: readonly WeighIn[];
	readonly now: EpochMs;
	readonly onPerson: (person: PersonId) => void;
};

export function FamilyTab({ family, asked, now, onPerson }: Props) {
	const [adding, setAdding] = useState(false);
	const known = useKnown(family);
	const [first, ...others] = asked;
	const { me, correct } = family;
	const meFirst = me === undefined ? family.people : [me, ...family.people.filter((person) => person !== me)];
	return (
		<div className={`${colors} ${styles.family}`} data-health-family="">
			<div aria-live="polite">
				{first === undefined || known === undefined ? null : (
					<AskedCard
						family={family}
						key={first.weighIn}
						known={known}
						more={others.length}
						now={now}
						weighIn={first}
					/>
				)}
			</div>
			<div className={styles.cards}>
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
			</div>
			{adding && correct !== undefined ? (
				<AddPerson
					correct={correct}
					family={family}
					onAdded={(person) => {
						onPerson(person);
						return undefined;
					}}
					onClose={() => setAdding(false)}
				/>
			) : null}
		</div>
	);
}
