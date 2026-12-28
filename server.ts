// The plugin on the server.
import { defineFacet } from "@earendil-works/pi-roam/v1";
import { serveFamily } from "./family/serve-family.ts";

export default defineFacet((host) => {
	serveFamily(host);
});
