// Someone stepped on who could be several people, or none: whoever stands there says it with one press.
import { Button, Heading } from "@earendil-works/elanor-react";
import type { EpochMs } from "@earendil-works/pi-roam/v1";
import { ConfirmSheet, ErrorLine, useAction, useMessages } from "@earendil-works/pi-roam/v1/web";
import { useId, useState } from "react";
import { messages } from "../../messages.ts";
import { colorOf, Face } from "../../people/page/face.tsx";
import type { Correct, Family } from "../../people/page/family.ts";
import { NewPersonSheet } from "../../people/page/person-sheet.tsx";
import type { WeighIn } from "../weigh-in.ts";
import { useNearest } from "./use-weights.ts";
import styles from "./weigh-ins.module.css";
import { WeightNumber } from "./weight-number.tsx";

type Props = {
	readonly family: Family;
	readonly weighIn: WeighIn;
	/** How many more wait to be asked about. */
	readonly more: number;
	readonly now: EpochMs;
};

export function AskedCard({ family, weighIn, more, now }: Props) {
	const { t } = useMessages(messages);
	const title = useId();
	return (
		<section aria-labelledby={title} className={styles.card} data-asked="" data-miscale-asked={weighIn.weight / 10}>
			<WeightNumber kg={weighIn.weight / 10}>
				<span className={styles.quiet}>{t("when", weighIn.at, now)}</span>
			</WeightNumber>
			<div className={styles.more}>
				<Heading id={title} level={2} size={4}>
					{t("whose")}
				</Heading>
				{family.correct === undefined ? null : (
					<Answers correct={family.correct} family={family} more={more} weighIn={weighIn} />
				)}
			</div>
		</section>
	);
}

function Answers({ correct, family, weighIn, more }: Omit<Props, "now"> & { readonly correct: Correct }) {
	const { t } = useMessages(messages);
	const action = useAction(correct);
	const nearest = useNearest(family, weighIn.weight);
	const [open, setOpen] = useState<"someoneNew" | "nobodys">();
	const close = () => setOpen(undefined);
	const { weighIn: id } = weighIn;
	return (
		<>
			{nearest.length === 0 ? null : (
				<div className={styles.choices}>
					{nearest.map(({ person, last }) => (
						<button
							data-miscale-choice={person.name}
							disabled={action.pending}
							key={person.person}
							onClick={() =>
								void action.run((ctx) =>
									correct.giveWeighIn({ weighIn: id, was: null, person: person.person }, ctx),
								)
							}
							style={colorOf(person)}
							type="button"
						>
							<Face person={person} />
							<span>
								<b>{person.name}</b>
								<small className={styles.quiet}>
									{last === undefined ? t("firstTime") : t("last", t("kg", last / 10))}
								</small>
							</span>
						</button>
					))}
				</div>
			)}
			<ErrorLine text={action.error} />
			<div className={styles.others}>
				<Button
					data-miscale-someone-new=""
					hierarchy={nearest.length === 0 ? "secondary" : "tertiary"}
					onClick={() => setOpen("someoneNew")}
				>
					{t("someoneNew")}
				</Button>
				<Button data-miscale-nobodys="" hierarchy="tertiary" onClick={() => setOpen("nobodys")}>
					{t("nobodys")}
				</Button>
				{more === 0 ? null : <span className={styles.quiet}>{t("moreAsked", more)}</span>}
			</div>
			{open === "someoneNew" ? (
				<NewPersonSheet
					correct={correct}
					onAdded={(person, ctx) => correct.giveWeighIn({ weighIn: id, was: null, person }, ctx)}
					onClose={close}
				/>
			) : null}
			{open === "nobodys" ? (
				<ConfirmSheet
					act={t("delete")}
					onClose={close}
					onConfirm={(ctx) => correct.deleteWeighIn({ weighIn: id, was: null }, ctx)}
					text={t("nobodysText")}
					title={t("deleteWeighIn", t("kg", weighIn.weight / 10))}
				/>
			) : null}
		</>
	);
}
