import { defineFacet, PI_WORKSPACE, Translations } from "@earendil-works/pi-roam/v1";
import { SessionModels } from "@earendil-works/pi-roam/v1/providers";
import {
	appView,
	FolderOpenIcon,
	homePath,
	useHeld,
	useMe,
	useMessages,
	useWorkspace,
} from "@earendil-works/pi-roam/v1/web";
import { CodingRailSections } from "@earendil-works/pi-roam/v1/web/coding";
import { type HomeTileProps, homePart, type PixelGlyph } from "@earendil-works/pi-roam/v1/web/home";
import { useLayoutEffect } from "react";
import { messages } from "./messages.ts";
import { homeViewUX, WorkApp } from "./plugin.ts";
import { TrackSessionVisit } from "./visits.tsx";
import { WorkPage } from "./work-page.tsx";

const FOLDER: PixelGlyph = {
	columns: 6,
	cells: [
		[1, 0, "blue"],
		[1, 1, "blue"],
		[2, 0, "blue"],
		[2, 1, "blue"],
		[2, 2, "cyan"],
		[2, 3, "cyan"],
		[2, 4, "cyan"],
		[2, 5, "cyan"],
		[3, 0, "blue"],
		[3, 5, "yellow"],
		[4, 0, "blue"],
		[4, 1, "blue"],
		[4, 2, "cyan"],
		[4, 3, "cyan"],
		[4, 4, "yellow"],
		[4, 5, "yellow"],
	],
};

function WorkTile({ onTile }: HomeTileProps) {
	const { t } = useMessages(messages);
	const me = useMe();
	const owner = me?.kind === "person" && me.owner;
	const pi = useWorkspace(owner ? PI_WORKSPACE : undefined, ["info"]);
	const workspace = pi.kind === "ready" ? pi.held.data.info.workspace : undefined;
	const models = useHeld(SessionModels, workspace === undefined ? undefined : { workspace, agents: "new" }, [
		"providers",
	]);
	// Don't add a tile to an owner's setup before they have a provider. Guest Home doesn't draw HomeParts.
	const shown =
		me?.kind === "person" && (!owner || (models.kind === "ready" && models.held.data.providers.length > 0));
	const title = t("work");
	useLayoutEffect(() => {
		onTile(shown ? { title, glyph: FOLDER, path: homePath([], WorkApp) } : null);
	}, [onTile, shown, title]);
	return null;
}

export default defineFacet((_host, self) => {
	self.contribute(Translations, messages.translations);
	appView(self, {
		id: WorkApp,
		title: messages.message("work"),
		icon: FolderOpenIcon,
		component: WorkPage,
		listed: false,
	});
	homePart(self, { part: homeViewUX.id("work-tile"), slot: "tile", component: WorkTile });
	self.contribute(CodingRailSections, [
		{ part: homeViewUX.id("track-visit"), slot: "header", order: 20, component: TrackSessionVisit },
	]);
});
