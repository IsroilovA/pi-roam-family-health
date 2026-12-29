// What the reader's own page says besides: what they are asked, and who else has just stepped on.
import { type EpochMs, epochPlus } from "@earendil-works/pi-roam/v1";
import type { Family } from "../../people/page/family.ts";
import type { PersonId } from "../../people/person.ts";
import { useHasPassed } from "../../trend/page/use-now.ts";
import { possible } from "../../weigh-ins/matching.ts";
import { Asked } from "../../weigh-ins/page/asked.tsx";
import { SteppedOnBanner } from "../../weigh-ins/page/stepped-on-banner.tsx";
import { type KnownPerson, useKnown } from "../../weigh-ins/page/use-weights.ts";
import type { WeighIn } from "../../weigh-ins/weigh-in.ts";
import styles from "./person-page.module.css";

/** How long the banner says that somebody has stepped on. */
const BANNER_MS = 60_000;

type AskedProps = { readonly family: Family; readonly asked: readonly WeighIn[]; readonly now: EpochMs };

/** Only what could be the reader's. */
export function AskedOfMe({ family, asked, now }: AskedProps) {
	const known = useKnown(family);
	return (
		<Asked asked={asked.filter((one) => couldBeMe(one, family, known))} family={family} known={known} now={now} />
	);
}

type SteppedOnProps = {
	readonly family: Family;
	readonly latest: WeighIn | null;
	readonly onPerson: (person: PersonId) => void;
	readonly onFamily: () => void;
};

export function SomeoneElse({ family, latest, onPerson, onFamily }: SteppedOnProps) {
	const known = useKnown(family);
	const isOver = useHasPassed(latest === null ? undefined : epochPlus(latest.at, BANNER_MS));
	const owner = family.people.find(({ person }) => person === latest?.person);
	const isShown =
		known !== undefined && !isOver && latest !== null && owner !== family.me && !couldBeMe(latest, family, known);
	return (
		// There before anyone steps on, so a screen reader says who does.
		<div aria-live="polite" className={styles.news}>
			{isShown ? (
				<SteppedOnBanner
					key={latest.weighIn}
					onOpen={() => (owner === undefined ? onFamily() : onPerson(owner.person))}
					person={owner}
					weighIn={latest}
				/>
			) : null}
		</div>
	);
}

/** It is nobody's yet, and the reader is one of those it could be. */
const couldBeMe = ({ person, weight }: WeighIn, { me }: Family, known: readonly KnownPerson[] = []) =>
	person === null && possible(known, weight).some((one) => one.person === me?.person);
