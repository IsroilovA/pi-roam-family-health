// The family's page: the reader's own, the family, or one of them. It opens on the reader's.
import { Notice } from "@earendil-works/elanor-react";
import { bool, epochPlus } from "@earendil-works/pi-roam/v1";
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
import { useHasPassed, useNow } from "../../trend/page/use-now.ts";
import { Pill } from "../../ui/pill.tsx";
import { isNews, possible } from "../../weigh-ins/matching.ts";
import { Asked } from "../../weigh-ins/page/asked.tsx";
import { SteppedOnChip } from "../../weigh-ins/page/stepped-on-chip.tsx";
import { useKnown } from "../../weigh-ins/page/use-weights.ts";
import type { WeighIn } from "../../weigh-ins/weigh-in.ts";
import type { FamilyKind } from "../family.ts";
import styles from "./family.module.css";
import { FamilyTab } from "./family-tab.tsx";
import { pageOf } from "./page-of.ts";
import { PersonPage } from "./person-page.tsx";
import { FAMILY, type Spot, START } from "./route.ts";
import { BackTo, Switch, TopBar } from "./top-bar.tsx";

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
	const { t } = useMessages(messages);

	const toFamily = () => route.go(FAMILY);
	const toPerson = (person: PersonId) => route.go(person === me?.person ? START : { at: "person", person });
	const toSettings = () => links.open({ kind: "thing", workspace, thing }, { kind: "settings" });

	const page = pageOf(route.value, { people, me, isSetUp, canAnswer, isNotHere });
	const view = useRef<HTMLDivElement>(null);
	const pageKey = "person" in page ? page.person.person : page.at;
	// Pi keeps the place where only the page within a view changes. Another page starts at its top; Back finds its place again.
	// biome-ignore lint/correctness/useExhaustiveDependencies: for each page anew.
	useLayoutEffect(() => {
		view.current?.scrollIntoView();
	}, [pageKey]);

	const known = useKnown(family);
	const askedHere =
		page.at === "family"
			? asked.rows
			: page.at === "me"
				? asked.rows.filter(({ weight }) =>
						possible(known ?? [], weight).some(({ person }) => person === me?.person),
					)
				: [];

	const shown = () => {
		switch (page.at) {
			case "notSetUp":
				return <NotSetUp onStart={held.can.setUp && toSettings} />;
			case "me":
			case "person": {
				const { person } = page.person;
				return (
					<PersonPage
						family={family}
						isMine={page.at === "me"}
						key={person}
						now={now}
						onEdit={canAnswer ? () => setEditing(person) : undefined}
						person={page.person}
					/>
				);
			}
			case "whichIsYou":
				return correct === undefined ? null : (
					<WhichIsYou
						correct={correct}
						family={family}
						onNotHere={() => {
							setNotHere(true);
							toFamily();
						}}
					/>
				);
			case "family":
				return <FamilyTab family={family} now={now} onPerson={toPerson} />;
		}
	};
	const edited = people.find(({ person }) => person === editing);
	return (
		<div className={styles.view} ref={view}>
			{page.at === "notSetUp" ? null : page.at === "person" ? (
				<TopBar>
					<BackTo onBack={toFamily} person={page.person} />
				</TopBar>
			) : (
				<>
					<TopBar>
						{me === undefined && !canAnswer ? (
							<h1>{t("family")}</h1>
						) : (
							<Switch
								asks={asked.rows.length > 0}
								current={page.at === "family" ? "family" : "me"}
								family={family}
								onFamily={toFamily}
								onMe={() => route.go({ at: "me" })}
							/>
						)}
						<SteppedOn
							isKnown={known !== undefined && page.at !== "whichIsYou"}
							asked={askedHere}
							family={family}
							latest={latest}
							onFamily={toFamily}
							onPerson={toPerson}
						/>
					</TopBar>
					<SetupNotice held={held} isSetUp={isSetUp} onSettings={toSettings} />
					<div aria-live="polite">
						<Asked asked={askedHere} family={family} key={page.at} known={known} now={now} />
					</div>
				</>
			)}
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

/** How long it is said that somebody has stepped on. */
const NEWS_MS = 60_000;

type SteppedOnProps = {
	readonly family: Family;
	readonly latest: WeighIn | null;
	/** What this page asks the person of. */
	readonly asked: readonly WeighIn[];
	/** Who could be asked is known. */
	readonly isKnown: boolean;
	readonly onPerson: (person: PersonId) => void;
	readonly onFamily: () => void;
};

/** Who else has just stepped on. */
function SteppedOn({ family: { people, me }, latest, asked, isKnown, onPerson, onFamily }: SteppedOnProps) {
	const isOver = useHasPassed(latest === null ? undefined : epochPlus(latest.at, NEWS_MS));
	const owner = people.find(({ person }) => person === latest?.person);
	return (
		// There before anyone steps on, so a screen reader says who does.
		<div aria-live="polite">
			{latest !== null && isKnown && !isOver && isNews(latest, me?.person, asked) ? (
				<SteppedOnChip
					key={latest.weighIn}
					onOpen={() => (owner === undefined ? onFamily() : onPerson(owner.person))}
					person={owner}
					weighIn={latest}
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
		<div className={styles.between}>
			<Notice.Root data-health-problem={problem ?? "not-set-up"} live={false} semantic="warning">
				<Notice.Icon />
				<Notice.Title>{t(problem ? `${problem}Problem` : "setUp")}</Notice.Title>
				<Notice.Actions>
					<Notice.Action onClick={onSettings}>{t("settings")}</Notice.Action>
				</Notice.Actions>
			</Notice.Root>
		</div>
	);
}
