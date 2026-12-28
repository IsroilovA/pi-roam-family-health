// The scale's view: the weigh-in as it comes in, the body values it gives, and what was heard.
import { Heading, Link, Stack, Text } from "@earendil-works/elanor-react";
import {
	InputRow,
	PickRow,
	RowHeading,
	RowList,
	RowNote,
	type ThingViewProps,
	useLinks,
	useMessages,
	usePageSlot,
	ValueRow,
} from "@earendil-works/pi-roam/v1/web";
import { messages } from "../../messages.ts";
import type { ScaleId, ScaleKind, WeighIn } from "../scale.ts";
import { BodyValueRows } from "./body-values.tsx";
import { Heard } from "./heard.tsx";
import { type Entered, PersonEntered } from "./person.ts";
import { ProblemNotice } from "./problem-notice.tsx";
import styles from "./scale.module.css";

export const SCALE_READ = ["live", "hasKey", "hasBoardSecret"] as const;

export function ScaleScreen({ workspace, thing, held }: ThingViewProps<typeof ScaleKind, typeof SCALE_READ>) {
	const { live, hasKey, hasBoardSecret } = held.data;
	const links = useLinks();
	if (live === null) return null;
	return (
		<Stack align="stretch" className={styles.view} gap="large">
			<ProblemNotice packets={live.packets} settingsOf={{ workspace, thing }} />
			<div className={styles.columns}>
				<Stack align="stretch" gap="large">
					{live.weighIn !== null ? (
						<WeighInNow weighIn={live.weighIn} />
					) : hasKey && hasBoardSecret ? (
						<StepOn />
					) : (
						<SetUp settings={links.href({ kind: "thing", workspace, thing }, { kind: "settings" })} />
					)}
					<Person scale={thing} />
				</Stack>
				<BodyValueRows scale={thing} weighIn={live.weighIn} />
			</div>
			<Heard live={live} />
		</Stack>
	);
}

function SetUp({ settings }: { readonly settings: string }) {
	const { t } = useMessages(messages);
	return (
		<Stack gap="xxSmall">
			<Heading level={2}>{t("notSetUp")}</Heading>
			<Text className={styles.quiet}>{t("needsSetUp")}</Text>
			<Link data-miscale-set-up="" href={settings}>
				{t("openSettings")}
			</Link>
		</Stack>
	);
}

function StepOn() {
	const { t } = useMessages(messages);
	return (
		<Stack gap="xxSmall">
			<Heading level={2}>{t("nothingYet")}</Heading>
			<Text className={styles.quiet}>{t("barefoot")}</Text>
		</Stack>
	);
}

function WeighInNow({ weighIn }: { readonly weighIn: WeighIn }) {
	const { t } = useMessages(messages);
	const { weightKg, heardAt, pulse, z50, z250 } = weighIn;
	const none = t("notMeasured");
	return (
		<Stack align="stretch" gap="small">
			<div aria-live="polite">
				<Heading className={styles.weight} data-miscale-weight={weightKg} level={2} size={1}>
					{t("kg", weightKg)}
				</Heading>
				<Text className={styles.quiet}>{t("heardAt", heardAt)}</Text>
			</div>
			<RowList>
				<ValueRow label={t("pulse")} value={pulse === null ? none : t("bpm", pulse)} />
				<ValueRow label={t("z50")} value={z50 === null ? none : t("ohm", z50)} />
				<ValueRow label={t("z250")} value={z250 === null ? none : t("ohm", z250)} />
			</RowList>
		</Stack>
	);
}

function Person({ scale }: { readonly scale: ScaleId }) {
	const { t } = useMessages(messages);
	const [entered, setEntered] = usePageSlot(PersonEntered, scale);
	const change = (changed: Partial<Entered>) => setEntered((before) => ({ ...before, ...changed }));
	return (
		<Stack align="stretch" gap="xxSmall">
			<RowHeading>{t("you")}</RowHeading>
			<RowList>
				<InputRow
					data={{ "data-miscale-height": "" }}
					label={t("height")}
					onChange={(height) => change({ height })}
					value={entered.height}
				/>
				<InputRow
					data={{ "data-miscale-age": "" }}
					label={t("age")}
					onChange={(age) => change({ age })}
					value={entered.age}
				/>
				<PickRow
					data={{ "data-miscale-sex": "" }}
					label={t("sex")}
					onPick={(sex) => change({ sex })}
					options={[
						{ value: "female", label: t("female") },
						{ value: "male", label: t("male") },
					]}
					placeholder={t("choose")}
					value={entered.sex}
				/>
			</RowList>
			<RowNote>{t("youNote")}</RowNote>
		</Stack>
	);
}
