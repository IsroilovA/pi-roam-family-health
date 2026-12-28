// Behind the pencil: who someone is, which Pi account is theirs, and their end.
import {
	CheckIcon,
	ChoiceRow,
	ConfirmSheet,
	EditIcon,
	ErrorLine,
	PersonIcon,
	RowList,
	RowSheet,
	useAction,
	useHeld,
	useMessages,
	ValueRow,
} from "@earendil-works/pi-roam/v1/web";
import { useState } from "react";
import { messages } from "../../messages.ts";
import { Pill } from "../../ui/pill.tsx";
import { Accounts } from "../accounts.ts";
import type { Account, Details, Person, PersonChange } from "../person.ts";
import { DetailsFields } from "./details-fields.tsx";
import { colorOf, colors, Face, useFace } from "./face.tsx";
import type { Correct, Family } from "./family.ts";
import styles from "./form.module.css";

type Props = {
	readonly correct: Correct;
	readonly family: Family;
	readonly person: Person;
	readonly onClose: () => void;
};

export function EditPerson({ correct, family, person, onClose }: Props) {
	const { t } = useMessages(messages);
	const [open, setOpen] = useState<"account" | "remove">();
	const close = () => setOpen(undefined);
	return (
		<>
			<RowSheet
				data={{ "data-health-edit": "" }}
				Icon={EditIcon}
				line={t("details")}
				onClose={onClose}
				title={t("changePerson", person.name)}
			>
				{(sheet) => (
					<Fields
						correct={correct}
						onAccount={() => setOpen("account")}
						onRemove={() => setOpen("remove")}
						onSaved={sheet.close}
						person={person}
					/>
				)}
			</RowSheet>
			{open === "account" ? (
				<AccountPicker correct={correct} family={family} onClose={close} person={person} />
			) : null}
			{open === "remove" ? (
				<ConfirmSheet
					act={t("remove")}
					onClose={close}
					onConfirm={(ctx) => correct.removePerson({ person: person.person }, ctx)}
					text={t("removePersonText")}
					title={t("removePerson", person.name)}
				/>
			) : null}
		</>
	);
}

type FieldsProps = Pick<Props, "correct" | "person"> & {
	readonly onAccount: () => void;
	readonly onRemove: () => void;
	readonly onSaved: () => void;
};

function Fields({ correct, person, onAccount, onRemove, onSaved }: FieldsProps) {
	const { t } = useMessages(messages);
	const action = useAction(correct);
	/** As they were when it opened: only what differs from that is changed. */
	const [before] = useState(person);
	const [name, setName] = useState(person.name);
	const [details, setDetails] = useState<Details>(person);
	const hasOwnName = person.account !== null;
	const change = differences(before, hasOwnName ? before.name : name.trim(), details);
	const save = () =>
		void action.run(async (ctx) => {
			if (Object.keys(change).length > 0) await correct.changePerson({ person: person.person, change }, ctx);
			onSaved();
		});
	return (
		<div className={`${colors} ${styles.form}`} style={colorOf(person.color)}>
			<div className={styles.who}>
				<Face color={person.color} name={hasOwnName ? person.name : name.trim() || "?"} size="large" />
				{hasOwnName ? (
					<b>{person.name}</b>
				) : (
					<input
						aria-label={t("name")}
						autoComplete="off"
						className={styles.name}
						data-health-name=""
						maxLength={100}
						onChange={(event) => setName(event.currentTarget.value)}
						value={name}
					/>
				)}
			</div>
			<DetailsFields draft={details} onChange={(change) => setDetails((now) => ({ ...now, ...change }))} />
			<RowList>
				<ValueRow
					data={{ "data-health-account-row": "" }}
					description={t("accountText")}
					label={t("account")}
					onChoose={onAccount}
					value={hasOwnName ? person.name : t("noAccount")}
				/>
			</RowList>
			<ErrorLine text={action.error} />
			<div className={styles.buttons}>
				<Pill name="remove" onPress={onRemove} tone="quiet">
					{t("removeStart")}
				</Pill>
				<Pill
					name="save-person"
					disabled={!hasOwnName && name.trim() === ""}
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

const differences = (before: Person, name: string, { sex, bornOn, heightCm }: Details): PersonChange => ({
	...(name === before.name ? {} : { name }),
	...(sex === before.sex ? {} : { sex }),
	...(bornOn === before.bornOn ? {} : { bornOn }),
	...(heightCm === before.heightCm ? {} : { heightCm }),
});

/** Which account they are. One that is someone else here moves, after asking. */
function AccountPicker({ correct, family, person, onClose }: Props) {
	const { t } = useMessages(messages);
	const action = useAction(correct);
	const hold = useHeld(Accounts, { workspace: family.workspace, family: family.id }, ["accounts"]);
	const [moving, setMoving] = useState<{ readonly account: Account; readonly from: Person }>();
	const accounts = hold.kind === "ready" ? (hold.held.data.accounts ?? []) : [];
	const holderOf = ({ account }: Account) => family.people.find((one) => one.account === account);
	const connection = (account: Account | null, from: Person | undefined) => ({
		person: person.person,
		was: person.account,
		account: account?.account ?? null,
		from: from?.person ?? null,
	});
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
								{accounts.map((account) => {
									const holder = holderOf(account);
									return (
										<AccountRow
											account={account}
											holder={holder}
											isTheirs={holder?.person === person.person}
											key={account.account}
											onChoose={() =>
												holder === undefined || holder.person === person.person
													? connect(account)
													: setMoving({ account, from: holder })
											}
										/>
									);
								})}
							</RowList>
							<ErrorLine text={hold.kind === "failed" ? hold.error : action.error} />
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
					text={t("moveAccountText", moving.from.name, person.name)}
					title={t("moveAccount")}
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
	const face = useFace({ name: account.name, color: holder?.color ?? 1 });
	return (
		<ChoiceRow
			current={isTheirs}
			data={{ "data-health-account": account.name }}
			end={isTheirs ? <CheckIcon /> : holder === undefined ? undefined : t("connected")}
			Icon={holder === undefined ? PersonIcon : face}
			name={account.name}
			onChoose={onChoose}
		/>
	);
}
