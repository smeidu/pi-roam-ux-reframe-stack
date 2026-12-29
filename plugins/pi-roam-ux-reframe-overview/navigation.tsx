import { IconButton } from "@earendil-works/elanor-react";
import { mayMake, type WorkspaceId } from "@earendil-works/pi-roam/v1";
import { CodingApp } from "@earendil-works/pi-roam/v1/coding";
import { SessionWorkspace } from "@earendil-works/pi-roam/v1/sessions";
import { AddIcon, AddThing, createPortal, useLinks, useWorkspace } from "@earendil-works/pi-roam/v1/web";
import { type RailRow, useSessionTabs } from "@earendil-works/pi-roam/v1/web/coding";
import { useDrawingApp, useRoute } from "@earendil-works/pi-roam/v1/web/kit";
import { type PaneId, PaneLayout, paneTree } from "@earendil-works/pi-roam/v1/web/layout";
import { type ReactNode, useLayoutEffect, useRef, useState } from "react";
import { OverviewView } from "./contract.ts";
import { projectHome } from "./hosting.tsx";

// Four asymmetric panels, using the same stroke and 24-unit grid as the rail icons.
export function OverviewIcon() {
	return (
		<svg
			viewBox="0 0 24 24"
			width="1em"
			height="1em"
			aria-hidden="true"
			fill="none"
			stroke="currentColor"
			strokeWidth="1.8"
			strokeLinejoin="round"
		>
			<path d="M3 3h7v10H3zM14 3h7v5h-7zM3 17h7v4H3zM14 12h7v9h-7z" />
		</svg>
	);
}
export function BoardIcon({ row }: { row: RailRow }) {
	return (
		<>
			<OverviewIcon />
			{row.kind === "thing" && row.name === "Overview" && row.from === null && row.letIn && (
				<span hidden data-ro-board="" />
			)}
		</>
	);
}
// Coding 1.12 has a per-kind line slot but no child-row slot. Mount only in
// this project's own expanded list. Never synthesize a Thing or open a hold for
// a collapsed level. A missing list leaves the native row and menu untouched.
export function ProjectLine({ row }: { row: RailRow }) {
	const ref = useRef<HTMLSpanElement>(null);
	const [slot, setSlot] = useState<HTMLElement>();
	const { workspace } = row;
	const present = row.kind === "workspace" && row.presence.kind === "present";
	useLayoutEffect(() => {
		const item = ref.current?.closest("[data-coding-item]");
		if (!item || !present) return;
		const mount = document.createElement("li");
		mount.dataset.roSlot = workspace;
		// Watch only the fold and the level's loading -> ready transition, never
		// updates to the sessions or other project trees below it.
		const observer = new MutationObserver(sync);
		function sync() {
			if (!item) return;
			observer.disconnect();
			observer.observe(item, { childList: true });
			const nested = item.children[1];
			if (nested) observer.observe(nested, { childList: true });
			const list = nested?.querySelector(`:scope > [data-coding-level="${CSS.escape(workspace)}"] > ul`);
			if (list) {
				if (mount.parentNode !== list) list.prepend(mount);
				setSlot(mount);
			} else {
				mount.remove();
				setSlot(undefined);
			}
		}
		sync();
		return () => {
			observer.disconnect();
			mount.remove();
		};
	}, [workspace, present]);
	return (
		<>
			<span ref={ref} hidden />
			{present && slot && createPortal(<ProjectLink workspace={workspace} />, slot)}
		</>
	);
}
function ProjectLink({ workspace }: { workspace: WorkspaceId }) {
	const links = useLinks();
	const route = useRoute();
	const current =
		route.kind === "target" &&
		route.target.kind === "workspace" &&
		route.target.workspace === workspace &&
		(route.piece.length === 0 || route.piece[0] === OverviewView);
	return (
		<a
			className="ro-nav"
			data-ro-project={workspace}
			aria-current={current ? "page" : undefined}
			href={links.href({ kind: "workspace", workspace }, projectHome)}
		>
			<OverviewIcon />
			Overview
		</a>
	);
}

const pane = "overview" as PaneId;
const tree = paneTree([pane]);
const noop = () => {};
const MAKES = ["makes"] as const;

// A board opened inside a session already has a tab, including its group's +.
// Project homes and boards opened as the main window own a single native pane.
export function OverviewPane({ workspace, children }: { workspace: WorkspaceId; children: ReactNode }) {
	const tabs = useSessionTabs();
	const coding = useDrawingApp() === CodingApp;
	const held = useWorkspace(tabs ? undefined : workspace, MAKES);
	const [adding, setAdding] = useState(false);
	const start = useStartSession();
	if (tabs) return children;
	const mayAdd = held.kind === "ready" && held.held.data.makes.length > 0;
	const close = () => setAdding(false);
	const add = () => (
		<IconButton
			data-ro-add=""
			hierarchy="tertiary"
			aria-label="New in this project"
			title="New in this project"
			aria-haspopup="dialog"
			onClick={() => setAdding(true)}
		>
			<AddIcon />
		</IconButton>
	);
	return (
		<div className="ro-window">
			<PaneLayout
				tree={tree}
				extendIntoTitleBar={coding ? true : undefined}
				panes={[{ pane, title: "Overview", closable: false, content: children }]}
				focused={pane}
				groupEnd={mayAdd ? add : undefined}
				onFocus={noop}
				onClose={noop}
				onChange={noop}
			/>
			{mayAdd && adding && (
				<AddThing
					workspace={workspace}
					opens
					instead={new Map([[SessionWorkspace.name, start]])}
					onAdded={close}
					onClose={close}
				/>
			)}
		</div>
	);
}
function useStartSession() {
	const links = useLinks();
	return (place: WorkspaceId) =>
		links.open({ kind: "workspace", workspace: place }, { kind: "app", app: CodingApp, piece: ["~new", place] });
}
export function NewSession({ workspace }: { workspace: WorkspaceId }) {
	const held = useWorkspace(workspace, MAKES);
	const start = useStartSession();
	if (held.kind !== "ready" || !mayMake(held.held.data.makes, SessionWorkspace)) return null;
	return (
		<button type="button" className="ro-primary" data-ro-new-session="" onClick={() => start(workspace)}>
			New Session
		</button>
	);
}
