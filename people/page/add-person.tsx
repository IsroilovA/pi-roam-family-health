// Adds someone: first who, of those who may open the family, then what the body formulas need of them.
import type { Context } from "@earendil-works/pi-roam/v1";
import { ErrorLine, PersonAddIcon, RowSheet, useAction, useMessages } from "@earendil-works/pi-roam/v1/web";
import { useState } from "react";
import { messages } from "../../messages.ts";
import { Pill } from "../../ui/pill.tsx";
import { type Account, type Details, freeColor, type NewPerson, type PersonId } from "../person.ts";
import { ColorChoice } from "./color-choice.tsx";
import { DetailsFields, type Draft, isWhole } from "./details-fields.tsx";
import { colorOf, colors, Face } from "./face.tsx";
import type { Correct, Family } from "./family.ts";
import styles from "./form.module.css";
import { useAccounts } from "./use-accounts.ts";
import { Who } from "./who.tsx";

type Props = {
	readonly correct: Correct;
	readonly family: Family;
	/** Who it is, where that is clear already. */
	readonly account?: Account;
	/** What is known of them already. */
	readonly details?: Details;
	readonly onAdd: (person: NewPerson, ctx: Context) => Promise<PersonId>;
	readonly onAdded?: (person: PersonId) => void;
	readonly onClose: () => void;
};

const NOBODY = "nobody";

export function AddPerson({ correct, family, account, details, onAdd, onAdded, onClose }: Props) {
	const { t } = useMessages(messages);
	const { accounts, error } = useAccounts(correct);
	const [chosen, setChosen] = useState<Account | typeof NOBODY | undefined>(account);
	const free = accounts?.filter(({ account }) => !family.people.some((person) => person.account === account));
	const who = chosen ?? (free?.length === 0 ? NOBODY : undefined);
	if (who === undefined && free === undefined && error === undefined) return null;
	return (
		<RowSheet
			data={{ "data-health-add": "" }}
			Icon={PersonAddIcon}
			line=""
			onClose={onClose}
			title={t(who === undefined ? "whoIsIt" : account === undefined ? "addSomeone" : "addMe")}
		>
			{({ close }) =>
				who === undefined ? (
					<>
						<Accounts accounts={free ?? []} color={nextColor(family)} onChoose={setChosen} />
						<ErrorLine text={error} />
					</>
				) : (
					<About
						account={who === NOBODY ? undefined : who}
						correct={correct}
						details={details ?? {}}
						family={family}
						onAdd={onAdd}
						onAdded={(person) => {
							onAdded?.(person);
							close();
						}}
					/>
				)
			}
		</RowSheet>
	);
}

const nextColor = ({ people }: Family) => freeColor(people.map(({ color }) => color));

type AccountsProps = {
	readonly accounts: readonly Account[];
	readonly color: number;
	readonly onChoose: (who: Account | typeof NOBODY) => void;
};

function Accounts({ accounts, color, onChoose }: AccountsProps) {
	const { t } = useMessages(messages);
	return (
		<div className={`${colors} ${styles.form}`}>
			<div className={styles.faces}>
				{accounts.map((one) => (
					<button data-health-account={one.name} key={one.account} onClick={() => onChoose(one)} type="button">
						<Face color={color} name={one.name} size="large" />
						{one.name}
					</button>
				))}
				<button data-health-account="" onClick={() => onChoose(NOBODY)} type="button">
					<span className={styles.noFace}>
						<PersonAddIcon />
					</span>
					{t("withoutAccount")}
				</button>
			</div>
		</div>
	);
}

type AboutProps = Pick<Props, "correct" | "family" | "onAdd"> & {
	readonly account: Account | undefined;
	readonly details: Draft;
	readonly onAdded: (person: PersonId) => void;
};

function About({ correct, family, account, details, onAdd, onAdded }: AboutProps) {
	const { t } = useMessages(messages);
	const action = useAction(correct);
	const [name, setName] = useState("");
	const [draft, setDraft] = useState(details);
	const [chosen, setChosen] = useState<number>();
	const color = chosen ?? nextColor(family);
	const person = newPersonOf(account, name.trim(), draft, chosen);
	return (
		<div className={`${colors} ${styles.form}`} style={colorOf(color)}>
			<Who accountName={account?.name} color={color} name={name} onName={setName} />
			<ColorChoice name={account?.name ?? name.trim()} onChange={setChosen} others={family.people} value={color} />
			<DetailsFields draft={draft} onChange={(change) => setDraft((before) => ({ ...before, ...change }))} />
			<ErrorLine text={action.error} />
			<div className={styles.buttons}>
				<span />
				<Pill
					name="add-person"
					disabled={person === undefined}
					onPress={() => person === undefined || void action.run(async (ctx) => onAdded(await onAdd(person, ctx)))}
					pending={action.pending}
					tone="color"
				>
					{t("add")}
				</Pill>
			</div>
		</div>
	);
}

/** `undefined` until all of it is there. */
function newPersonOf(account: Account | undefined, name: string, draft: Draft, color?: number): NewPerson | undefined {
	if (!isWhole(draft) || (account === undefined && name === "")) return undefined;
	const { sex, bornOn, heightCm } = draft;
	const who =
		account === undefined
			? ({ kind: "name", name } as const)
			: ({ kind: "account", account: account.account } as const);
	return { who, sex, bornOn, heightCm, ...(color === undefined ? {} : { color }) };
}
