// The family's page: the reader's own, the family, or one of them. It opens on the reader's.
import { Notice } from "@earendil-works/elanor-react";
import { bool } from "@earendil-works/pi-roam/v1";
import {
	plugin,
	type ThingViewProps,
	useLinks,
	useMe,
	useMessages,
	usePageSlot,
	useWatch,
} from "@earendil-works/pi-roam/v1/web";
import { useLayoutEffect, useMemo, useRef, useState } from "react";
import { messages } from "../../messages.ts";
import { EditPerson } from "../../people/page/edit-person.tsx";
import type { Family } from "../../people/page/family.ts";
import { WhichIsYou } from "../../people/page/which-is-you.tsx";
import type { Account, PersonId } from "../../people/person.ts";
import { healthPlugin } from "../../plugin.ts";
import { useNow } from "../../trend/page/use-now.ts";
import { Pill } from "../../ui/pill.tsx";
import type { FamilyKind } from "../family.ts";
import styles from "./family.module.css";
import { FamilyTab } from "./family-tab.tsx";
import { AskedOfMe, SomeoneElse } from "./for-me.tsx";
import { pageOf } from "./page-of.ts";
import { PersonPage } from "./person-page.tsx";
import { FAMILY, type Spot, START } from "./route.ts";
import { BackTo, Tabs, TopBar } from "./top-bar.tsx";

export const FAMILY_READ = ["people", "latest", "asked", "isSetUp"] as const;

/** By family: the reader has said that they are nobody of it. */
const NotHere = plugin(healthPlugin.name).pageSlot<boolean>("not-here", {
	initial: false,
	stored: { version: 1, schema: bool() },
});

type Props = ThingViewProps<typeof FamilyKind, typeof FAMILY_READ, Spot>;

export function FamilyScreen(props: Props) {
	const me = useMe();
	const account = useMemo(() => (me?.kind === "person" ? { account: me.person, name: me.name } : undefined), [me]);
	// Only people are let in on a family.
	return account === undefined ? null : <Screen {...props} account={account} />;
}

function Screen({ workspace, thing, held, route, account }: Props & { readonly account: Account }) {
	const { people, latest, asked, isSetUp } = held.data;
	const { correct } = held.can;
	const now = useNow();
	const links = useLinks();
	const [isNotHere, setNotHere] = usePageSlot(NotHere, thing);
	const [editing, setEditing] = useState<PersonId>();
	const family = useMemo((): Family => {
		const me = people.find((person) => person.account === account.account);
		return { workspace, id: thing, people, me, account, correct };
	}, [workspace, thing, people, account, correct]);
	const { me } = family;
	const canAnswer = correct !== undefined;

	const toFamily = () => route.go(FAMILY);
	const toPerson = (person: PersonId) => route.go(person === me?.person ? START : { at: "person", person });
	const toSettings = () => links.open({ kind: "thing", workspace, thing }, { kind: "settings" });
	const onEdit = canAnswer ? setEditing : undefined;
	const setup = <SetupNotice held={held} isSetUp={isSetUp} onSettings={toSettings} />;
	const tabs = (current: "me" | "family") =>
		me === undefined && !canAnswer ? (
			<span />
		) : (
			<Tabs asks={asked.rows.length > 0} current={current} onFamily={toFamily} onMe={() => route.go({ at: "me" })} />
		);

	const page = pageOf(route.value, { people, me, isSetUp, canAnswer, isNotHere });
	const view = useRef<HTMLDivElement>(null);
	const pageKey = "person" in page ? page.person.person : page.at;
	// Pi keeps the place where only the page within a view changes. Another page starts at its top; Back finds its place again.
	// biome-ignore lint/correctness/useExhaustiveDependencies: for each page anew.
	useLayoutEffect(() => {
		view.current?.scrollIntoView();
	}, [pageKey]);

	const shown = () => {
		switch (page.at) {
			case "notSetUp":
				return <NotSetUp onStart={held.can.setUp && toSettings} />;
			case "me":
				return (
					<PersonPage
						above={
							<>
								{setup}
								<AskedOfMe asked={asked.rows} family={family} now={now} />
							</>
						}
						family={family}
						isMine
						key={page.person.person}
						news={<SomeoneElse family={family} latest={latest} onFamily={toFamily} onPerson={toPerson} />}
						now={now}
						person={page.person}
						top={
							<TopBar onEdit={onEdit} person={page.person}>
								{tabs("me")}
							</TopBar>
						}
					/>
				);
			case "person":
				return (
					<PersonPage
						family={family}
						isMine={false}
						key={page.person.person}
						now={now}
						person={page.person}
						top={
							<TopBar onEdit={onEdit} person={page.person}>
								<BackTo onBack={toFamily} person={page.person} />
							</TopBar>
						}
					/>
				);
			case "whichIsYou":
				return (
					<>
						<TopBar>{tabs("me")}</TopBar>
						{setup}
						{correct === undefined ? null : (
							<WhichIsYou
								correct={correct}
								family={family}
								onNotHere={() => {
									setNotHere(true);
									toFamily();
								}}
							/>
						)}
					</>
				);
			case "family":
				return (
					<>
						<TopBar>{tabs("family")}</TopBar>
						{setup}
						<FamilyTab asked={asked.rows} family={family} now={now} onPerson={toPerson} />
					</>
				);
		}
	};
	const edited = people.find(({ person }) => person === editing);
	return (
		<div className={styles.view} ref={view}>
			{shown()}
			{edited !== undefined && correct !== undefined ? (
				<EditPerson
					correct={correct}
					family={family}
					key={edited.person}
					onClose={() => setEditing(undefined)}
					person={edited}
				/>
			) : null}
		</div>
	);
}

/** Nobody is there and nothing can come in: its Admin finishes it, everyone else waits for that. */
function NotSetUp({ onStart }: { readonly onStart: (() => void) | undefined }) {
	const { t } = useMessages(messages);
	return (
		<div className={styles.first} data-health-not-set-up="">
			<h1>{t(onStart === undefined ? "notSetUp" : "setUp")}</h1>
			<p>{t(onStart === undefined ? "needsAdmin" : "setUpText")}</p>
			{onStart === undefined ? null : (
				<Pill name="start" onPress={onStart} tone="color">
					{t("start")}
				</Pill>
			)}
		</div>
	);
}

type NoticeProps = Pick<Props, "held"> & { readonly isSetUp: boolean; readonly onSettings: () => void };

/** For its Admins: something keeps the scale from being read. */
function SetupNotice({ held, isSetUp, onSettings }: NoticeProps) {
	const { t } = useMessages(messages);
	const { setUp } = held.can;
	const problem = useWatch(setUp?.keyProblem);
	if (setUp === undefined || (isSetUp && !problem)) return null;
	return (
		<Notice.Root data-health-problem={problem ?? "not-set-up"} live={false} semantic="warning">
			<Notice.Icon />
			<Notice.Title>{t(problem ? `${problem}Problem` : "setUp")}</Notice.Title>
			<Notice.Actions>
				<Notice.Action onClick={onSettings}>{t("settings")}</Notice.Action>
			</Notice.Actions>
		</Notice.Root>
	);
}
