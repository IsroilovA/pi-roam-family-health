// The scale's time zone. Setting up took it from the browser; here it can be another.

import { matchesWords } from "@earendil-works/pi-roam/v1";
import type { Access } from "@earendil-works/pi-roam/v1/web";
import {
	CheckIcon,
	ChoiceRow,
	ErrorLine,
	RowList,
	SearchField,
	SheetFrame,
	useAction,
	useMessages,
	useSheet,
	useWatch,
	ValueRow,
} from "@earendil-works/pi-roam/v1/web";
import { useState } from "react";
import type { FamilyKind } from "../../family/family.ts";
import { messages } from "../../messages.ts";
import { cityOf } from "../time-zone.ts";

type Props = { readonly setUp: Access<typeof FamilyKind.contract, "setUp"> };

const SHEET = "time-zone";

export const browsersTimeZone = () => Intl.DateTimeFormat().resolvedOptions().timeZone;

export function TimeZone({ setUp }: Props) {
	const { t } = useMessages(messages);
	const timeZone = useWatch(setUp.timeZone);
	const sheet = useSheet();
	if (timeZone === undefined) return null;
	return (
		<>
			<RowList>
				<ValueRow
					data={{ "data-health-time-zone": timeZone }}
					label={t("timeZone")}
					onChoose={() => sheet.open(SHEET)}
					value={cityOf(timeZone)}
				/>
			</RowList>
			{sheet.isOpen(SHEET) ? <Picker current={timeZone} onClose={sheet.close} setUp={setUp} /> : null}
		</>
	);
}

/** The browser's own first, then the one there is, then all by city. */
const choices = (current: string) => [
	...new Set([
		browsersTimeZone(),
		current,
		...Intl.supportedValuesOf("timeZone").toSorted((a, b) => cityOf(a).localeCompare(cityOf(b))),
	]),
];

function Picker({ setUp, current, onClose }: Props & { readonly current: string; readonly onClose: () => void }) {
	const { t } = useMessages(messages);
	const action = useAction(setUp);
	const [query, setQuery] = useState("");
	const [all] = useState(() => choices(current).map((name) => ({ name, city: cityOf(name), offset: offsetOf(name) })));
	const choose = (timeZone: string) =>
		void action.run(async (ctx) => {
			await setUp.setTimeZone({ timeZone }, ctx);
			onClose();
		});
	return (
		<SheetFrame onClose={onClose} title={t("timeZone")}>
			<SearchField data={{ "data-health-city": "" }} onChange={setQuery} placeholder={t("city")} value={query} />
			<ErrorLine text={action.error} />
			<RowList>
				{all
					.filter(({ city }) => matchesWords(city, query))
					.map(({ name, city, offset }) => (
						<ChoiceRow
							current={name === current}
							data={{ "data-health-zone": name }}
							end={name === current ? <CheckIcon /> : offset}
							Icon={undefined}
							key={name}
							name={city}
							onChoose={() => choose(name)}
						/>
					))}
			</RowList>
		</SheetFrame>
	);
}

/** Now: `GMT+5`. */
const offsetOf = (timeZone: string) =>
	new Intl.DateTimeFormat("en", { timeZone, timeZoneName: "shortOffset" })
		.formatToParts()
		.find(({ type }) => type === "timeZoneName")?.value;
