// A person's weigh-ins in the range shown, the latest first, a few at a time.
import { ChevronRightIcon, ChoiceRow, RowHeading, RowList, useMessages } from "@earendil-works/pi-roam/v1/web";
import { useState } from "react";
import { messages } from "../../messages.ts";
import type { Family } from "../../people/page/family.ts";
import type { Person } from "../../people/person.ts";
import { Pill } from "../../ui/pill.tsx";
import type { WeighIn, WeighInId } from "../weigh-in.ts";
import styles from "./list.module.css";
import { WeighInWindow } from "./weigh-in-window.tsx";

const FIRST = 8;
const MORE = 40;

type Props = {
	readonly family: Family;
	readonly person: Person;
	/** The oldest first. */
	readonly weighIns: readonly WeighIn[];
};

export function WeighInList({ family, person, weighIns }: Props) {
	const { t } = useMessages(messages);
	const [count, setCount] = useState(FIRST);
	const [open, setOpen] = useState<WeighInId>();
	const opened = weighIns.find(({ weighIn }) => weighIn === open);
	return (
		<>
			<RowHeading>{t("weighIns", weighIns.length)}</RowHeading>
			<RowList>
				{weighIns
					.slice(-count)
					.toReversed()
					.map(({ weighIn, at, weight, z50 }) => (
						<ChoiceRow
							data={{ "data-health-row": String(weight / 10) }}
							end={
								<>
									{z50 === null ? `${t("onlyWeight")} · ` : ""}
									<b className={styles.strong}>{t("kg", weight / 10)}</b>
									<ChevronRightIcon />
								</>
							}
							Icon={undefined}
							key={weighIn}
							name={
								<>
									{t("day", at)} <span className={styles.quiet}>{t("time", at)}</span>
								</>
							}
							onChoose={() => setOpen(weighIn)}
						/>
					))}
			</RowList>
			{weighIns.length <= count ? null : (
				<div className={styles.foot}>
					<Pill name="older" onPress={() => setCount(count + MORE)} tone="soft">
						{t("showOlder")}
					</Pill>
				</div>
			)}
			{opened === undefined ? null : (
				<WeighInWindow family={family} onClose={() => setOpen(undefined)} owner={person} weighIn={opened} />
			)}
		</>
	);
}
