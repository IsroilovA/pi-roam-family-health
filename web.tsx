// The plugin in Pi's page.
import { defineFacet, Translations } from "@earendil-works/pi-roam/v1";
import { MonitoringIcon, thingPage } from "@earendil-works/pi-roam/v1/web";
import { homePart } from "@earendil-works/pi-roam/v1/web/home";
import { messages } from "./messages.ts";
import { miscalePlugin } from "./plugin.ts";
import { ScaleTile } from "./scale/page/home-tile.tsx";
import { ScaleRoute } from "./scale/page/route.ts";
import { SCALE_READ, ScaleScreen } from "./scale/page/scale-screen.tsx";
import { ScaleSettings, SETTINGS_READ } from "./scale/page/scale-settings.tsx";
import { ScaleKind, ScaleView } from "./scale/scale.ts";

export default defineFacet((_host, self) => {
	self.contribute(Translations, messages.translations);
	thingPage(self, ScaleKind, {
		title: messages.message("scale"),
		icon: MonitoringIcon,
		views: [
			{
				id: ScaleView,
				title: messages.message("scale"),
				area: "main",
				component: ScaleScreen,
				route: ScaleRoute,
				read: SCALE_READ,
			},
		],
		settings: { component: ScaleSettings, read: SETTINGS_READ },
	});
	homePart(self, { slot: "tile", part: miscalePlugin.id("tile"), component: ScaleTile });
});
