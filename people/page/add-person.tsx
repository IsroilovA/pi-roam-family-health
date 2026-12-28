// Adds someone: first who, of those who may open the family, then what the body formulas need of them.
import type { Context } from "@earendil-works/pi-roam/v1";
import { ErrorLine, PersonAddIcon, RowSheet, useAction, useHeld, useMessages } from "@earendil-works/pi-roam/v1/web";
import { useState } from "react";
import { messages } from "../../messages.ts";
import { Pill } from "../../ui/pill.tsx";
import { Accounts } from "../accounts.ts";
import { type Account, type Details, freeColor, type NewPerson, type PersonId } from "../person.ts";
import { DetailsFields, type Draft, isWhole } from "./details-fields.tsx";
import { colorOf, colors, Face } from "./face.tsx";
import type { Correct, Family } from "./family.ts";
import styles from "./form.module.css";

type Props = {
	readonly correct: Correct;
	readonly family: Family;
	/** Who it is, where that is clear already. */
	readonly account?: Account;
	/** What is known of them already. */
	readonly details?: Details;
	/** What else is done with them, before the sheet closes. */
	readonly onAdded: (person: PersonId, ctx: Context) => Promise<unknown> | undefined;
	readonly onClose: () => void;
};

const NOBODY = "nobody";

export function AddPerson({ correct, family, account, details, onAdded, onClose }: Props) {
	const { t } = useMessages(messages);
	const [who, setWho] = useState<Account | typeof NOBODY | undefined>(account);
	return (
		<RowSheet
			data={{ "data-health-add": "" }}
			Icon={PersonAddIcon}
			line={who === undefined ? t("whoIsItText") : t("details")}
			onClose={onClose}
			title={who === undefined ? t("whoIsIt") : t("addSomeone")}
		>
			{({ close }) =>
				who === undefined ? (
					<Who family={family} onChoose={setWho} />
				) : (
					<About
						account={who === NOBODY ? undefined : who}
						correct={correct}
						details={details ?? {}}
						family={family}
						onSaved={async (person, ctx) => {
							await onAdded(person, ctx);
							close();
						}}
					/>
				)
			}
		</RowSheet>
	);
}

type WhoProps = { readonly family: Family; readonly onChoose: (who: Account | typeof NOBODY) => void };

function Who({ family, onChoose }: WhoProps) {
	const { t } = useMessages(messages);
	const hold = useHeld(Accounts, { workspace: family.workspace, family: family.id }, ["accounts"]);
	if (hold.kind === "failed") return <ErrorLine text={hold.error} />;
	const accounts = hold.kind === "ready" ? hold.held.data.accounts : null;
	if (accounts === null) return null;
	const color = freeColor(family.people.map((person) => person.color));
	return (
		<div className={`${colors} ${styles.form}`}>
			<div className={styles.faces}>
				{accounts
					.filter(({ account }) => !family.people.some((person) => person.account === account))
					.map((one) => (
						<button data-health-account={one.name} key={one.account} onClick={() => onChoose(one)} type="button">
							<Face color={color} name={one.name} size="large" />
							{one.name}
						</button>
					))}
				<button data-health-account="" onClick={() => onChoose(NOBODY)} type="button">
					<span className={styles.noFace}>
						<PersonAddIcon />
					</span>
					<span>
						{t("withoutAccount")}
						<small>{t("withoutAccountText")}</small>
					</span>
				</button>
			</div>
		</div>
	);
}

type AboutProps = {
	readonly correct: Correct;
	readonly family: Family;
	readonly account: Account | undefined;
	readonly details: Draft;
	readonly onSaved: (person: PersonId, ctx: Context) => Promise<void>;
};

function About({ correct, family, account, details, onSaved }: AboutProps) {
	const { t } = useMessages(messages);
	const action = useAction(correct);
	const [name, setName] = useState("");
	const [draft, setDraft] = useState(details);
	const color = freeColor(family.people.map((person) => person.color));
	const person = newPersonOf(account, name, draft);
	return (
		<div className={`${colors} ${styles.form}`} style={colorOf(color)}>
			<div className={styles.who}>
				<Face color={color} name={account?.name ?? (name.trim() || "?")} size="large" />
				{account !== undefined ? (
					<b>{account.name}</b>
				) : (
					<input
						aria-label={t("name")}
						autoComplete="off"
						className={styles.name}
						data-health-name=""
						maxLength={100}
						onChange={(event) => setName(event.currentTarget.value)}
						placeholder={t("name")}
						value={name}
					/>
				)}
			</div>
			<DetailsFields draft={draft} onChange={(change) => setDraft((before) => ({ ...before, ...change }))} />
			<ErrorLine text={action.error} />
			<div className={styles.buttons}>
				<span />
				<Pill
					name="add-person"
					disabled={person === undefined}
					onPress={() =>
						person === undefined ||
						void action.run(async (ctx) => onSaved(await correct.addPerson(person, ctx), ctx))
					}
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
function newPersonOf(account: Account | undefined, name: string, draft: Draft): NewPerson | undefined {
	if (!isWhole(draft)) return undefined;
	const { sex, bornOn, heightCm } = draft;
	if (account !== undefined) return { who: { kind: "account", account: account.account }, sex, bornOn, heightCm };
	return name.trim() === "" ? undefined : { who: { kind: "name", name: name.trim() }, sex, bornOn, heightCm };
}
