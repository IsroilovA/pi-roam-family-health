// Asks the reader once which of the people here they are.
import { ErrorLine, useAction, useMessages } from "@earendil-works/pi-roam/v1/web";
import { useState } from "react";
import { messages } from "../../messages.ts";
import { Pill } from "../../ui/pill.tsx";
import type { PersonId } from "../person.ts";
import { AddPerson } from "./add-person.tsx";
import { colorOf, colors, Face } from "./face.tsx";
import type { Correct, Family } from "./family.ts";
import styles from "./people.module.css";

type Props = {
	readonly correct: Correct;
	readonly family: Family;
	/** They aren't one of them. */
	readonly onNotHere: () => void;
};

export function WhichIsYou({ correct, family, onNotHere }: Props) {
	const { t } = useMessages(messages);
	const action = useAction(correct);
	const [adding, setAdding] = useState(false);
	const free = family.people.filter(({ account }) => account === null);
	const isMe = (person: PersonId) =>
		void action.run((ctx) =>
			correct.connectPerson({ person, was: null, account: family.account.account, from: null }, ctx),
		);
	return (
		<div className={`${colors} ${styles.which}`} data-health-which="">
			<h1>{t(free.length === 0 ? "startWithYou" : "whichIsYou")}</h1>
			<p>{t(free.length === 0 ? "startWithYouText" : "whichIsYouText")}</p>
			{free.length === 0 ? null : (
				<div className={styles.choices}>
					{free.map(({ person, name, color }) => (
						<button
							data-health-i-am={name}
							disabled={action.pending}
							key={person}
							onClick={() => isMe(person)}
							style={colorOf(color)}
							type="button"
						>
							<Face color={color} name={name} size="large" />
							{name}
						</button>
					))}
				</div>
			)}
			<ErrorLine text={action.error} />
			<div className={styles.ways}>
				<Pill name="new-here" onPress={() => setAdding(true)} tone={free.length === 0 ? "color" : "soft"}>
					{t(free.length === 0 ? "addMe" : "newHere")}
				</Pill>
				<Pill name="not-here" onPress={onNotHere} tone="quiet">
					{t("notHere")}
				</Pill>
			</div>
			{adding ? (
				<AddPerson
					account={family.account}
					correct={correct}
					family={family}
					onAdded={() => undefined}
					onClose={() => setAdding(false)}
				/>
			) : null}
		</div>
	);
}
