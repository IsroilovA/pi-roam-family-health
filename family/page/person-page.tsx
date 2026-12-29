// A person's page: the weight card, what their body is made of, its values, and their weigh-ins, over one range. The same for the
// reader themselves and for anyone they open from the family.
import { type EpochMs, epochPlus } from "@earendil-works/pi-roam/v1";
import { ErrorLine, NotAvailable, RowHeading, useHeld, useMessages } from "@earendil-works/pi-roam/v1/web";
import { useMemo, useState } from "react";
import { barefootHint } from "../../body/barefoot.ts";
import { MadeOf } from "../../body/page/made-of.tsx";
import { BmiAlone, ValueList } from "../../body/page/value-list.tsx";
import { bodyOf, buildOf } from "../../body/values.ts";
import { bmiOf } from "../../body/xiaomi.ts";
import { messages } from "../../messages.ts";
import { colorOf, colors } from "../../people/page/face.tsx";
import type { Family } from "../../people/page/family.ts";
import { dayHere, type Person } from "../../people/person.ts";
import { useHasPassed } from "../../trend/page/use-now.ts";
import { type Range, startOf } from "../../trend/trend.ts";
import { Switch } from "../../ui/switch.tsx";
import { useKept } from "../../ui/use-kept.ts";
import { type AskedRange, History } from "../../weigh-ins/history.ts";
import { WeighInList } from "../../weigh-ins/page/weigh-in-list.tsx";
import { type WeighIn, weightPoint } from "../../weigh-ins/weigh-in.ts";
import styles from "./person-page.module.css";
import { WeightCard } from "./weight-card.tsx";

/** How long the page stays alive after they stepped on. */
const LIVE_MS = 10 * 60_000;
/**
 * How long the second impedance may still come before a weigh-in counts as weight only: on the real scale it came about a
 * second after the weight, and a board on a slow connection takes a little longer.
 */
const SECOND_IMPEDANCE_WAIT_MS = 6000;

type Props = {
	readonly family: Family;
	readonly person: Person;
	readonly now: EpochMs;
	/** It is the reader's own: it may hint. */
	readonly isMine: boolean;
	/** `undefined`: the reader may not change them. */
	readonly onEdit: (() => void) | undefined;
};

const READ = ["range", "weighIns"] as const;

export function PersonPage(props: Props) {
	const { family, person } = props;
	const [asked, setAsked] = useState<AskedRange>("first");
	const hold = useHeld(
		History,
		{ workspace: family.workspace, family: family.id, person: person.person, range: asked },
		READ,
	);
	// While another range loads, the one before stays.
	const shown = useKept(hold.kind === "loading" ? undefined : hold);
	switch (shown?.kind) {
		case undefined:
			return null;
		case "unavailable":
			return <NotAvailable />;
		case "failed":
			return <ErrorLine text={shown.error} />;
		case "ready": {
			const { range, weighIns } = shown.held.data;
			return <Page {...props} onRange={setAsked} range={range} weighIns={weighIns.rows} />;
		}
	}
}

type PageProps = Props & {
	readonly range: Range;
	readonly onRange: (range: Range) => void;
	/** The oldest first, from before the range on. */
	readonly weighIns: readonly WeighIn[];
};

function Page({ family, person, now, isMine, onEdit, range, onRange, weighIns }: PageProps) {
	const { t } = useMessages(messages);
	const start = startOf(range, now);
	const inRange = useMemo(() => weighIns.filter(({ at }) => at >= start), [weighIns, start]);
	const points = useMemo(() => weighIns.map(weightPoint), [weighIns]);
	const bodies = useMemo(
		() => weighIns.flatMap((weighIn) => bodyOf(buildOf(person, dayHere(weighIn.at)), weighIn) ?? []),
		[weighIns, person],
	);
	const bmis = useMemo(
		() => points.map(({ at, value }) => ({ at, value: bmiOf(value, person.heightCm) })),
		[points, person.heightCm],
	);
	const last = weighIns.at(-1)?.at;
	const body = bodies.at(-1);
	const hasLastBody = body !== undefined && body.at === last;
	const isLive = !useHasPassed(last && epochPlus(last, LIVE_MS));
	const isMeasured = useHasPassed(last && epochPlus(last, SECOND_IMPEDANCE_WAIT_MS));
	const isInSocks = isMeasured && !hasLastBody;
	const { heightCm } = person;
	const hint = isMine && isMeasured ? barefootHint(bodies, last) : undefined;
	return (
		<div className={colors} data-health-person-page={person.name}>
			<div style={colorOf(person.color)}>
				<WeightCard
					body={isLive && hasLastBody ? body : undefined}
					hint={hint && t(hint)}
					isLive={isLive}
					now={now}
					onEdit={onEdit}
					person={person}
					points={points}
					range={range}
				/>
				{last === undefined ? null : (
					<div className={styles.below}>
						{points.length === 1 ? null : (
							<div className={styles.ranges}>
								<Switch
									label={t("range")}
									name="range"
									onChange={onRange}
									options={[
										{ value: "month", label: t("rangeMonth") },
										{ value: "quarter", label: t("rangeQuarter") },
										{ value: "year", label: t("rangeYear") },
										{ value: "all", label: t("rangeAll") },
									]}
									value={range}
								/>
							</div>
						)}
						<div className={styles.columns}>
							{body === undefined && !isInSocks ? null : (
								<section>
									{isInSocks ? (
										<>
											<RowHeading>{t("bodyValues")}</RowHeading>
											<BmiAlone bmis={bmis} heightCm={heightCm} now={now} range={range} />
										</>
									) : null}
									{body === undefined ? null : (
										<>
											<RowHeading>{hasLastBody ? t("bodyValues") : t("bodyValuesThen", body.at)}</RowHeading>
											<MadeOf body={body} />
											<ValueList
												bmis={bmis}
												bodies={bodies}
												heightCm={heightCm}
												isWithoutBmi={isInSocks}
												now={now}
												range={range}
											/>
										</>
									)}
								</section>
							)}
							<section>
								<WeighInList family={family} key={range} weighIns={inRange} />
							</section>
						</div>
					</div>
				)}
			</div>
		</div>
	);
}
