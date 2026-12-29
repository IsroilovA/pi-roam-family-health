// A person's page: the hero, what their body is made of, its values, and their weigh-ins, over one range. The same for the
// reader themselves and for anyone they open from the family.
import { type EpochMs, epochPlus } from "@earendil-works/pi-roam/v1";
import { ErrorLine, NotAvailable, RowHeading, useHeld, useMessages } from "@earendil-works/pi-roam/v1/web";
import { type ReactNode, useMemo, useState } from "react";
import { barefootHint } from "../../body/barefoot.ts";
import { MadeOf } from "../../body/page/made-of.tsx";
import { ValueList } from "../../body/page/value-list.tsx";
import { bodyOf, buildOf } from "../../body/values.ts";
import { messages } from "../../messages.ts";
import { colorOf, colors } from "../../people/page/face.tsx";
import type { Family } from "../../people/page/family.ts";
import type { Person } from "../../people/person.ts";
import { useHasPassed } from "../../trend/page/use-now.ts";
import { type Range, startOf } from "../../trend/trend.ts";
import { Choice } from "../../ui/choice.tsx";
import { type AskedRange, History } from "../../weigh-ins/history.ts";
import { WeighInList } from "../../weigh-ins/page/weigh-in-list.tsx";
import { type WeighIn, weightPoint } from "../../weigh-ins/weigh-in.ts";
import { Hero } from "./hero.tsx";
import styles from "./person-page.module.css";

/** How long the page stays alive after they stepped on. */
const LIVE_MS = 10 * 60_000;
/**
 * How long the second impedance may still come before a weigh-in counts as weight only. A guess: on the one real scale it
 * came about a second after the weight, and a board on a slow connection takes a little longer. Socks were never tried.
 */
const SECOND_IMPEDANCE_WAIT_MS = 6000;

type Props = {
	readonly family: Family;
	readonly person: Person;
	readonly now: EpochMs;
	/** It is the reader's own: it may hint. */
	readonly isMine: boolean;
	readonly top: ReactNode;
	/** What has to be said before anything else. */
	readonly above?: ReactNode;
	/** What has just happened, under the sentence. */
	readonly news?: ReactNode;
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

function Page({ family, person, now, isMine, top, above, news, range, onRange, weighIns }: PageProps) {
	const { t } = useMessages(messages);
	const start = startOf(range, now);
	const inRange = useMemo(() => weighIns.filter(({ at }) => at >= start), [weighIns, start]);
	const points = useMemo(() => weighIns.map(weightPoint), [weighIns]);
	const bodies = useMemo(
		() => weighIns.flatMap((weighIn) => bodyOf(buildOf(person, weighIn.at), weighIn) ?? []),
		[weighIns, person],
	);
	const last = weighIns.at(-1)?.at;
	const body = bodies.at(-1);
	const hasLastBody = body !== undefined && body.at === last;
	const isLive = !useHasPassed(last && epochPlus(last, LIVE_MS));
	const isMeasured = useHasPassed(last && epochPlus(last, SECOND_IMPEDANCE_WAIT_MS));
	const hint = isMine && isMeasured ? barefootHint(bodies, last) : undefined;
	return (
		<div className={colors} data-health-person-page={person.name}>
			<div style={colorOf(person.color)}>
				<Hero
					above={above}
					body={isLive && hasLastBody ? body : undefined}
					hint={hint && t(hint)}
					isLive={isLive}
					news={news}
					now={now}
					person={person}
					points={points}
					range={range}
					top={top}
				/>
				{last === undefined ? null : (
					<div className={styles.below}>
						{points.length === 1 ? null : (
							<div className={styles.ranges}>
								<Choice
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
							<section>
								{body === undefined ? (
									<p className={styles.quiet}>{t("onlyWeightThen")}</p>
								) : (
									<>
										<RowHeading>{hasLastBody ? t("bodyValues") : t("bodyValuesThen", body.at)}</RowHeading>
										<MadeOf body={body} />
										<ValueList bodies={bodies} now={now} range={range} />
									</>
								)}
							</section>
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
