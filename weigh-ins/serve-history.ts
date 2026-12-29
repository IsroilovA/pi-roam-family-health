// A person's weigh-ins over a range, on the server.
import { epochNow, type FacetHost, type PiRoamPrincipal } from "@earendil-works/pi-roam/v1";
import { admitReader } from "../family/may.ts";
import { FamilyStore } from "../family/store.ts";
import { FIRST_RANGE_NEEDS, firstRange, neededFrom } from "../trend/trend.ts";
import { History } from "./history.ts";

export function serveHistory(host: FacetHost<PiRoamPrincipal>): void {
	host.serve(
		History,
		({ family, person, range: asked }, _principal, _admitted, self) => {
			const { weighIns } = self.get(FamilyStore, {});
			// A page open for days is given a little more than it needs, never less.
			const opened = epochNow();
			const newest = self.liveQuery(weighIns.newestOf, { family, person }, { first: FIRST_RANGE_NEEDS });
			const range = self.derive([newest], ([{ rows }]) =>
				asked === "first"
					? firstRange(
							rows.map(({ at }) => at),
							opened,
						)
					: asked,
			);
			const needed = self.derive([range], ([now]) => ({ family, person, at: neededFrom(now, opened) }));
			const before = self.liveQuery(weighIns.before, needed, { first: 1 });
			const from = self.derive([needed, before], ([args, { rows }]) => ({ ...args, at: rows[0]?.at ?? args.at }));
			return { range, weighIns: self.list("weigh-ins", [[weighIns.since, from]]).value };
		},
		{ admit: admitReader },
	);
}
