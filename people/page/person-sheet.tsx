// The form for a person: someone new, or one who is there, changed or removed.
import { Button, Form, SegmentedControl } from "@earendil-works/elanor-react";
import type { Context } from "@earendil-works/pi-roam/v1";
import {
	ConfirmSheet,
	EditIcon,
	ErrorLine,
	InputRow,
	PersonAddIcon,
	RowList,
	RowSheet,
	useAction,
	useMessages,
	ValueRow,
} from "@earendil-works/pi-roam/v1/web";
import { type ComponentType, useId, useState } from "react";
import { messages } from "../../messages.ts";
import type { NewPerson, Person, PersonChange, PersonId, Sex } from "../person.ts";
import type { Correct } from "./family.ts";
import styles from "./people.module.css";

/** Someone new. `onAdded`: what else is done with them, before the sheet closes. */
export function NewPersonSheet({
	correct,
	onAdded,
	onClose,
}: {
	readonly correct: Correct;
	readonly onAdded?: (person: PersonId, ctx: Context) => Promise<unknown>;
	readonly onClose: () => void;
}) {
	const { t } = useMessages(messages);
	return (
		<PersonForm
			correct={correct}
			Icon={PersonAddIcon}
			onClose={onClose}
			onSave={async (fields, ctx) => {
				const person = await correct.addPerson(fields, ctx);
				await onAdded?.(person, ctx);
			}}
			title={t("addPerson")}
		/>
	);
}

export function PersonSheet({
	correct,
	person,
	onClose,
}: {
	readonly correct: Correct;
	readonly person: Person;
	readonly onClose: () => void;
}) {
	const { t } = useMessages(messages);
	const [removing, setRemoving] = useState(false);
	/** As they were when the form opened: only what differs from that is changed. */
	const [before] = useState(person);
	return (
		<>
			<PersonForm
				correct={correct}
				Icon={EditIcon}
				onClose={onClose}
				onRemove={() => setRemoving(true)}
				onSave={async (fields, ctx) => {
					const change = differences(before, fields);
					if (Object.keys(change).length > 0) await correct.changePerson({ person: person.person, change }, ctx);
				}}
				person={person}
				title={person.name}
			/>
			{removing ? (
				<ConfirmSheet
					act={t("remove")}
					onClose={() => setRemoving(false)}
					onConfirm={(ctx) => correct.removePerson({ person: person.person }, ctx)}
					text={t("removePersonText")}
					title={t("removePerson", person.name)}
				/>
			) : null}
		</>
	);
}

const differences = (before: NewPerson, { name, sex, bornOn, heightCm }: NewPerson): PersonChange => ({
	...(name === before.name ? {} : { name }),
	...(sex === before.sex ? {} : { sex }),
	...(bornOn === before.bornOn ? {} : { bornOn }),
	...(heightCm === before.heightCm ? {} : { heightCm }),
});

type FormProps = {
	readonly correct: Correct;
	readonly Icon: ComponentType;
	readonly title: string;
	readonly person?: Person;
	readonly onSave: (fields: NewPerson, ctx: Context) => Promise<void>;
	readonly onRemove?: () => void;
	readonly onClose: () => void;
};

function PersonForm({ correct, Icon, title, person, onSave, onRemove, onClose }: FormProps) {
	const { t } = useMessages(messages);
	const action = useAction(correct);
	const [name, setName] = useState(person?.name ?? "");
	const [sex, setSex] = useState<Sex | undefined>(person?.sex);
	const [bornOn, setBornOn] = useState(person?.bornOn ?? "");
	const [height, setHeight] = useState(person === undefined ? "" : String(person.heightCm));
	const bornOnField = useId();
	const fields = fieldsOf(name, sex, bornOn, height);
	const save = (close: () => void) => {
		if (fields === undefined) return;
		void action.run(async (ctx) => {
			await onSave(fields, ctx);
			close();
		});
	};
	return (
		<RowSheet
			data={{ "data-miscale-person-form": "" }}
			Icon={Icon}
			line={t("whatFor")}
			onClose={onClose}
			title={title}
		>
			{({ close }) => (
				<Form aria-label={title} className={styles.form} onFormSubmit={() => save(close)}>
					<RowList>
						<InputRow data={{ "data-miscale-name": "" }} label={t("name")} onChange={setName} value={name} />
						<ValueRow
							control={
								<SegmentedControl.Root
									aria-label={t("sex")}
									// Cast: the items' values.
									onValueChange={([value]) => value !== undefined && setSex(value as Sex)}
									value={sex === undefined ? [] : [sex]}
								>
									<SegmentedControl.Item data-miscale-sex="female" value="female">
										{t("female")}
									</SegmentedControl.Item>
									<SegmentedControl.Item data-miscale-sex="male" value="male">
										{t("male")}
									</SegmentedControl.Item>
								</SegmentedControl.Root>
							}
							label={t("sex")}
						/>
						<ValueRow
							control={
								<input
									className={styles.date}
									data-miscale-born-on=""
									id={bornOnField}
									onChange={(event) => setBornOn(event.currentTarget.value)}
									type="date"
									value={bornOn}
								/>
							}
							label={<label htmlFor={bornOnField}>{t("bornOn")}</label>}
						/>
						<InputRow
							data={{ "data-miscale-height": "" }}
							label={t("heightCm")}
							onChange={setHeight}
							value={height}
						/>
					</RowList>
					<ErrorLine text={action.error} />
					<div className={styles.buttons}>
						{onRemove === undefined ? (
							<span />
						) : (
							<Button
								data-miscale-remove-person=""
								hierarchy="tertiary"
								onClick={onRemove}
								semantic="negative"
								type="button"
							>
								{t("removeStart")}
							</Button>
						)}
						<Button
							data-miscale-save-person=""
							disabled={fields === undefined}
							pending={action.pending}
							type="submit"
						>
							{t("save")}
						</Button>
					</div>
				</Form>
			)}
		</RowSheet>
	);
}

/** `undefined` until all of it is there and possible. */
function fieldsOf(name: string, sex: Sex | undefined, bornOn: string, height: string): NewPerson | undefined {
	const heightCm = Number(height.trim().replace(",", "."));
	if (name.trim() === "" || sex === undefined || bornOn === "") return undefined;
	if (new Date(bornOn).getTime() > Date.now() || !(heightCm >= 50 && heightCm <= 250)) return undefined;
	return { name: name.trim(), sex, bornOn, heightCm };
}
