// `history`: one person over time.
import { obj } from "@earendil-works/pi-roam/v1";
import { answered, defineTool } from "@earendil-works/pi-roam/v1/worker/harness";
import { type AtFamily, nameOf } from "./at-family.ts";
import { ASKED_HISTORY, HistoryAnswer, MOST_ROWS } from "./history.ts";

export const historyTool = (atFamily: AtFamily) =>
	defineTool({
		name: nameOf("history"),
		description: `One person's weigh-ins, or their weekly or monthly averages. At most ${MOST_ROWS} rows.`,
		parameters: obj(ASKED_HISTORY),
		structuredOutputSchema: HistoryAnswer,
		replay: "safe",
		execute: async (asked, _api, context) =>
			answered(await atFamily("history", (family, ctx) => family.history(asked, ctx), context)),
	});
