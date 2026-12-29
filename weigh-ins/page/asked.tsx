// "Whose is it?", for those it could be: one press answers. Until then it stays as it is.
import type { EpochMs } from "@earendil-works/pi-roam/v1";
import { ChevronRightIcon, ErrorLine, useAction, useMessages } from "@earendil-works/pi-roam/v1/web";
import { useState } from "react";
import { messages } from "../../messages.ts";
import { Face } from "../../people/page/face.tsx";
import type { Correct, Family } from "../../people/page/family.ts";
import { Folding } from "../../ui/folding.tsx";
import { Pill } from "../../ui/pill.tsx";
import { possible } from "../matching.ts";
import type { WeighIn } from "../weigh-in.ts";
import styles from "./asked.module.css";
import type { KnownPerson } from "./use-weights.ts";
import { WeighInWindow } from "./weigh-in-window.tsx";
import { Weight } from "./weight.tsx";
import { WhosePicker } from "./whose-picker.tsx";

/** More names than this are quicker found among everyone. */
const NAMES = 3;

type Props = {
	readonly family: Family;
	readonly known: readonly KnownPerson[] | undefined;
	/** The latest first. */
	readonly asked: readonly WeighIn[];
	readonly now: EpochMs;
	/** The page it is on. */
	readonly on: string;
};

type Sheet = "window" | "whose";

/** The latest one's card, and what is opened from a card, which stays whatever comes in meanwhile. */
export function Asked({ family, known, asked, now, on }: Props) {
	const [opened, setOpened] = useState<{ readonly sheet: Sheet; readonly weighIn: WeighIn }>();
	const [first] = asked;
	const { correct } = family;
	// The rest of it may still come in.
	const weighIn = asked.find((one) => one.weighIn === opened?.weighIn.weighIn) ?? opened?.weighIn;
	const close = () => setOpened(undefined);
	return (
		<>
			<Folding on={on}>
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
	const kg = weighIn.weight / 10;
	return (
		<section aria-label={t("whose")} className={styles.card} data-health-asked={kg}>
			<div className={styles.what}>
				<Weight kg={kg} />
				<button
					aria-label={`${t("openWeighIn", kg)}, ${t("timeOrDay", weighIn.at, now)}`}
					className={styles.open}
					data-health-open-asked=""
					onClick={() => onOpen("window")}
					type="button"
				>
					{t("timeOrDay", weighIn.at, now)}
					<ChevronRightIcon />
				</button>
			</div>
			<div className={styles.question}>
				<h2>{t("whose")}</h2>
				{more === 0 ? null : <p>{t("moreAsked", more)}</p>}
			</div>
			{family.correct === undefined ? null : (
				<Answers
					correct={family.correct}
					family={family}
					known={known}
					onElse={() => onOpen("whose")}
					weighIn={weighIn}
				/>
			)}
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
		// With other answers it is another question.
		<div className={styles.answers} key={likely.map(({ person }) => person).join()}>
			{likely.filter(isMe).map((me) => (
				<Pill disabled={action.pending} key={me.person} name="its-me" onPress={() => give(me)} tone="color">
					{t("itsMe")}
				</Pill>
			))}
			{likely
				.filter((one) => !isMe(one))
				.slice(0, NAMES)
				.map((one) => (
					<Pill disabled={action.pending} key={one.person} name="its-them" onPress={() => give(one)} tone="soft">
						<Face color={one.color} name={one.name} size="small" />
						<span className={styles.name}>{t("itsThem", one.name)}</span>
					</Pill>
				))}
			<Pill name="someone-else" onPress={onElse} tone="soft">
				{t(likely.length === 0 ? "choose" : "someoneElse")}
			</Pill>
			<ErrorLine text={action.error} />
		</div>
	);
}
