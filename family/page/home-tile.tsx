// Family Health on Pi's home: a tile that opens the app, for whoever is let in on a family. Someone without a role at Pi has
// another home, which lists the apps and has no tiles.
import { homePath, useMessages } from "@earendil-works/pi-roam/v1/web";
import type { HomeTileProps, PixelGlyph } from "@earendil-works/pi-roam/v1/web/home";
import { useLayoutEffect } from "react";
import { messages } from "../../messages.ts";
import { HealthApp } from "../family.ts";
import { useMyFamily } from "./use-my-family.ts";

/** The logo: a person with their arms up. */
const GLYPH: PixelGlyph = {
	columns: 7,
	cells: [
		[0, 0, "blue"],
		[0, 3, "coral"],
		[0, 6, "blue"],
		[1, 1, "blue"],
		[1, 5, "blue"],
		[2, 2, "blue"],
		[2, 3, "blue"],
		[2, 4, "blue"],
		[3, 3, "blue"],
		[4, 2, "blue"],
		[4, 4, "blue"],
	],
};

/** Draws nothing itself. */
export function HealthTile({ onTile }: HomeTileProps) {
	const hasFamily = Boolean(useMyFamily().found);
	const { t } = useMessages(messages);
	const title = t("health");
	useLayoutEffect(() => {
		onTile(hasFamily ? { title, glyph: GLYPH, path: homePath([], HealthApp) } : null);
	}, [onTile, title, hasFamily]);
	return null;
}
