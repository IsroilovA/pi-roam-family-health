// The app's piece of the page's address: the family's page, whose own piece follows, or its settings.
import type { RouteShape } from "@earendil-works/pi-roam/v1/web";

export type AppSpot = "family" | "settings";

const SETTINGS = "~settings";

export const AppRoute: RouteShape<AppSpot> = {
	parse: (segments) => {
		if (segments[0] !== SETTINGS) return { value: "family", inner: segments };
		return segments.length === 1 ? { value: "settings", inner: [] } : undefined;
	},
	format: (spot) => (spot === "settings" ? [SETTINGS] : []),
};
