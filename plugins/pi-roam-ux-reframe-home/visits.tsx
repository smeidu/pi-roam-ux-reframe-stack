import type { WorkspaceId } from "@earendil-works/pi-roam/v1";
import { CodingApp } from "@earendil-works/pi-roam/v1/coding";
import { SessionWorkspace } from "@earendil-works/pi-roam/v1/sessions";
import { plugin, slotOf, useHost, useMe, usePageView } from "@earendil-works/pi-roam/v1/web";
import { useEffect, useSyncExternalStore } from "react";
import { readHistory, recordVisit, type VisitHistory } from "./history.ts";
import { homeViewUX } from "./plugin.ts";

const historySlot = plugin(homeViewUX.name).pageSlot<VisitHistory>("seen-sessions", {
	initial: [],
	stored: { version: 1, parse: readHistory },
});

export function useVisits() {
	const history = slotOf(useHost(), historySlot);
	const ready = useSyncExternalStore(history.subscribe, history.ready, history.ready);
	const ids = useSyncExternalStore(history.subscribe, history.read, history.read);
	return { history, ready, ids };
}

export function TrackSessionVisit() {
	const me = useMe();
	const page = usePageView();
	const { history, ready } = useVisits();
	const session = sessionOnPage(page);
	useEffect(() => {
		if (!ready || me?.kind !== "person" || session === undefined) return;
		const record = () => {
			if (document.visibilityState === "visible") history.set((before) => recordVisit(before, session));
		};
		record();
		document.addEventListener("visibilitychange", record);
		return () => document.removeEventListener("visibilitychange", record);
	}, [history, ready, me?.kind, session]);
	return null;
}

function sessionOnPage(page: ReturnType<typeof usePageView>): WorkspaceId | undefined {
	if (page.kind !== "app" || page.app.id !== CodingApp || page.target?.kind !== "workspace") return undefined;
	const leaf = page.path.at(-1);
	if (leaf?.kind !== SessionWorkspace.name || !leaf.present) return undefined;
	// The rail remains mounted while those screens are shown in place of the session.
	const first = page.piece[0];
	if (first === "~settings" || first === "~inbox" || first === "~new") return undefined;
	return leaf.workspace;
}
