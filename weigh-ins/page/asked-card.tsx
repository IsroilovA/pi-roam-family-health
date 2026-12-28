// "Whose is it?", for those it could be: one press answers. Unanswered it shrinks to a line and stays.
import { type EpochMs, epochPlus } from "@earendil-works/pi-roam/v1";
import { ChevronRightIcon, ErrorLine, useAction, useMessages } from "@earendil-works/pi-roam/v1/web";
import { useState } from "react";
import { messages } from "../../messages.ts";
import { colorOf, colors, Face } from "../../people/page/face.tsx";
import type { Correct, Family } from "../../people/page/family.ts";
import { useHasPassed } from "../../trend/page/use-now.ts";
import { Pill } from "../../ui/pill.tsx";
import { possible } from "../matching.ts";
import type { WeighIn } from "../weigh-in.ts";
import styles from "./asked.module.css";
import type { KnownPerson } from "./use-weights.ts";
import { WeighInWindow } from "./weigh-in-window.tsx";
import { WhosePicker } from "./whose-picker.tsx";

/** How long it stands there as a card. */
const CARD_MS = 10 * 60_000;
/** More names than this are quicker found among everyone. */
const NAMES = 3;

type Props = {
	readonly family: Family;
	readonly known: readonly KnownPerson[];
	readonly weighIn: WeighIn;
	/** How many more wait after it. */
	readonly more: number;
	readonly now: EpochMs;
};

export function AskedCard({ family, known, weighIn, more, now }: Props) {
	const { t } = useMessages(messages);
	const isOld = useHasPassed(epochPlus(weighIn.at, CARD_MS));
	const [opened, setOpened] = useState(false);
	const [isOpen, setOpen] = useState(false);
	const kg = weighIn.weight / 10;
	const at = isOld ? t("dayAndTime", weighIn.at) : t("when", weighIn.at, now);
	if (isOld && !opened)
		return (
			<button className={styles.line} data-health-asked={kg} onClick={() => setOpened(true)} type="button">
				<b>{t("whoseIs", kg)}</b>
				<span>{more === 0 ? at : t("moreAsked", more)}</span>
				<ChevronRightIcon />
			</button>
		);
	return (
		<section aria-label={t("whose")} className={`${colors} ${styles.card}`} data-health-asked={kg}>
			<button
				aria-label={t("openWeighIn", kg)}
				className={styles.what}
				data-health-open-asked=""
				onClick={() => setOpen(true)}
				type="button"
			>
				<span className={styles.weight}>
					{t("tenths", kg)}
					<small>{t("kgUnit")}</small>
				</span>
				<span className={styles.when}>
					{at}
					<ChevronRightIcon />
				</span>
			</button>
			<h2>{t("whose")}</h2>
			{family.correct === undefined ? null : (
				<Answers correct={family.correct} family={family} known={known} weighIn={weighIn} />
			)}
			{more === 0 ? null : <p className={styles.more}>{t("moreAsked", more)}</p>}
			{isOpen ? (
				<WeighInWindow family={family} onClose={() => setOpen(false)} owner={undefined} weighIn={weighIn} />
			) : null}
		</section>
	);
}

type AnswersProps = Pick<Props, "family" | "known" | "weighIn"> & { readonly correct: Correct };

function Answers({ correct, family, known, weighIn }: AnswersProps) {
	const { t } = useMessages(messages);
	const action = useAction(correct);
	const [picking, setPicking] = useState(false);
	const likely = possible(known, weighIn.weight);
	const isMe = ({ person }: KnownPerson) => person === family.me?.person;
	const give = ({ person }: KnownPerson) =>
		void action.run((ctx) => correct.giveWeighIn({ weighIn: weighIn.weighIn, was: null, person }, ctx));
	return (
		<>
			<div className={styles.answers}>
				{likely.filter(isMe).map((me) => (
					<span key={me.person} style={colorOf(me.color)}>
						<Pill disabled={action.pending} name="its-me" onPress={() => give(me)} tone="color">
							{t("itsMe")}
						</Pill>
					</span>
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
							{t("itsThem", one.name)}
						</Pill>
					))}
				<Pill name="someone-else" onPress={() => setPicking(true)} tone="soft">
					{t(likely.length === 0 ? "choose" : "someoneElse")}
				</Pill>
			</div>
			<ErrorLine text={action.error} />
			{picking ? (
				<WhosePicker
					correct={correct}
					family={family}
					onClose={() => setPicking(false)}
					owner={undefined}
					weighIn={weighIn}
				/>
			) : null}
		</>
	);
}
