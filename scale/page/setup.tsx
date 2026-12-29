// The scale's settings, for its Admins: the steps that make it work, one after the other, each with what it is for until it
// is done. A saved key is never shown.
import { Button, CopyButton, Form, InlineCode, Link } from "@earendil-works/elanor-react";
import type { Context } from "@earendil-works/pi-roam/v1";
import {
	type Access,
	CheckIcon,
	ConfirmPopover,
	ErrorLine,
	InputRow,
	RowList,
	RowNote,
	type ThingSettingsProps,
	useAction,
	useLinks,
	useMessages,
	useWatch,
} from "@earendil-works/pi-roam/v1/web";
import { type ReactNode, useState } from "react";
import type { FamilyKind } from "../../family/family.ts";
import { messages } from "../../messages.ts";
import { PacketList } from "./packet-list.tsx";
import styles from "./setup.module.css";
import { browsersTimeZone, TimeZone } from "./time-zone.tsx";

const BOARD_GUIDE = "https://github.com/IsroilovA/pi-roam-family-health/tree/main/board";
const KEY_TOOL = "https://github.com/PiotrMachowski/Xiaomi-cloud-tokens-extractor";

type SetUp = Access<typeof FamilyKind.contract, "setUp">;

export function ScaleSettings({ workspace, thing, held, readOnly }: ThingSettingsProps<typeof FamilyKind>) {
	const { t } = useMessages(messages);
	const links = useLinks();
	const setUp = readOnly ? undefined : held.can.setUp;
	if (setUp === undefined) return <RowNote>{t("settingsForAdmins")}</RowNote>;
	return <Steps onOpen={() => links.open({ kind: "thing", workspace, thing })} setUp={setUp} />;
}

function Steps({ setUp, onOpen }: { readonly setUp: SetUp; readonly onOpen: () => void }) {
	const { t } = useMessages(messages);
	const hasKey = useWatch(setUp.hasKey);
	const hasSecret = useWatch(setUp.hasBoardSecret);
	const problem = useWatch(setUp.keyProblem);
	const packets = useWatch(setUp.packets);
	if (packets === undefined) return null;
	const heardAt = packets[0]?.heardAt;
	const isHeard = heardAt !== undefined;
	const keyFits = hasKey === true && !problem;
	return (
		<div className={styles.setup} data-health-settings="">
			<ol className={styles.steps}>
				<Step isDone={isHeard} number={1} title={t("boardStep")}>
					{isHeard ? null : (
						<>
							<p>{t("boardText")}</p>
							<Link href={BOARD_GUIDE} rel="noopener" target="_blank">
								{t("boardLink")}
							</Link>
						</>
					)}
				</Step>
				<Step isDone={keyFits} number={2} title={t("keyStep")}>
					{hasKey === true ? null : (
						<>
							<p>{t("keyText")}</p>
							<Link href={KEY_TOOL} rel="noopener" target="_blank">
								{t("keyLink")}
							</Link>
						</>
					)}
					{problem ? (
						<p className={styles.problem} data-health-problem={problem}>
							{t(`${problem}Problem`)}
						</p>
					) : null}
					<Key hasKey={hasKey === true} setUp={setUp} />
				</Step>
				<Step isDone={hasSecret === true} number={3} title={t("secretStep")}>
					<BoardSecret isMade={hasSecret === true} setUp={setUp} />
				</Step>
				<Step isDone={isHeard} number={4} title={t("heardStep")}>
					{heardAt === undefined ? (
						<>
							<p>{t("heardText")}</p>
							<p className={styles.waiting} data-health-waiting="">
								{t("heardNever")}
							</p>
							<p>{t("newBatteries")}</p>
						</>
					) : (
						<p>{t("heardLast", heardAt)}</p>
					)}
					{isHeard ? <PacketList packets={packets} /> : null}
				</Step>
			</ol>
			{keyFits && hasSecret === true && isHeard ? (
				<div className={styles.ready} data-health-ready="">
					<b>{t("ready")}</b>
					<Button data-health-to-family="" onClick={onOpen}>
						{t("toFamily")}
					</Button>
				</div>
			) : null}
			{hasKey === true ? <TimeZone setUp={setUp} /> : null}
		</div>
	);
}

type StepProps = {
	readonly number: number;
	readonly title: string;
	readonly isDone: boolean;
	readonly children: ReactNode;
};

function Step({ number, title, isDone, children }: StepProps) {
	const { t } = useMessages(messages);
	return (
		<li className={styles.step} data-done={isDone ? "" : undefined}>
			<span className={styles.number}>{isDone ? <CheckIcon aria-label={t("stepDone")} role="img" /> : number}</span>
			<div>
				<h3>{title}</h3>
				{children}
			</div>
		</li>
	);
}

function Key({ setUp, hasKey }: { readonly setUp: SetUp; readonly hasKey: boolean }) {
	const { t } = useMessages(messages);
	const action = useAction(setUp);
	const [key, setKey] = useState("");
	const save = () =>
		void action.run(async (ctx) => {
			await setUp.setKey({ key, timeZone: browsersTimeZone() }, ctx);
			setKey("");
		});
	return (
		<Form aria-label={t("keyStep")} className={styles.form} onFormSubmit={save}>
			<RowList>
				<InputRow
					data={{ "data-health-key": "" }}
					label={t("key")}
					onChange={setKey}
					placeholder={hasKey ? t("keyEntered") : t("keyHint")}
					secret
					value={key}
				/>
			</RowList>
			<ErrorLine text={action.error} />
			{key === "" ? (
				hasKey ? null : (
					<p>{t("keyHidden")}</p>
				)
			) : (
				<Button data-health-save-key="" pending={action.pending} type="submit">
					{t(hasKey ? "replaceKey" : "save")}
				</Button>
			)}
		</Form>
	);
}

function BoardSecret({ setUp, isMade }: { readonly setUp: SetUp; readonly isMade: boolean }) {
	const { t } = useMessages(messages);
	const action = useAction(setUp);
	/** Just made: here, and nowhere once this is closed. */
	const [secret, setSecret] = useState<string>();
	const make = async (ctx: Context) => setSecret(await setUp.makeBoardSecret({}, ctx));
	return (
		<>
			{isMade && secret === undefined ? null : <p>{t("secretText")}</p>}
			{secret === undefined ? null : (
				<div className={styles.secret} data-health-secret="">
					<p>{t("secretOnce")}</p>
					<div>
						<InlineCode>{secret}</InlineCode>
						<CopyButton aria-label={t("copySecret")} copiedLabel={t("copied")} value={secret} />
					</div>
				</div>
			)}
			{isMade ? (
				<ConfirmPopover
					act={t("replace")}
					onConfirm={make}
					text={t("replaceSecretText")}
					title={t("replaceSecretTitle")}
					trigger={
						<Button data-health-replace-secret="" hierarchy="secondary">
							{t("replaceSecret")}
						</Button>
					}
				/>
			) : (
				<Button data-health-make-secret="" onClick={() => void action.run(make)} pending={action.pending}>
					{t("makeSecret")}
				</Button>
			)}
			<ErrorLine text={action.error} />
		</>
	);
}
