// The plugin on a session's worker.
import { defineFacet } from "@earendil-works/pi-roam/v1";
import { familyTools } from "./agents/part.ts";

export default defineFacet((host, self) => {
	familyTools(host, self);
});
