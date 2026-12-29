// Behind the pencil: who someone is, which Pi account is theirs, and their end.
import {
	ActionRow,
	CheckIcon,
	ChoiceRow,
	ConfirmSheet,
	DeleteIcon,
	EditIcon,
	ErrorLine,
	PersonIcon,
	RowList,
	RowSheet,
	useAction,
	useMessages,
	ValueRow,
} from "@earendil-works/pi-roam/v1/web";
import { useState } from "react";
import { messages } from "../../messages.ts";
import { Pill } from "../../ui/pill.tsx";
import type { Account, Person, PersonChange } from "../person.ts";
import { ColorChoice } from "./color-choice.tsx";
import { DetailsFields } from "./details-fields.tsx";
import { colorOf, colors, useFace } from "./face.tsx";
import type { Correct, Family } from "./family.ts";
import styles from "./form.module.css";
import { useAccounts } from "./use-accounts.ts";
import { Who } from "./who.tsx";

type Props = {
	readonly correct: Correct;
	readonly family: Family;
	readonly person: Person;
	readonly onClose: () => void;
};

export function EditPerson({ correct, family, person, onClose }: Props) {
	const { t } = useMessages(messages);
	const { remove } = family;
	const [open, setOpen] = useState<"account" | "remove">();
	const close = () => setOpen(undefined);
	return (
		<>
			<RowSheet data={{ "data-health-edit": "" }} Icon={EditIcon} line="" onClose={onClose} title={t("details")}>
				{(sheet) => (
					<Fields
						correct={correct}
						family={family}
						onAccount={() => setOpen("account")}
						onRemove={remove && (() => setOpen("remove"))}
						onSaved={sheet.close}
						person={person}
					/>
				)}
			</RowSheet>
			{open === "account" ? (
				<AccountPicker correct={correct} family={family} onClose={close} person={person} />
			) : null}
			{open === "remove" && remove !== undefined ? (
				<ConfirmSheet
					act={t("remove")}
					onClose={close}
					onConfirm={(ctx) => remove.removePerson({ person: person.person }, ctx)}
					text={t("removePersonText", person.name)}
					title={t("removePerson", person.name)}
				/>
			) : null}
		</>
	);
}

type FieldsProps = Pick<Props, "correct" | "family" | "person"> & {
	readonly onAccount: () => void;
	/** `undefined`: they may not. */
	readonly onRemove: (() => void) | undefined;
	readonly onSaved: () => void;
};

function Fields({ correct, family, person, onAccount, onRemove, onSaved }: FieldsProps) {
	const { t } = useMessages(messages);
	const action = useAction(correct);
	/** As they were when it opened: only what differs from that is changed. */
	const [before] = useState(person);
	const [name, setName] = useState(person.name);
	const [now, setNow] = useState(person);
	const hasOwnName = person.account === null;
	const set = (change: PersonChange) => setNow((before) => ({ ...before, ...change }));
	const change = differences(before, { ...now, name: hasOwnName ? name.trim() : before.name });
	const save = () =>
		void action.run(async (ctx) => {
			if (Object.keys(change).length > 0) await correct.changePerson({ person: person.person, change }, ctx);
			onSaved();
		});
	return (
		<div className={`${colors} ${styles.form}`} style={colorOf(now.color)}>
			<Who accountName={hasOwnName ? undefined : person.name} color={now.color} name={name} onName={setName} />
			<ColorChoice
				name={hasOwnName ? name.trim() : person.name}
				onChange={(color) => set({ color })}
				others={family.people.filter((one) => one.person !== person.person)}
				value={now.color}
			/>
			<DetailsFields draft={now} onChange={set} />
			<RowList>
				<ValueRow
					data={{ "data-health-account-row": "" }}
					label={t("account")}
					onChoose={onAccount}
					value={hasOwnName ? t("noAccount") : person.name}
				/>
				{onRemove === undefined ? null : (
					<ActionRow
						danger
						data={{ "data-health-remove": "" }}
						Icon={DeleteIcon}
						label={t("removeStart")}
						onChoose={onRemove}
					/>
				)}
			</RowList>
			<ErrorLine text={action.error} />
			<div className={styles.buttons}>
				<span />
				<Pill
					name="save-person"
					disabled={hasOwnName && name.trim() === ""}
					onPress={save}
					pending={action.pending}
					tone="color"
				>
					{t("save")}
				</Pill>
			</div>
		</div>
	);
}

const CHANGED = ["name", "sex", "bornOn", "heightCm", "color"] as const;

const differences = (before: Person, now: Person): PersonChange =>
	Object.fromEntries(CHANGED.filter((one) => now[one] !== before[one]).map((one) => [one, now[one]]));

/** Which account they are. One that is someone else here moves, after asking. */
function AccountPicker({ correct, family, person, onClose }: Props) {
	const { t } = useMessages(messages);
	const action = useAction(correct);
	const [moving, setMoving] = useState<{ readonly account: Account; readonly from: Person }>();
	const { accounts, error } = useAccounts(correct);
	const holderOf = ({ account }: Account) => family.people.find((one) => one.account === account);
	const connection = (account: Account | null, from: Person | undefined) => ({
		person: person.person,
		was: person.account,
		account: account?.account ?? null,
		from: from?.person ?? null,
	});
	// No row may move under a finger.
	if (accounts === undefined && error === undefined) return null;
	return (
		<>
			<RowSheet
				data={{ "data-health-accounts": "" }}
				Icon={PersonIcon}
				line={t("accountText")}
				onClose={onClose}
				title={t("account")}
			>
				{({ close }) => {
					const connect = (account: Account | null) =>
						void action.run(async (ctx) => {
							await correct.connectPerson(connection(account, undefined), ctx);
							close();
						});
					return (
						<>
							<RowList>
								<ChoiceRow
									current={person.account === null}
									data={{ "data-health-account": "" }}
									end={person.account === null ? <CheckIcon /> : undefined}
									Icon={undefined}
									name={t("noAccount")}
									onChoose={() => connect(null)}
								/>
								{accounts?.map((account) => {
									const holder = holderOf(account);
									return (
										<AccountRow
											account={account}
											holder={holder}
											isTheirs={holder === person}
											key={account.account}
											onChoose={() => {
												if (holder === person) close();
												else if (holder === undefined) connect(account);
												else setMoving({ account, from: holder });
											}}
										/>
									);
								})}
							</RowList>
							<ErrorLine text={error ?? action.error} />
						</>
					);
				}}
			</RowSheet>
			{moving === undefined ? null : (
				<ConfirmSheet
					act={t("move")}
					danger={false}
					onClose={() => setMoving(undefined)}
					onConfirm={async (ctx) => {
						await correct.connectPerson(connection(moving.account, moving.from), ctx);
						onClose();
					}}
					text={t("moveAccountText", moving.from.name)}
					title={t("moveAccount", person.name)}
				/>
			)}
		</>
	);
}

type AccountRowProps = {
	readonly account: Account;
	readonly holder: Person | undefined;
	readonly isTheirs: boolean;
	readonly onChoose: () => void;
};

function AccountRow({ account, holder, isTheirs, onChoose }: AccountRowProps) {
	const { t } = useMessages(messages);
	const face = useFace(holder);
	return (
		<ChoiceRow
			current={isTheirs}
			data={{ "data-health-account": account.name }}
			end={isTheirs ? <CheckIcon /> : holder === undefined ? undefined : t("connected")}
			Icon={face ?? PersonIcon}
			name={account.name}
			onChoose={onChoose}
		/>
	);
}
