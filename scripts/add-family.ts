// Gives a family made-up people with a history, for trying the plugin with one. Only for a Pi made for that, and while
// it is stopped:
//
//   node scripts/add-family.ts <the Pi's data folder> <the family's id> [--years]
//
// The id is the last part of the family's address. `--years`: five people twice a day for five years.
import { join } from "node:path";
import {
	BACKGROUND_CONTEXT as context,
	createHost,
	defineFacet,
	openStore,
	type PiRoamPrincipal,
	Server,
	sqliteBackend,
} from "@earendil-works/pi-roam/v1";
import { callerKey, openNodeSqliteDatabase } from "@earendil-works/pi-roam/v1/server";
import type { FamilyId } from "../family/family.ts";
import { serveFamilyStore } from "../family/store.ts";
import { healthPlugin } from "../plugin.ts";
import { addMade, FAMILY, YEARS } from "../test/made-family.ts";

const [folder, family, option] = process.argv.slice(2);
if (folder === undefined || family === undefined) {
	console.error("usage: node scripts/add-family.ts <the Pi's data folder> <the family's id> [--years]");
	process.exit(1);
}
const store = await openStore(
	sqliteBackend(await openNodeSqliteDatabase(join(folder, "server", "store.sqlite"))),
	context,
);
const host = createHost<PiRoamPrincipal>({
	address: Server(),
	principal: { kind: "server" },
	principalKey: callerKey,
	store,
	onError: (error) => console.error(error),
});
await host.load([{ name: healthPlugin.name, facet: defineFacet((host) => serveFamilyStore(host)) }], context);
// Cast: as typed. A wrong one shows nowhere, and does no harm.
const people = await addMade(host, family as FamilyId, option === "--years" ? YEARS : FAMILY);
console.log([...people.keys()].join(", "));
await host.close(context);
await store.close(context);
