// "Whose is it?", for those it could be: one press answers. Unanswered it shrinks to a line and stays.
import { type EpochMs, epochPlus } from "@earendil-works/pi-roam/v1";
import { ChevronRightIcon, ErrorLine, useAction, useMessages } from "@earendil-works/pi-roam/v1/web";
import { useState } from "react";
import { messages } from "../../messages.ts";
import { Face } from "../../people/page/face.tsx";
import type { Correct, Family } from "../../people/page/family.ts";
import { useHasPassed } from "../../trend/page/use-now.ts";
import { Folding } from "../../ui/folding.tsx";
import { Pill } from "../../ui/pill.tsx";
import { possible } from "../matching.ts";
import type { WeighIn } from "../weigh-in.ts";
import styles from "./asked.module.css";
import type { KnownPerson } from "./use-weights.ts";
import { WeighInWindow } from "./weigh-in-window.tsx";
import { Weight } from "./weight.tsx";
import { WhosePicker } from "./whose-picker.tsx";

/** How long it stands there as a card. */
const CARD_MS = 10 * 60_000;
/** More names than this are quicker found among everyone. */
const NAMES = 3;

type Props = {
	readonly family: Family;
	readonly known: readonly KnownPerson[] | undefined;
	/** The latest first. */
	readonly asked: readonly WeighIn[];
	readonly now: EpochMs;
};

type Sheet = "window" | "whose";

/** The latest one's card, and what is opened from a card, which stays whatever comes in meanwhile. */
export function Asked({ family, known, asked, now }: Props) {
	const [opened, setOpened] = useState<{ readonly sheet: Sheet; readonly weighIn: WeighIn }>();
	const [first] = asked;
	const { correct } = family;
	// The rest of it may still come in.
	const weighIn = asked.find((one) => one.weighIn === opened?.weighIn.weighIn) ?? opened?.weighIn;
	const close = () => setOpened(undefined);
	return (
		<>
			<Folding>
				{first === undefined || known === undefined ? undefined : (
					<Card
						family={family}
						key={first.weighIn}
						known={known}
						more={asked.length - 1}
						now={now}
						onOpen={(sheet) => setOpened({ sheet, weighIn: first })}
						weighIn={first}
					/>
				)}
			</Folding>
			{weighIn !== undefined && opened?.sheet === "window" ? (
				<WeighInWindow family={family} onClose={close} weighIn={weighIn} />
			) : null}
			{weighIn !== undefined && opened?.sheet === "whose" && correct !== undefined ? (
				<WhosePicker correct={correct} family={family} onClose={close} onDone={close} weighIn={weighIn} />
			) : null}
		</>
	);
}

type CardProps = {
	readonly family: Family;
	readonly known: readonly KnownPerson[];
	readonly weighIn: WeighIn;
	/** How many more wait after it. */
	readonly more: number;
	readonly now: EpochMs;
	readonly onOpen: (sheet: Sheet) => void;
};

function Card({ family, known, weighIn, more, now, onOpen }: CardProps) {
	const { t } = useMessages(messages);
	const isOld = useHasPassed(epochPlus(weighIn.at, CARD_MS));
	const [unfolded, setUnfolded] = useState(false);
	const kg = weighIn.weight / 10;
	const at = isOld ? t("dayAndTime", weighIn.at) : t("when", weighIn.at, now);
	if (isOld && !unfolded)
		return (
			<button className={styles.line} data-health-asked={kg} onClick={() => setUnfolded(true)} type="button">
				<b>{t("whoseIs", kg)}</b>
				<span>{more === 0 ? at : t("moreAsked", more)}</span>
				<ChevronRightIcon />
			</button>
		);
	return (
		<section aria-label={t("whose")} className={styles.card} data-health-asked={kg}>
			<button
				aria-label={t("openWeighIn", kg)}
				className={styles.what}
				data-health-open-asked=""
				onClick={() => onOpen("window")}
				type="button"
			>
				<Weight kg={kg} />
				<span className={styles.when}>
					{at}
					<ChevronRightIcon />
				</span>
			</button>
			<h2>{t("whose")}</h2>
			{family.correct === undefined ? null : (
				<Answers
					correct={family.correct}
					family={family}
					known={known}
					onElse={() => onOpen("whose")}
					weighIn={weighIn}
				/>
			)}
			{more === 0 ? null : <p className={styles.more}>{t("moreAsked", more)}</p>}
		</section>
	);
}

type AnswersProps = Pick<CardProps, "family" | "known" | "weighIn"> & {
	readonly correct: Correct;
	readonly onElse: () => void;
};

function Answers({ correct, family, known, weighIn, onElse }: AnswersProps) {
	const { t } = useMessages(messages);
	const action = useAction(correct);
	const likely = possible(known, weighIn.weight);
	const isMe = ({ person }: KnownPerson) => person === family.me?.person;
	const give = ({ person }: KnownPerson) =>
		void action.run((ctx) => correct.giveWeighIn({ weighIn: weighIn.weighIn, was: null, person }, ctx));
	return (
		<>
			<div className={styles.answers}>
				{likely.filter(isMe).map((me) => (
					<Pill disabled={action.pending} key={me.person} name="its-me" onPress={() => give(me)} tone="color">
						{t("itsMe")}
					</Pill>
				))}
				{likely
					.filter((one) => !isMe(one))
					.slice(0, NAMES)
					.map((one) => (
						<Pill
							disabled={action.pending}
							key={one.person}
							name="its-them"
							onPress={() => give(one)}
							tone="soft"
						>
							<Face color={one.color} name={one.name} size="small" />
							<span className={styles.name}>{t("itsThem", one.name)}</span>
						</Pill>
					))}
				<Pill name="someone-else" onPress={onElse} tone="soft">
					{t(likely.length === 0 ? "choose" : "someoneElse")}
				</Pill>
			</div>
			<ErrorLine text={action.error} />
		</>
	);
}
