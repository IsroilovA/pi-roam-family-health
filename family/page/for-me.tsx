// What the reader's own page says first: what they are asked, or else who has just stepped on.
import { type EpochMs, epochPlus } from "@earendil-works/pi-roam/v1";
import type { Family } from "../../people/page/family.ts";
import type { PersonId } from "../../people/person.ts";
import { useHasPassed } from "../../trend/page/use-now.ts";
import { possible } from "../../weigh-ins/matching.ts";
import { Asked } from "../../weigh-ins/page/asked.tsx";
import { SteppedOnBanner } from "../../weigh-ins/page/stepped-on-banner.tsx";
import { useKnown } from "../../weigh-ins/page/use-weights.ts";
import type { WeighIn } from "../../weigh-ins/weigh-in.ts";

/** How long the banner says that somebody has stepped on. */
const BANNER_MS = 60_000;

type Props = {
	readonly family: Family;
	readonly asked: readonly WeighIn[];
	readonly latest: WeighIn | null;
	readonly now: EpochMs;
	readonly onPerson: (person: PersonId) => void;
	readonly onFamily: () => void;
};

export function ForMe({ family, asked, latest, now, onPerson, onFamily }: Props) {
	const { me, people } = family;
	const known = useKnown(family);
	const couldBeMe = ({ weight }: WeighIn) => possible(known ?? [], weight).some(({ person }) => person === me?.person);
	const isOver = useHasPassed(latest === null ? undefined : epochPlus(latest.at, BANNER_MS));
	const isMine = latest?.person === me?.person || (latest?.person === null && couldBeMe(latest));
	const owner = people.find(({ person }) => person === latest?.person);
	return (
		<>
			<Asked asked={asked.filter(couldBeMe)} family={family} known={known} now={now} />
			{/* There before anyone steps on, so a screen reader says who does. */}
			<div aria-live="polite">
				{latest === null || known === undefined || isOver || isMine ? null : (
					<SteppedOnBanner
						key={latest.weighIn}
						onOpen={() => (owner === undefined ? onFamily() : onPerson(owner.person))}
						person={owner}
						weighIn={latest}
					/>
				)}
			</div>
		</>
	);
}
