// The family: who has just stepped on, then everyone, always in the same order.
import { Button, EmptyState } from "@earendil-works/elanor-react";
import { type EpochMs, epochOf, epochPlus } from "@earendil-works/pi-roam/v1";
import { useMessages } from "@earendil-works/pi-roam/v1/web";
import { useState } from "react";
import { messages } from "../../messages.ts";
import type { KeyProblem } from "../../packets/packet.ts";
import { KeyProblemNotice } from "../../packets/page/key-problem-notice.tsx";
import type { Family } from "../../people/page/family.ts";
import peopleStyles from "../../people/page/people.module.css";
import { PersonRow } from "../../people/page/person-row.tsx";
import { NewPersonSheet } from "../../people/page/person-sheet.tsx";
import type { PersonId } from "../../people/person.ts";
import { useHasPassed } from "../../trend/page/use-now.ts";
import { AskedCard } from "../../weigh-ins/page/asked-card.tsx";
import { LiveCard } from "../../weigh-ins/page/live-card.tsx";
import type { OwnedWeighIn, WeighIn } from "../../weigh-ins/weigh-in.ts";
import styles from "./scale.module.css";

/** How long who has stepped on stands at the top. */
const LIVE_MS = 10 * 60_000;

type Props = {
	readonly family: Family;
	readonly latest: OwnedWeighIn | null;
	readonly asked: { readonly weighIn: WeighIn | null; readonly more: number };
	readonly isSetUp: boolean;
	readonly keyProblem: KeyProblem | null;
	readonly now: EpochMs;
	readonly onPerson: (person: PersonId) => void;
	readonly onSettings: () => void;
};

export function FamilyScreen(props: Props) {
	const { family, latest, asked, isSetUp, keyProblem, now, onPerson, onSettings } = props;
	const { t } = useMessages(messages);
	const [adding, setAdding] = useState(false);
	const live = useLive(family, latest);
	const add = family.correct === undefined ? undefined : () => setAdding(true);
	return (
		<>
			{keyProblem === null ? null : <KeyProblemNotice onSettings={onSettings} problem={keyProblem} />}
			{/* There before anyone steps on, so a screen reader says who does. */}
			<div aria-live="polite">
				{asked.weighIn === null ? null : (
					<AskedCard
						family={family}
						key={asked.weighIn.weighIn}
						more={asked.more}
						now={now}
						weighIn={asked.weighIn}
					/>
				)}
				{live === undefined ? null : (
					<LiveCard
						family={family}
						key={live.weighIn.weighIn}
						now={now}
						onOpen={() => onPerson(live.person.person)}
						person={live.person}
						weighIn={live.weighIn}
					/>
				)}
			</div>
			{family.people.length === 0 && asked.weighIn === null ? (
				<FirstUse isSetUp={isSetUp} onAdd={add} onSettings={onSettings} />
			) : (
				<>
					<ul className={peopleStyles.people}>
						{family.people
							.filter((person) => person !== live?.person)
							.map((person) => (
								<PersonRow
									family={family}
									key={person.person}
									now={now}
									onOpen={() => onPerson(person.person)}
									person={person}
								/>
							))}
					</ul>
					<div className={styles.foot}>
						{add === undefined ? null : (
							<Button data-miscale-add-person="" hierarchy="tertiary" onClick={add}>
								{t("addPerson")}
							</Button>
						)}
						<Button data-miscale-settings-link="" hierarchy="tertiary" onClick={onSettings}>
							{t("settings")}
						</Button>
					</div>
				</>
			)}
			{adding && family.correct !== undefined ? (
				<NewPersonSheet correct={family.correct} onClose={() => setAdding(false)} />
			) : null}
		</>
	);
}

/** Who has stepped on last, while that is fresh; `undefined` too where it is still asked whose it is. */
function useLive(family: Family, latest: OwnedWeighIn | null) {
	const isOver = useHasPassed(epochPlus(latest?.weighIn.at ?? epochOf(0), LIVE_MS));
	const person = family.people.find((one) => one.person === latest?.person);
	return latest === null || person === undefined || isOver ? undefined : { weighIn: latest.weighIn, person };
}

type FirstUseProps = {
	readonly isSetUp: boolean;
	readonly onAdd: (() => void) | undefined;
	readonly onSettings: () => void;
};

/** Nobody is there yet: first the scale is set up, then everyone is added. */
function FirstUse({ isSetUp, onAdd, onSettings }: FirstUseProps) {
	const { t } = useMessages(messages);
	const settings = (
		<Button
			data-miscale-settings-link=""
			hierarchy={isSetUp ? "tertiary" : "primary"}
			key="settings"
			onClick={onSettings}
		>
			{t("settings")}
		</Button>
	);
	const add =
		onAdd === undefined ? null : (
			<Button data-miscale-add-person="" hierarchy={isSetUp ? "primary" : "tertiary"} key="add" onClick={onAdd}>
				{t("addPerson")}
			</Button>
		);
	return (
		<div className={styles.first}>
			<EmptyState.Root>
				<EmptyState.Body>
					<EmptyState.Copy>
						<EmptyState.Title level={2}>{t(isSetUp ? "whoIsIn" : "notSetUp")}</EmptyState.Title>
						<EmptyState.Description>{t(isSetUp ? "addEveryone" : "needsSetUp")}</EmptyState.Description>
					</EmptyState.Copy>
					<EmptyState.Actions>{isSetUp ? [add, settings] : [settings, add]}</EmptyState.Actions>
				</EmptyState.Body>
			</EmptyState.Root>
		</div>
	);
}
