// The plugin in Pi's page.
import { defineFacet, Translations } from "@earendil-works/pi-roam/v1";
import { appView, CheckRow, thingPage } from "@earendil-works/pi-roam/v1/web";
import { switchesPage } from "@earendil-works/pi-roam/v1/web/harness";
import { homePart } from "@earendil-works/pi-roam/v1/web/home";
import { HEALTH_TOOLS, HealthToolsKind } from "./agents/tools-kind.ts";
import { FamilyKind, FamilyView, HealthApp } from "./family/family.ts";
import { AppRoute } from "./family/page/app-route.ts";
import { FAMILY_READ, FamilyScreen } from "./family/page/family-screen.tsx";
import { HealthAppView } from "./family/page/health-app.tsx";
import { HealthTile } from "./family/page/home-tile.tsx";
import { FamilyRoute } from "./family/page/route.ts";
import { messages } from "./messages.ts";
import { healthPlugin } from "./plugin.ts";
import { ScaleSettings } from "./scale/page/setup.tsx";
import { HealthLogo } from "./ui/logo.tsx";

export default defineFacet((_host, self) => {
	self.contribute(Translations, messages.translations);
	thingPage(self, FamilyKind, {
		title: messages.message("familyHealth"),
		icon: HealthLogo,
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
	appView(self, {
		id: HealthApp,
		title: messages.message("health"),
		icon: HealthLogo,
		component: HealthAppView,
		route: AppRoute,
		settingsPiece: "settings",
	});
	switchesPage(self, HealthToolsKind, {
		title: messages.message("familyHealth"),
		icon: HealthLogo,
		makeRow: CheckRow,
		note: messages.message("agentsNote"),
		hiddenLine: messages.message("agentsHidden"),
		switches: HEALTH_TOOLS,
		labels: {
			family: { label: messages.message("agentsFamily") },
			history: { label: messages.message("agentsHistory") },
			estimate: { label: messages.message("agentsEstimate") },
			give: { label: messages.message("agentsGive") },
			delete: { label: messages.message("agentsDelete") },
		},
	});
	homePart(self, { slot: "tile", part: healthPlugin.id("tile"), component: HealthTile });
});
