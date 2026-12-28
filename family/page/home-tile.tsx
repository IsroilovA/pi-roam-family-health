// Family Health on Pi's home: a tile that opens it, for whoever is let in on a family.
import { PI_WORKSPACE } from "@earendil-works/pi-roam/v1";
import { useLinks, useMessages, usePageSlot, useSelection } from "@earendil-works/pi-roam/v1/web";
import type { HomeTileProps, PixelGlyph } from "@earendil-works/pi-roam/v1/web/home";
import { useLayoutEffect } from "react";
import { messages } from "../../messages.ts";
import { Families } from "../family.ts";
import { EVERY, LastFamily } from "./last-family.ts";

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

/** Draws nothing itself. Where there are several families it opens the one the reader opened last. */
export function HealthTile({ onTile }: HomeTileProps) {
	const families = useSelection(Families, { workspace: PI_WORKSPACE });
	const links = useLinks();
	const [last] = usePageSlot(LastFamily, EVERY);
	const rows = families.kind === "ready" ? families.rows : [];
	const family = rows.find(({ row }) => row === last) ?? rows[0];
	const { t } = useMessages(messages);
	const title = t("health");
	const path =
		family && links.href({ kind: "thing", workspace: family.parent, thing: family.row }, { kind: "default" });
	useLayoutEffect(() => {
		onTile(path === undefined ? null : { title, glyph: GLYPH, path });
	}, [onTile, title, path]);
	return null;
}
