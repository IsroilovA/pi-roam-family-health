// A person's weigh-ins over a range, on the server.
import {
	type Admission,
	type Admit,
	allow,
	constant,
	deny,
	epochNow,
	type FacetHost,
	type PiRoamPrincipal,
} from "@earendil-works/pi-roam/v1";
import { callerKey, Gives } from "@earendil-works/pi-roam/v1/server";
import { ScaleKind } from "../scale/scale.ts";
import { FIRST_RANGE_NEEDS, firstRange, neededFrom } from "../trend/trend.ts";
import { History } from "./history.ts";
import { FamilyStore } from "./store.ts";

export function serveHistory(host: FacetHost<PiRoamPrincipal>): void {
	host.serve(
		History,
		({ scale, person, range: asked }, _principal, _admitted, self) => {
			const store = self.get(FamilyStore, {});
			// A page open for days is given a little more than it needs, never less.
			const opened = epochNow();
			const newest = self.liveQuery(store.weighIns.newestOf, { scale, person }, { first: FIRST_RANGE_NEEDS });
			const range = self.derive([newest], ([{ rows }]) =>
				asked === "first"
					? firstRange(
							rows.map(({ weighIn }) => weighIn.at),
							opened,
						)
					: asked,
			);
			const needed = self.derive([range], ([now]) => ({ scale, person, at: neededFrom(now, opened) }));
			const before = self.liveQuery(store.weighIns.before, needed, { first: 1 });
			const from = self.derive([needed, before], ([args, { rows }]) => ({
				...args,
				at: rows[0]?.weighIn.at ?? args.at,
			}));
			return {
				range,
				weights: self.list("weights", [[store.weightsSince.of, from]]).value,
				weighIns: self.list("weigh-ins", [[store.weighInsSince.of, from]]).value,
			};
		},
		{ admit: reader },
	);
}

const READS: Admission<Record<string, never>> = allow({});
const READS_NOT: Admission<never> = deny("miscale: no access to this scale");

/** By the kind's own rule, which is where who may read is declared (`ScaleKind`'s tick `read`). */
const reader: Admit<typeof History, PiRoamPrincipal> = ({ workspace, scale }, principal, self) => {
	if (principal.kind !== "person") return constant(READS_NOT);
	const { answers } = self.get(Gives, { workspace, callerKey: callerKey(principal) });
	return self.derive([answers], ([given]) => {
		const answer = Object.hasOwn(given, scale) ? given[scale] : undefined;
		return answer?.kind === ScaleKind.name && answer.ticks.includes("read") ? READS : READS_NOT;
	});
};
