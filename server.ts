// The plugin on the server.
import { defineFacet } from "@earendil-works/pi-roam/v1";
import { serveScale } from "./scale/serve-scale.ts";

export default defineFacet((host) => {
	serveScale(host);
});
