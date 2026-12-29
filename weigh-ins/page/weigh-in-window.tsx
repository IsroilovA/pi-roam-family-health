// One weigh-in: whose it is, what it says of the body, and its end. Its weight can't be changed: a wrong one is deleted.
// Of one that is nobody's yet, a guest can see their body values here; what they enter is kept nowhere.
import { Button } from "@earendil-works/elanor-react";
import { ExpandMoreIcon, MonitoringIcon, RowSheet, useMessages } from "@earendil-works/pi-roam/v1/web";
import { useState } from "react";
import { MadeOf } from "../../body/page/made-of.tsx";
import { BmiGrid, ValueGrid } from "../../body/page/value-grid.tsx";
import { type Body, bodyOf, buildOf } from "../../body/values.ts";
import { bmiOf } from "../../body/xiaomi.ts";
import { messages } from "../../messages.ts";
import { AddPerson } from "../../people/page/add-person.tsx";
import { HeightWheel } from "../../people/page/details-fields.tsx";
import { colorOf, colors, useFace } from "../../people/page/face.tsx";
import type { Family } from "../../people/page/family.ts";
import { SexChoice } from "../../people/page/sex-choice.tsx";
import { bornOnAt, type Details, dayHere, GUEST_AGES, type Sex } from "../../people/person.ts";
import { Pill } from "../../ui/pill.tsx";
import { Wheel } from "../../ui/wheel.tsx";
import type { WeighIn } from "../weigh-in.ts";
import { DeleteWeighIn, WhosePicker } from "./whose-picker.tsx";
import styles from "./window.module.css";

type Props = {
	readonly family: Family;
	readonly weighIn: WeighIn;
	readonly onClose: () => void;
};

export function WeighInWindow({ family, weighIn, onClose }: Props) {
	const { t } = useMessages(messages);
	const owner = family.people.find(({ person }) => person === weighIn.person);
	const face = useFace(owner);
	const [open, setOpen] = useState<"whose" | "delete">();
	const [keeping, setKeeping] = useState<Details>();
	const { correct } = family;
	const close = () => setOpen(undefined);
	const name = owner?.name ?? t("nobodys");
	const body = owner && bodyOf(buildOf(owner, dayHere(weighIn.at)), weighIn);
	return (
		<>
			<RowSheet
				data={{ "data-health-weigh-in": "" }}
				Icon={face ?? MonitoringIcon}
				line={t("dayAndTime", weighIn.at)}
				onClose={onClose}
				title={t("kg", weighIn.weight / 10)}
			>
				{() => (
					<div className={`${colors} ${styles.window}`} style={colorOf(owner?.color)}>
						<div className={styles.facts}>
							{correct === undefined ? (
								<span>{name}</span>
							) : (
								<button
									aria-label={t("changeWhose", name)}
									data-health-change-whose=""
									onClick={() => setOpen("whose")}
									type="button"
								>
									{name}
									<ExpandMoreIcon />
								</button>
							)}
							{/* With body values it is one of them. */}
							{weighIn.pulse === null || body !== undefined ? null : <span>{t("bpm", weighIn.pulse)}</span>}
						</div>
						{owner === undefined ? (
							<Guest onKeep={correct && setKeeping} weighIn={weighIn} />
						) : body === undefined ? (
							<>
								<p>{t("onlyWeight")}</p>
								<BmiGrid bmi={bmiOf(weighIn.weight / 10, owner.heightCm)} />
							</>
						) : (
							<BodyValues body={body} />
						)}
						{correct === undefined ? null : (
							<div className={styles.end}>
								<Button
									data-health-delete=""
									hierarchy="secondary"
									onClick={() => setOpen("delete")}
									semantic="negative"
								>
									{t("delete")}
								</Button>
							</div>
						)}
					</div>
				)}
			</RowSheet>
			{open === "whose" && correct !== undefined ? (
				<WhosePicker correct={correct} family={family} onClose={close} onDone={onClose} weighIn={weighIn} />
			) : null}
			{open === "delete" && correct !== undefined ? (
				<DeleteWeighIn correct={correct} onClose={close} onDone={onClose} owner={owner} weighIn={weighIn} />
			) : null}
			{keeping !== undefined && correct !== undefined ? (
				<AddPerson
					correct={correct}
					details={keeping}
					family={family}
					onAdd={(person, ctx) =>
						correct.addPerson({ ...person, gets: { weighIn: weighIn.weighIn, was: null } }, ctx)
					}
					onAdded={onClose}
					onClose={() => setKeeping(undefined)}
				/>
			) : null}
		</>
	);
}

const BodyValues = ({ body }: { readonly body: Body }) => (
	<>
		<MadeOf body={body} />
		<ValueGrid body={body} />
	</>
);

type GuestProps = { readonly weighIn: WeighIn; readonly onKeep: ((details: Details) => void) | undefined };

function Guest({ weighIn, onKeep }: GuestProps) {
	const { t } = useMessages(messages);
	const [asks, setAsks] = useState(false);
	const [sex, setSex] = useState<Sex>();
	const [age, setAge] = useState(35);
	const [heightCm, setHeight] = useState(170);
	if (weighIn.z50 === null || weighIn.z250 === null) return <p>{t("needsBareFeet")}</p>;
	if (!asks)
		return (
			<Pill name="see-values" onPress={() => setAsks(true)} tone="soft">
				{t("seeBodyValues")}
			</Pill>
		);
	const body = sex && bodyOf({ sex, age, heightCm }, weighIn);
	return (
		<>
			<p>{t("notSaved")}</p>
			<SexChoice onChange={setSex} value={sex} />
			<div className={styles.wheels}>
				<div>
					<span>{t("age")}</span>
					<Wheel
						label={t("age")}
						max={GUEST_AGES.max}
						min={GUEST_AGES.min}
						name="age"
						onChange={setAge}
						text={(years) => t("years", years)}
						value={age}
					/>
				</div>
				<div>
					<span>{t("height")}</span>
					<HeightWheel onChange={setHeight} value={heightCm} />
				</div>
			</div>
			{body === undefined || sex === undefined ? null : (
				<>
					<BodyValues body={body} />
					{onKeep === undefined ? null : (
						<Pill
							name="keep"
							onPress={() => onKeep({ sex, heightCm, bornOn: bornOnAt(age, weighIn.at) })}
							tone="soft"
						>
							{t("keepAsNew")}
						</Pill>
					)}
				</>
			)}
		</>
	);
}
