// The plugin in Pi's page.
import { defineFacet, Translations } from "@earendil-works/pi-roam/v1";
import { MonitoringIcon, thingPage } from "@earendil-works/pi-roam/v1/web";
import { homePart } from "@earendil-works/pi-roam/v1/web/home";
import { FamilyKind, FamilyView } from "./family/family.ts";
import { FAMILY_READ, FamilyScreen } from "./family/page/family-screen.tsx";
import { HealthTile } from "./family/page/home-tile.tsx";
import { FamilyRoute } from "./family/page/route.ts";
import { messages } from "./messages.ts";
import { healthPlugin } from "./plugin.ts";
import { ScaleSettings } from "./scale/page/setup.tsx";

export default defineFacet((_host, self) => {
	self.contribute(Translations, messages.translations);
	thingPage(self, FamilyKind, {
		title: messages.message("familyHealth"),
		icon: MonitoringIcon,
		views: [
			{
				id: FamilyView,
				title: messages.message("familyHealth"),
				area: "main",
				component: FamilyScreen,
				route: FamilyRoute,
				read: FAMILY_READ,
			},
		],
		settings: { component: ScaleSettings },
	});
	homePart(self, { slot: "tile", part: healthPlugin.id("tile"), component: HealthTile });
});
