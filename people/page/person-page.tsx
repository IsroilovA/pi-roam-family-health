// A person's page: the hero, what their body is made of, its values, and their weigh-ins, over one range. The same for the
// reader themselves and for anyone they open from the family.
import { SegmentedControl } from "@earendil-works/elanor-react";
import { type EpochMs, epochPlus } from "@earendil-works/pi-roam/v1";
import { ErrorLine, NotAvailable, useHeld, useMessages } from "@earendil-works/pi-roam/v1/web";
import { type ReactNode, useMemo, useState } from "react";
import { MadeOf } from "../../body/page/made-of.tsx";
import { ValueList } from "../../body/page/value-list.tsx";
import { type Body, bodyOf, buildOf } from "../../body/values.ts";
import { messages } from "../../messages.ts";
import { useHasPassed } from "../../trend/page/use-now.ts";
import { type Point, type Range, startOf } from "../../trend/trend.ts";
import { History } from "../../weigh-ins/history.ts";
import { weightPoint } from "../../weigh-ins/page/use-weights.ts";
import { WeighInList } from "../../weigh-ins/page/weigh-in-list.tsx";
import type { WeighIn } from "../../weigh-ins/weigh-in.ts";
import type { Person } from "../person.ts";
import { colorOf, colors } from "./face.tsx";
import type { Family } from "./family.ts";
import { Hero } from "./hero.tsx";
import styles from "./people.module.css";

/** How long the page stays alive after they stepped on. */
const LIVE_MS = 10 * 60_000;
/**
 * How long the second impedance may still come before a weigh-in counts as weight only. A guess: on the one real scale it
 * came about a second after the weight, and a board on a slow connection takes a little longer. Socks were never tried.
 */
const SECOND_IMPEDANCE_WAIT_MS = 6000;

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
	/** It is the reader's own: it may hint. */
	readonly isMine: boolean;
	readonly top: ReactNode;
	readonly above?: ReactNode;
};

const READ = ["range", "weighIns"] as const;

export function PersonPage(props: Props) {
	const { family, person } = props;
	const [asked, setAsked] = useState<Range | "first">("first");
	const hold = useHeld(
		History,
		{ workspace: family.workspace, family: family.id, person: person.person, range: asked },
		READ,
	);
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

function Page({ family, person, now, isMine, top, above, range, onRange, weighIns }: PageProps) {
	const { t } = useMessages(messages);
	const [read, setRead] = useState<Point>();
	const start = startOf(range, now);
	const inRange = useMemo(() => weighIns.filter(({ at }) => at >= start), [weighIns, start]);
	const points = useMemo(() => weighIns.map(weightPoint), [weighIns]);
	const bodies = useMemo(
		() => weighIns.flatMap((weighIn) => bodyOf(buildOf(person, weighIn.at), weighIn) ?? []),
		[weighIns, person],
	);
	const last = weighIns.at(-1);
	const body = bodies.at(-1);
	const lastBody = last !== undefined && body?.at === last.at ? body : undefined;
	const isLive = !useHasPassed(epochPlus(last?.at ?? now, last === undefined ? 0 : LIVE_MS));
	const isMeasured = useHasPassed(epochPlus(last?.at ?? now, SECOND_IMPEDANCE_WAIT_MS)) || lastBody !== undefined;
	return (
		<div className={colors} data-health-person-page={person.name}>
			<div style={colorOf(person.color)}>
				<Hero
					above={above}
					hint={isMine && isMeasured ? barefootHint(last, body, lastBody, t) : undefined}
					live={isLive && last !== undefined ? { body: lastBody } : undefined}
					now={now}
					onRead={setRead}
					person={person}
					points={points}
					range={range}
					read={read}
					top={top}
				/>
				{last === undefined ? null : (
					<div className={styles.below}>
						{points.length === 1 ? null : (
							<SegmentedControl.Root
								aria-label={t("range")}
								className={styles.ranges}
								// Cast: the items' values. Pressed again it stays.
								onValueChange={([value]) => value !== undefined && onRange(value as Range)}
								value={[range]}
							>
								{RANGES.map(({ range: value, label }) => (
									<SegmentedControl.Item data-health-range={value} key={value} value={value}>
										{t(label)}
									</SegmentedControl.Item>
								))}
							</SegmentedControl.Root>
						)}
						<div className={styles.columns}>
							<section>
								{body === undefined ? (
									<p className={styles.quiet}>{t("onlyWeightThen")}</p>
								) : (
									<>
										<MadeOf
											body={body}
											heading={lastBody === undefined ? t("madeOfThen", body.at) : t("madeOf")}
										/>
										<ValueList bodies={bodies} now={now} range={range} />
									</>
								)}
							</section>
							<section>
								<WeighInList family={family} key={range} person={person} weighIns={inRange} />
							</section>
						</div>
					</div>
				)}
			</div>
		</div>
	);
}

/** Said only where it helps: before the first weigh-in with body values, and after one in socks. */
function barefootHint(
	last: WeighIn | undefined,
	body: Body | undefined,
	lastBody: Body | undefined,
	t: (key: "barefootFirst" | "barefootNext") => string,
): string | undefined {
	if (last === undefined) return t("barefootFirst");
	if (lastBody !== undefined) return undefined;
	return t(body === undefined ? "barefootFirst" : "barefootNext");
}
