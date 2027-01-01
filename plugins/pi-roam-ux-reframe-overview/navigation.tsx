import { IconButton, Tooltip } from "@earendil-works/elanor-react";
import { mayMake, type WorkspaceId } from "@earendil-works/pi-roam/v1";
import { CodingApp } from "@earendil-works/pi-roam/v1/coding";
import { SessionWorkspace } from "@earendil-works/pi-roam/v1/sessions";
import {
	AddIcon,
	AddThing,
	createPortal,
	HostedView,
	NotAvailable,
	type Target,
	useLinks,
	useLocate,
	useWorkspace,
} from "@earendil-works/pi-roam/v1/web";
import { type RailRow, useSessionTabs } from "@earendil-works/pi-roam/v1/web/coding";
import { useDrawingApp } from "@earendil-works/pi-roam/v1/web/kit";
import {
	activatePane,
	applyPaneEdit,
	closePanes,
	openPane,
	type PaneId,
	PaneLayout,
	type PaneNode,
	paneTree,
} from "@earendil-works/pi-roam/v1/web/layout";
import { createContext, type ReactNode, useCallback, useLayoutEffect, useRef, useState } from "react";
import { SidebarPin } from "./contract.ts";
import { pinType } from "./pin-model.ts";
import { OverviewIcon, ProjectLink } from "./rail-pins.tsx";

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
			{row.kind === "workspace" &&
				row.presence.kind === "present" &&
				slot &&
				createPortal(
					<ProjectLink
						workspace={workspace}
						name={row.name}
						pinned={row.presence.marks[SidebarPin.name] === true}
					/>,
					slot,
				)}
		</>
	);
}
const pane = "overview" as PaneId;
type AppTarget = Extract<Target, { kind: "thing" }>;
type AppTab = { pane: PaneId; target: AppTarget; title: string };
export const LaunchApp = createContext<((target: AppTarget, title: string) => void) | undefined>(undefined);

// Resolve the target again while open: a move, rename or loss of access must
// not leave stale content or a private title in the tab strip.
function AppBody({
	app,
	project,
	rename,
}: {
	app: AppTab;
	project: WorkspaceId;
	rename: (id: PaneId, title: string) => void;
}) {
	const { target } = app;
	const located = useLocate(target);
	const [piece, setPiece] = useState<readonly string[]>([]);
	const row =
		located.kind === "ready" &&
		located.placement === "here" &&
		located.path.at(-1)?.workspace === target.workspace &&
		(target.workspace === project || located.path.at(-2)?.workspace === project) &&
		pinType(located.row) === "Mini app"
			? located.row
			: undefined;
	const title = row?.name || "Mini app";
	useLayoutEffect(() => rename(app.pane, title), [rename, app.pane, title]);
	if (!row) return located.kind === "loading" ? null : <NotAvailable />;
	return (
		<div className="ro-mini-app">
			<HostedView target={target} view={undefined} piece={piece} onPiece={setPiece} />
		</div>
	);
}

const MAKES = ["makes"] as const;

// A board opened inside a session already has a tab, including its group's +.
// Project windows keep Overview and open sandboxed mini apps in native sibling tabs.
export function OverviewPane({ workspace, children }: { workspace: WorkspaceId; children: ReactNode }) {
	const tabs = useSessionTabs();
	const coding = useDrawingApp() === CodingApp;
	const held = useWorkspace(tabs ? undefined : workspace, MAKES);
	const [adding, setAdding] = useState(false);
	const start = useStartSession();
	const [tree, layout] = useState<PaneNode>(() => paneTree([pane]));
	const [focused, focus] = useState(pane);
	const [apps, setApps] = useState<AppTab[]>([]);
	const rename = useCallback(
		(id: PaneId, title: string) =>
			setApps((all) =>
				all.some((a) => a.pane === id && a.title !== title)
					? all.map((a) => (a.pane === id ? { ...a, title } : a))
					: all,
			),
		[],
	);
	const launch = useCallback((target: AppTarget, title: string) => {
		const id = `mini-${target.thing}` as PaneId;
		setApps((all) => (all.some((a) => a.pane === id) ? all : [...all, { pane: id, title, target }]));
		layout((current) => openPane(current, id));
		focus(id);
	}, []);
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
				panes={[
					{
						pane,
						title: "Overview",
						closable: false,
						keepMounted: true,
						content: <LaunchApp.Provider value={launch}>{children}</LaunchApp.Provider>,
					},
					...apps.map((app) => ({
						pane: app.pane,
						title: app.title,
						closable: true,
						keepMounted: true,
						content: <AppBody app={app} project={workspace} rename={rename} />,
					})),
				]}
				focused={focused}
				groupEnd={mayAdd ? add : undefined}
				onFocus={(id) => {
					layout((current) => activatePane(current, id));
					focus(id);
				}}
				onClose={(ids) => {
					const closed = ids.filter((id) => id !== pane);
					const next = closePanes(tree, closed, focused);
					setApps((all) => all.filter((app) => !closed.includes(app.pane)));
					const to = closed.includes(focused) ? pane : (next.focus ?? pane);
					layout(activatePane(next.tree, to));
					focus(to);
				}}
				onChange={(edit) => layout((current) => applyPaneEdit(current, edit))}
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
		<Tooltip.Root>
			<Tooltip.Trigger
				render={
					<IconButton
						density="compact"
						hierarchy="tertiary"
						aria-label="New Session"
						data-ro-new-session=""
						onClick={() => start(workspace)}
					/>
				}
			>
				<AddIcon />
			</Tooltip.Trigger>
			<Tooltip.Portal>
				<Tooltip.Positioner side="bottom">
					<Tooltip.Popup>New Session</Tooltip.Popup>
				</Tooltip.Positioner>
			</Tooltip.Portal>
		</Tooltip.Root>
	);
}
