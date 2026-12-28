// A person's page: their weight and where it is going, what their body is made of, and their weigh-ins. One range for all
// of it.
import { Heading, IconButton, SegmentedControl } from "@earendil-works/elanor-react";
import type { EpochMs } from "@earendil-works/pi-roam/v1";
import {
	ChevronLeftIcon,
	EditIcon,
	ErrorLine,
	NotAvailable,
	RowNote,
	useHeld,
	useMessages,
} from "@earendil-works/pi-roam/v1/web";
import { useMemo, useState } from "react";
import { MadeOf } from "../../body/page/made-of.tsx";
import { ValueList } from "../../body/page/value-list.tsx";
import { bodyOf } from "../../body/values.ts";
import { messages } from "../../messages.ts";
import { Chart } from "../../trend/page/chart.tsx";
import { useSentence } from "../../trend/page/use-sentence.ts";
import { sentenceOf } from "../../trend/sentence.ts";
import { type Point, type Range, startOf } from "../../trend/trend.ts";
import { History } from "../../weigh-ins/history.ts";
import { WEIGHT_LEAST, WEIGHT_STEADY, weightPoint } from "../../weigh-ins/page/use-weights.ts";
import { WeighInList } from "../../weigh-ins/page/weigh-in-list.tsx";
import { WeightNumber } from "../../weigh-ins/page/weight-number.tsx";
import type { WeighIn } from "../../weigh-ins/weigh-in.ts";
import type { Person } from "../person.ts";
import { colorOf, Face } from "./face.tsx";
import type { Family } from "./family.ts";
import styles from "./people.module.css";
import { PersonSheet } from "./person-sheet.tsx";

const RANGES = [
	{ range: "month", label: "rangeMonth" },
	{ range: "quarter", label: "rangeQuarter" },
	{ range: "year", label: "rangeYear" },
	{ range: "all", label: "rangeAll" },
] as const;

type Props = {
	readonly family: Family;
	readonly person: Person;
	readonly now: EpochMs;
	readonly onBack: () => void;
};

export function PersonScreen({ family, person, now, onBack }: Props) {
	const { t } = useMessages(messages);
	const [editing, setEditing] = useState(false);
	const { correct } = family;
	return (
		<div data-miscale-person-screen={person.name} style={colorOf(person)}>
			<div className={styles.top}>
				<button className={styles.back} data-miscale-back="" onClick={onBack} type="button">
					<ChevronLeftIcon />
					{t("family")}
				</button>
				{correct === undefined ? null : (
					<IconButton
						aria-label={t("changePerson", person.name)}
						data-miscale-edit-person=""
						hierarchy="tertiary"
						onClick={() => setEditing(true)}
					>
						<EditIcon />
					</IconButton>
				)}
			</div>
			<HistoryOf family={family} now={now} person={person} />
			{editing && correct !== undefined ? (
				<PersonSheet correct={correct} onClose={() => setEditing(false)} person={person} />
			) : null}
		</div>
	);
}

const READ = ["range", "weighIns"] as const;

function HistoryOf({ family, person, now }: Omit<Props, "onBack">) {
	const { workspace, scale } = family;
	const [asked, setAsked] = useState<Range | "first">("first");
	const hold = useHeld(History, { workspace, scale, person: person.person, range: asked }, READ);
	// While another range loads, the one before stays: a page that empties for a moment flickers.
	const [shown, setShown] = useState(hold);
	if (hold.kind !== "loading" && hold !== shown) setShown(hold);
	switch (shown.kind) {
		case "loading":
			return null;
		case "unavailable":
			return <NotAvailable />;
		case "failed":
			return <ErrorLine text={shown.error} />;
		case "ready": {
			const { range, weighIns } = shown.held.data;
			return (
				<Columns
					family={family}
					now={now}
					onRange={setAsked}
					person={person}
					range={range}
					weighIns={weighIns.rows}
				/>
			);
		}
	}
}

type ColumnsProps = Omit<Props, "onBack"> & {
	readonly range: Range;
	readonly onRange: (range: Range) => void;
	/** The oldest first, from before the range on. */
	readonly weighIns: readonly WeighIn[];
};

function Columns({ family, person, now, range, onRange, weighIns }: ColumnsProps) {
	const { t } = useMessages(messages);
	const start = startOf(range, now);
	const inRange = useMemo(() => weighIns.filter(({ at }) => at >= start), [weighIns, start]);
	const bodies = useMemo(() => weighIns.flatMap((weighIn) => bodyOf(person, weighIn) ?? []), [weighIns, person]);
	const last = weighIns.at(-1);
	const body = bodies.at(-1);
	return (
		<div className={styles.columns}>
			<section className={styles.now}>
				<header>
					<Face person={person} />
					<Heading level={1} size={4}>
						{person.name}
					</Heading>
				</header>
				{last === undefined ? (
					<p className={styles.quiet}>{t("notYet")}</p>
				) : (
					<Weight last={last} now={now} onRange={onRange} person={person} range={range} weighIns={weighIns} />
				)}
			</section>
			{last === undefined ? null : (
				<>
					<section className={styles.body}>
						{body === undefined ? (
							<RowNote>{t("weightOnlySoFar")}</RowNote>
						) : (
							<>
								<MadeOf body={body} isLatest={body.at === last.at} />
								<ValueList bodies={bodies} now={now} range={range} />
							</>
						)}
					</section>
					<section className={styles.weighIns}>
						<WeighInList family={family} key={range} person={person} weighIns={inRange} />
					</section>
				</>
			)}
		</div>
	);
}

function Weight({
	person,
	now,
	range,
	onRange,
	weighIns,
	last,
}: Omit<ColumnsProps, "family"> & { readonly last: WeighIn }) {
	const { t } = useMessages(messages);
	const sentence = useSentence();
	const [read, setRead] = useState<Point>();
	const points = useMemo(() => weighIns.map(weightPoint), [weighIns]);
	const kg = (value: number) => t("kg", value);
	const result = sentenceOf(points, range, WEIGHT_STEADY, now);
	const said = sentence(result, kg);
	const isFirst = result.kind === "first";
	return (
		<>
			<WeightNumber kg={read?.value ?? last.weight / 10}>
				{read === undefined ? (
					<span>
						{said} <span className={styles.quiet}>· {t("when", last.at, now)}</span>
					</span>
				) : (
					<span>{t("dayAndTime", read.at)}</span>
				)}
			</WeightNumber>
			<Chart
				height={isFirst ? 72 : 210}
				label={t("chartOf", t("weightOf", person.name), said)}
				least={WEIGHT_LEAST}
				now={now}
				onRead={setRead}
				points={points}
				range={range}
				read={read}
				unit={kg}
			/>
			{isFirst ? (
				<p className={styles.quiet}>{t("startsHere")}</p>
			) : (
				<SegmentedControl.Root
					aria-label={t("range")}
					className={styles.ranges}
					density="compact"
					// Cast: the items' values. Pressed again it stays.
					onValueChange={([value]) => value !== undefined && onRange(value as Range)}
					value={[range]}
				>
					{RANGES.map(({ range: value, label }) => (
						<SegmentedControl.Item data-miscale-range={value} key={value} value={value}>
							{t(label)}
						</SegmentedControl.Item>
					))}
				</SegmentedControl.Root>
			)}
		</>
	);
}
