// The scale's settings: its key, and the secret of the board that hears it. A saved key is never shown.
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
import { useState } from "react";
import { messages } from "../../messages.ts";
import type { ScaleKind } from "../scale.ts";
import { BoardHeard } from "./heard.tsx";
import { ProblemNotice } from "./problem-notice.tsx";
import styles from "./scale.module.css";

export const SETTINGS_READ = ["hasKey", "hasBoardSecret", "live"] as const;

type Edit = Access<typeof ScaleKind.contract, "edit">;

export function ScaleSettings({ held, readOnly }: ThingSettingsProps<typeof ScaleKind, typeof SETTINGS_READ>) {
	const { hasKey, hasBoardSecret, live } = held.data;
	const edit = readOnly ? undefined : held.can.edit;
	const { t } = useMessages(messages);
	return (
		<Stack align="stretch" data-miscale-settings="" gap="medium">
			{live === null ? null : <ProblemNotice packets={live.packets} />}
			{edit === undefined ? (
				<RowList>
					<ValueRow label={t("key")} value={hasKey ? t("keyEntered") : t("notEntered")} />
				</RowList>
			) : (
				<Key edit={edit} hasKey={hasKey} />
			)}
			<Stack align="stretch" gap="xxSmall">
				<RowHeading>{t("board")}</RowHeading>
				<BoardSecret edit={edit} isMade={hasBoardSecret} />
				{live === null ? null : <BoardHeard live={live} />}
			</Stack>
		</Stack>
	);
}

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
				<Stack align="end">
					<Button data-miscale-save="" disabled={key === ""} pending={action.pending} type="submit">
						{t("save")}
					</Button>
				</Stack>
			</Stack>
		</Form>
	);
}

function BoardSecret({ edit, isMade }: { readonly edit: Edit | undefined; readonly isMade: boolean }) {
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
						<InlineCode className={styles.raw}>{secret}</InlineCode>
						<CopyButton aria-label={t("copySecret")} copiedLabel={t("copied")} value={secret} />
					</Stack>
				</Stack>
			)}
		</Stack>
	);
}
