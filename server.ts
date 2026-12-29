// The plugin on the server.
import { defineFacet } from "@earendil-works/pi-roam/v1";
import { serveToolSwitches } from "@earendil-works/pi-roam/v1/server/harness";
import { HEALTH_TOOLS, HealthSwitches, HealthToolsKind } from "./agents/tools-kind.ts";
import { serveFamily } from "./family/serve-family.ts";

export default defineFacet((host) => {
	serveFamily(host);
	serveToolSwitches(host, HealthToolsKind, HEALTH_TOOLS, HealthSwitches);
});
