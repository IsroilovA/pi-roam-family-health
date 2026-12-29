// `history`: one person over time.
import { obj } from "@earendil-works/pi-roam/v1";
import { answered, defineTool } from "@earendil-works/pi-roam/v1/worker/harness";
import { type AtFamily, nameOf } from "./at-family.ts";
import { ASKED_HISTORY, HistoryAnswer, MOST_ROWS } from "./history.ts";

export const historyTool = (atFamily: AtFamily) =>
	defineTool({
		name: nameOf("history"),
		description:
			"One person's weigh-ins, the oldest first: each, or the averages of weeks or months. At most " +
			`${MOST_ROWS} rows. A weight moves by a kilo from day to day: compare weeks or months, not two days.`,
		parameters: obj(ASKED_HISTORY),
		structuredOutputSchema: HistoryAnswer,
		replay: "safe",
		execute: async (asked, _api, context) =>
			answered(await atFamily("history", (family, ctx) => family.history(asked, ctx), context)),
	});
