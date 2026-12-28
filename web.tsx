// The plugin in Pi's page.
import { defineFacet, Translations } from "@earendil-works/pi-roam/v1";
import { MonitoringIcon, thingPage } from "@earendil-works/pi-roam/v1/web";
import { messages } from "./messages.ts";
import { ScaleSettings, SETTINGS_READ } from "./scale/page/scale-settings.tsx";
import { SCALE_READ, ScaleScreen } from "./scale/page/scale-view.tsx";
import { ScaleKind, ScaleView } from "./scale/scale.ts";

export default defineFacet((_host, self) => {
	self.contribute(Translations, messages.translations);
	thingPage(self, ScaleKind, {
		title: messages.message("scale"),
		icon: MonitoringIcon,
		views: [
			{ id: ScaleView, title: messages.message("scale"), area: "main", component: ScaleScreen, read: SCALE_READ },
		],
		settings: { component: ScaleSettings, read: SETTINGS_READ },
	});
});
