// The scale on Pi's home: a tile that opens it, for whoever is let in on one.
import { PI_WORKSPACE } from "@earendil-works/pi-roam/v1";
import { useLinks, useSelection } from "@earendil-works/pi-roam/v1/web";
import type { HomeTileProps, PixelGlyph } from "@earendil-works/pi-roam/v1/web/home";
import { useLayoutEffect } from "react";
import { Scales } from "../scale.ts";

/** A trend going up and down above the line of a scale. */
const GLYPH: PixelGlyph = {
	columns: 7,
	cells: [
		[0, 6, "yellow"],
		[1, 5, "yellow"],
		[1, 2, "coral"],
		[2, 1, "coral"],
		[2, 3, "coral"],
		[2, 4, "yellow"],
		[3, 0, "coral"],
		[4, 0, "blue"],
		[4, 1, "blue"],
		[4, 2, "blue"],
		[4, 3, "blue"],
		[4, 4, "blue"],
		[4, 5, "blue"],
		[4, 6, "blue"],
	],
};

/** Draws nothing itself. A home has one scale; with more, the tile opens the first. */
export function ScaleTile({ onTile }: HomeTileProps) {
	const scales = useSelection(Scales, { workspace: PI_WORKSPACE });
	const links = useLinks();
	const scale = scales.kind === "ready" ? scales.rows[0] : undefined;
	const title = scale?.name;
	const path = scale && links.href({ kind: "thing", workspace: scale.parent, thing: scale.row }, { kind: "default" });
	useLayoutEffect(() => {
		onTile(title === undefined || path === undefined ? null : { title, glyph: GLYPH, path });
	}, [onTile, title, path]);
	return null;
}
