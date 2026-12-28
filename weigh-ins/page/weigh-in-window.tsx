// One weigh-in: whose it is, what it says of the body, and its end. Its weight can't be changed: a wrong one is deleted.
// Of one that is nobody's yet, a guest can see their body values here; what they enter is kept nowhere.
import { SegmentedControl } from "@earendil-works/elanor-react";
import { ExpandMoreIcon, MonitoringIcon, RowSheet, useMessages } from "@earendil-works/pi-roam/v1/web";
import { useState } from "react";
import { MadeOf } from "../../body/page/made-of.tsx";
import { ValueGrid } from "../../body/page/value-grid.tsx";
import { bodyOf, buildOf } from "../../body/values.ts";
import { messages } from "../../messages.ts";
import { AddPerson } from "../../people/page/add-person.tsx";
import { HeightWheel } from "../../people/page/details-fields.tsx";
import { colorOf, colors, Face, useFace } from "../../people/page/face.tsx";
import type { Family } from "../../people/page/family.ts";
import type { Details, Person, Sex } from "../../people/person.ts";
import { Pill } from "../../ui/pill.tsx";
import { Wheel } from "../../ui/wheel.tsx";
import type { WeighIn } from "../weigh-in.ts";
import { DeleteWeighIn, WhosePicker } from "./whose-picker.tsx";
import styles from "./window.module.css";

type Props = {
	readonly family: Family;
	readonly weighIn: WeighIn;
	/** `undefined`: nobody's yet. */
	readonly owner: Person | undefined;
	readonly onClose: () => void;
};

export function WeighInWindow({ family, weighIn, owner, onClose }: Props) {
	const { t } = useMessages(messages);
	const face = useFace(owner ?? { name: "?", color: 1 });
	const [open, setOpen] = useState<"whose" | "delete">();
	const [keeping, setKeeping] = useState<Details>();
	const { correct } = family;
	const close = () => setOpen(undefined);
	const name = owner?.name ?? t("nobodys");
	const body = owner && bodyOf(buildOf(owner, weighIn.at), weighIn);
	return (
		<>
			<RowSheet
				data={{ "data-health-weigh-in": "" }}
				Icon={owner === undefined ? MonitoringIcon : face}
				line={t("dayAndTime", weighIn.at)}
				onClose={onClose}
				title={t("kg", weighIn.weight / 10)}
			>
				{() => (
					<div className={`${colors} ${styles.window}`} style={colorOf(owner?.color ?? 1)}>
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
									{owner === undefined ? null : <Face color={owner.color} name={owner.name} size="small" />}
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
							<p>{t("onlyWeight")}</p>
						) : (
							<>
								<MadeOf body={body} heading={undefined} />
								<ValueGrid body={body} />
							</>
						)}
						{correct === undefined ? null : (
							<div className={styles.end}>
								<Pill name="delete" onPress={() => setOpen("delete")} tone="quiet">
									{t("delete")}
								</Pill>
							</div>
						)}
					</div>
				)}
			</RowSheet>
			{open === "whose" && correct !== undefined ? (
				<WhosePicker correct={correct} family={family} onClose={close} owner={owner} weighIn={weighIn} />
			) : null}
			{open === "delete" && correct !== undefined ? (
				<DeleteWeighIn correct={correct} onClose={close} owner={owner} weighIn={weighIn} />
			) : null}
			{keeping !== undefined && correct !== undefined ? (
				<AddPerson
					correct={correct}
					details={keeping}
					family={family}
					onAdded={(person, ctx) => correct.giveWeighIn({ weighIn: weighIn.weighIn, was: null, person }, ctx)}
					onClose={onClose}
				/>
			) : null}
		</>
	);
}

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
			<SegmentedControl.Root
				aria-label={t("sex")}
				className={styles.sexes}
				// Cast: the items' values.
				onValueChange={([value]) => value !== undefined && setSex(value as Sex)}
				value={sex === undefined ? [] : [sex]}
			>
				<SegmentedControl.Item data-health-sex="female" value="female">
					{t("female")}
				</SegmentedControl.Item>
				<SegmentedControl.Item data-health-sex="male" value="male">
					{t("male")}
				</SegmentedControl.Item>
			</SegmentedControl.Root>
			<div className={styles.wheels}>
				<div>
					<span>{t("age")}</span>
					<Wheel
						label={t("age")}
						max={100}
						min={1}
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
					<MadeOf body={body} heading={undefined} />
					<ValueGrid body={body} />
					{onKeep === undefined ? null : (
						<Pill
							name="keep"
							onPress={() => onKeep({ sex, heightCm, bornOn: bornYearsBefore(weighIn.at, age) })}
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

/** A birth date that makes someone `age` on that day: near enough to start from. */
function bornYearsBefore(at: number, age: number): string {
	const day = new Date(at);
	return `${day.getFullYear() - age}-${String(day.getMonth() + 1).padStart(2, "0")}-${String(Math.min(28, day.getDate())).padStart(2, "0")}`;
}
