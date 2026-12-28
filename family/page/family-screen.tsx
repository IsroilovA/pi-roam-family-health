// The family's page: the reader's own, the family, or one of them. It opens on the reader's.
import { Notice } from "@earendil-works/elanor-react";
import { bool, type EpochMs, epochPlus } from "@earendil-works/pi-roam/v1";
import {
	plugin,
	type ThingViewProps,
	useLinks,
	useMe,
	useMessages,
	usePageSlot,
	useWatch,
} from "@earendil-works/pi-roam/v1/web";
import { useEffect, useMemo, useState } from "react";
import { messages } from "../../messages.ts";
import { EditPerson } from "../../people/page/edit-person.tsx";
import type { Family } from "../../people/page/family.ts";
import { PersonPage } from "../../people/page/person-page.tsx";
import { WhichIsYou } from "../../people/page/which-is-you.tsx";
import type { AccountId, PersonId } from "../../people/person.ts";
import { healthPlugin } from "../../plugin.ts";
import { useHasPassed, useNow } from "../../trend/page/use-now.ts";
import { Pill } from "../../ui/pill.tsx";
import { possible } from "../../weigh-ins/matching.ts";
import { AskedCard } from "../../weigh-ins/page/asked-card.tsx";
import { SteppedOnBanner } from "../../weigh-ins/page/stepped-on-banner.tsx";
import { useKnown } from "../../weigh-ins/page/use-weights.ts";
import type { OwnedWeighIn, WeighIn } from "../../weigh-ins/weigh-in.ts";
import type { FamilyKind } from "../family.ts";
import styles from "./family.module.css";
import { FamilyTab } from "./family-tab.tsx";
import { useRememberFamily } from "./last-family.ts";
import { FAMILY, type Spot, START } from "./route.ts";
import { BackTo, Tabs, TopBar } from "./top-bar.tsx";

export const FAMILY_READ = ["people", "latest", "asked", "isSetUp"] as const;

/** By family: the reader has said that they are nobody of it. */
const NotHere = plugin(healthPlugin.name).pageSlot<boolean>("not-here", {
	initial: false,
	stored: { version: 1, schema: bool() },
});

/** How long the banner says that somebody has stepped on. */
const BANNER_MS = 60_000;

type Props = ThingViewProps<typeof FamilyKind, typeof FAMILY_READ, Spot>;

export function FamilyScreen(props: Props) {
	const me = useMe();
	useRememberFamily(props.thing);
	// Only people are let in on a family.
	if (me?.kind !== "person") return null;
	return <Screen {...props} account={me.person} name={me.name} />;
}

function Screen({ workspace, thing, held, route, account, name }: Props & { account: AccountId; name: string }) {
	const { people, latest, asked, isSetUp } = held.data;
	const { correct } = held.can;
	const now = useNow();
	const links = useLinks();
	const [notHere, setNotHere] = usePageSlot(NotHere, thing);
	const [editing, setEditing] = useState<PersonId>();
	const family = useMemo((): Family => {
		const me = people.find((person) => person.account === account);
		return { workspace, id: thing, people, me, account: { account, name }, correct };
	}, [workspace, thing, people, account, name, correct]);
	const { me } = family;

	const spot = route.value;
	const opened = spot.at === "person" ? people.find(({ person }) => person === spot.person) : undefined;
	const isGone = spot.at === "person" && opened === undefined;
	useEffect(() => {
		if (isGone) route.replace(FAMILY);
	}, [isGone, route]);

	const toSettings = () => links.open({ kind: "thing", workspace, thing }, { kind: "settings" });
	const canAnswer = correct !== undefined;
	const showsMe = spot.at === "me" || (spot.at === "start" && (me !== undefined || (canAnswer && !notHere)));
	const edit = (person: PersonId) => (canAnswer ? () => setEditing(person) : undefined);
	const edited = people.find(({ person }) => person === editing);
	const setup = <SetupNotice held={held} isSetUp={isSetUp} onSettings={toSettings} />;
	const tabs = (current: "me" | "family") =>
		me === undefined && !canAnswer ? (
			<span />
		) : (
			<Tabs
				asks={asked.rows.length > 0}
				current={current}
				onFamily={() => route.go(FAMILY)}
				onMe={() => route.go(me === undefined ? { at: "me" } : START)}
			/>
		);

	const page = () => {
		if (!isSetUp && people.length === 0)
			return <NotSetUp onStart={held.can.setUp === undefined ? undefined : toSettings} />;
		if (opened !== undefined && opened !== me)
			return (
				<PersonPage
					family={family}
					isMine={false}
					key={opened.person}
					now={now}
					person={opened}
					top={
						<TopBar onEdit={() => setEditing(opened.person)} person={edit(opened.person) && opened}>
							<BackTo onBack={() => route.go(FAMILY)} person={opened} />
						</TopBar>
					}
				/>
			);
		if (me !== undefined && (showsMe || opened === me))
			return (
				<PersonPage
					above={
						<>
							{setup}
							<ForMe
								asked={asked.rows}
								family={family}
								latest={latest}
								now={now}
								onFamily={() => route.go(FAMILY)}
								onPerson={(person) => route.go({ at: "person", person })}
							/>
						</>
					}
					family={family}
					isMine
					key={me.person}
					now={now}
					person={me}
					top={
						<TopBar onEdit={() => setEditing(me.person)} person={edit(me.person) && me}>
							{tabs("me")}
						</TopBar>
					}
				/>
			);
		if (showsMe && correct !== undefined)
			return (
				<>
					<TopBar onEdit={() => {}} person={undefined}>
						{tabs("me")}
					</TopBar>
					{setup}
					<WhichIsYou
						correct={correct}
						family={family}
						onNotHere={() => {
							setNotHere(true);
							route.go(FAMILY);
						}}
					/>
				</>
			);
		return (
			<>
				<TopBar onEdit={() => {}} person={undefined}>
					{tabs("family")}
				</TopBar>
				{setup}
				<FamilyTab
					asked={asked.rows}
					family={family}
					now={now}
					onPerson={(person) => route.go(person === me?.person ? START : { at: "person", person })}
				/>
			</>
		);
	};
	return (
		<div className={styles.view}>
			{page()}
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

type ForMeProps = {
	readonly family: Family;
	readonly asked: readonly WeighIn[];
	readonly latest: OwnedWeighIn | null;
	readonly now: EpochMs;
	readonly onPerson: (person: PersonId) => void;
	readonly onFamily: () => void;
};

/** What the reader is asked, or else who has just stepped on. */
function ForMe({ family, asked, latest, now, onPerson, onFamily }: ForMeProps) {
	const { me, people } = family;
	const known = useKnown(family);
	const mine =
		known === undefined
			? []
			: asked.filter(({ weight }) => possible(known, weight).some(({ person }) => person === me?.person));
	const [first, ...others] = mine;
	const isOver = useHasPassed(epochPlus(latest?.weighIn.at ?? now, latest === null ? 0 : BANNER_MS));
	if (known === undefined) return null;
	const isMine = latest?.person === me?.person || mine.some(({ weighIn }) => weighIn === latest?.weighIn.weighIn);
	const owner = people.find(({ person }) => person === latest?.person);
	return (
		<>
			{first === undefined ? null : (
				<AskedCard
					family={family}
					key={first.weighIn}
					known={known}
					more={others.length}
					now={now}
					weighIn={first}
				/>
			)}
			{/* There before anyone steps on, so a screen reader says who does. */}
			<div aria-live="polite">
				{latest === null || isOver || isMine ? null : (
					<SteppedOnBanner
						key={latest.weighIn.weighIn}
						onOpen={() => (owner === undefined ? onFamily() : onPerson(owner.person))}
						person={owner}
						weighIn={latest.weighIn}
					/>
				)}
			</div>
		</>
	);
}

/** Nobody is there and nothing can come in: its Admin finishes it, everyone else waits for that. */
function NotSetUp({ onStart }: { readonly onStart: (() => void) | undefined }) {
	const { t } = useMessages(messages);
	return (
		<div className={styles.first} data-health-not-set-up="">
			<h1>{t("notSetUp")}</h1>
			<p>{t(onStart === undefined ? "needsAdmin" : "notSetUpText")}</p>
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
			<Notice.Title>{t(problem ? `${problem}Problem` : "notSetUp")}</Notice.Title>
			<Notice.Actions>
				<Notice.Action onClick={onSettings}>{t("settings")}</Notice.Action>
			</Notice.Actions>
		</Notice.Root>
	);
}
