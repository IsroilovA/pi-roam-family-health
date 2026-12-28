// The scale's settings: the family, its key, and the secret of the board that hears it. A saved key is never shown.
import { Button, CopyButton, Form, InlineCode, Stack } from "@earendil-works/elanor-react";
import type { Context } from "@earendil-works/pi-roam/v1";
import {
	type Access,
	ConfirmPopover,
	ErrorLine,
	InputRow,
	RowHeading,
	RowList,
	RowNote,
	type ThingSettingsProps,
	useAction,
	useMessages,
	ValueRow,
} from "@earendil-works/pi-roam/v1/web";
import { type ReactNode, useState } from "react";
import { messages } from "../../messages.ts";
import { KeyProblemNotice } from "../../packets/page/key-problem-notice.tsx";
import { PacketList } from "../../packets/page/packet-list.tsx";
import { PeopleSettings } from "../../people/page/people-settings.tsx";
import { useNow } from "../../trend/page/use-now.ts";
import type { ScaleKind } from "../scale.ts";
import styles from "./scale.module.css";

export const SETTINGS_READ = ["people", "hasKey", "hasBoardSecret", "keyProblem", "heard"] as const;

type Edit = Access<typeof ScaleKind.contract, "edit">;

export function ScaleSettings({ held, readOnly }: ThingSettingsProps<typeof ScaleKind, typeof SETTINGS_READ>) {
	const { people, hasKey, hasBoardSecret, keyProblem, heard } = held.data;
	const { correct, edit } = readOnly ? NOTHING : held.can;
	const now = useNow();
	const { t } = useMessages(messages);
	return (
		<Stack align="stretch" data-miscale-settings="" gap="medium">
			{keyProblem === null ? null : <KeyProblemNotice problem={keyProblem} />}
			<div>
				<PeopleSettings correct={correct} now={now} people={people.rows} />
			</div>
			<Stack align="stretch" gap="xxSmall">
				<RowHeading>{t("scaleAndBoard")}</RowHeading>
				{edit === undefined ? (
					<RowList>
						<ValueRow label={t("key")} value={hasKey ? t("keyEntered") : t("notEntered")} />
					</RowList>
				) : (
					<Key edit={edit} hasKey={hasKey} />
				)}
				<BoardSecret edit={edit} isMade={hasBoardSecret}>
					{heard === null ? null : (
						<ValueRow
							label={t("boardHeard")}
							value={heard.boardHeardAt === null ? t("boardNotHeard") : t("toTheSecond", heard.boardHeardAt)}
						/>
					)}
				</BoardSecret>
				{heard === null ? null : <PacketList packets={heard.packets} />}
			</Stack>
		</Stack>
	);
}

/** Shown where it is only looked at. */
const NOTHING = { correct: undefined, edit: undefined };

function Key({ edit, hasKey }: { readonly edit: Edit; readonly hasKey: boolean }) {
	const { t } = useMessages(messages);
	const action = useAction(edit);
	const [key, setKey] = useState("");
	const save = () =>
		void action.run(async (ctx) => {
			await edit.setKey({ key }, ctx);
			setKey("");
		});
	return (
		<Form aria-label={t("key")} onFormSubmit={save}>
			<Stack align="stretch" gap="small">
				<RowList>
					<InputRow
						data={{ "data-miscale-key": "" }}
						label={t("key")}
						onChange={setKey}
						placeholder={hasKey ? t("keyEntered") : t("notEntered")}
						secret
						value={key}
					/>
				</RowList>
				<RowNote>{t("keyNote")}</RowNote>
				<ErrorLine text={action.error} />
				{key === "" ? null : (
					<Stack align="end">
						<Button data-miscale-save="" pending={action.pending} type="submit">
							{t("save")}
						</Button>
					</Stack>
				)}
			</Stack>
		</Form>
	);
}

type BoardSecretProps = {
	readonly edit: Edit | undefined;
	readonly isMade: boolean;
	/** Rows about the board above it: right below it the new secret is shown. */
	readonly children: ReactNode;
};

function BoardSecret({ edit, isMade, children }: BoardSecretProps) {
	const { t } = useMessages(messages);
	const action = useAction(edit);
	/** Just made: here, and nowhere once this is closed. */
	const [secret, setSecret] = useState<string>();
	const make = async (edit: Edit, ctx: Context) => setSecret(await edit.makeBoardSecret({}, ctx));
	const control =
		edit === undefined ? undefined : isMade ? (
			<ConfirmPopover
				act={t("replace")}
				onConfirm={(ctx) => make(edit, ctx)}
				text={t("replaceText")}
				title={t("replaceTitle")}
				trigger={
					<Button data-miscale-replace-secret="" hierarchy="secondary">
						{t("replaceSecret")}
					</Button>
				}
			/>
		) : (
			<Button
				data-miscale-make-secret=""
				hierarchy="secondary"
				onClick={() => void action.run((ctx) => make(edit, ctx))}
				pending={action.pending}
			>
				{t("makeSecret")}
			</Button>
		);
	return (
		<Stack align="stretch" gap="small">
			<RowList>
				{children}
				<ValueRow
					control={control}
					description={t("boardNote")}
					label={t("secret")}
					value={isMade ? t("secretMade") : t("secretNotMade")}
				/>
			</RowList>
			<ErrorLine text={action.error} />
			{secret === undefined ? null : (
				<Stack align="start" data-miscale-secret="" gap="xSmall">
					<RowNote>{t("secretOnce")}</RowNote>
					<Stack align="center" direction="row" gap="xSmall" wrap="nowrap">
						<InlineCode className={styles.secret}>{secret}</InlineCode>
						<CopyButton aria-label={t("copySecret")} copiedLabel={t("copied")} value={secret} />
					</Stack>
				</Stack>
			)}
		</Stack>
	);
}
