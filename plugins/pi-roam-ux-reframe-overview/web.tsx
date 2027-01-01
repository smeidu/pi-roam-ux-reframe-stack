import { defineFacet, idOf, mayMake, sessionOf, Translations, type WorkspaceId } from "@earendil-works/pi-roam/v1";
import { Project } from "@earendil-works/pi-roam/v1/coding";
import {
	Components,
	componentOf,
	ErrorLine,
	HostedView,
	type ThingViewProps,
	thingPage,
	useAction,
	useLinks,
	useMe,
	useSelection,
	useThing,
	useThings,
	type WorkspaceViewProps,
	workspaceView,
} from "@earendil-works/pi-roam/v1/web";
import { CodingRailActions, CodingRailRows, CodingRailSections } from "@earendil-works/pi-roam/v1/web/coding";
import { markOf, reasonOf, SessionMark } from "@earendil-works/pi-roam/v1/web/sessions";
import { useState } from "react";
import { Board, type BoardId, BoardView, messages, OverviewView, Sessions } from "./contract.ts";
import { ProjectHost, projectHome } from "./hosting.tsx";

import { BoardIcon, NewSession, OverviewPane, ProjectLine } from "./navigation.tsx";
import { overview } from "./plugin.ts";
import { OverviewIcon, PinnedOverviews } from "./rail-pins.tsx";

import { PinTarget, type Room, Work } from "./work.tsx";
import "./overview.css";

const READ = ["info", "makes"] as const;
const SNAPSHOT = ["snapshot"] as const;
export default defineFacet((_host, self) => {
	self.contribute(Translations, messages.translations);
	self.contribute(Components, [componentOf(HostedView, ProjectHost, { replaces: true })]);
	self.contribute(CodingRailSections, [
		{ part: overview.id("pinned-overviews"), slot: "body", order: 9.5, component: PinnedOverviews },
	]);
	self.contribute(CodingRailRows, [
		{ kind: Project.name, line: ProjectLine },
		{ kind: Board.name, icon: BoardIcon },
	]);
	workspaceView(self, {
		id: OverviewView,
		title: messages.message("title"),
		kinds: [Project],
		component: Overview,
		read: READ,
	});
	self.contribute(CodingRailActions, [
		{
			id: overview.id("open"),
			title: messages.message("title"),
			order: 70,
			icon: OverviewIcon,
			appliesTo: (row) =>
				row.kind === "workspace" && row.workspaceKind === Project.name && row.presence.kind === "present",
			run: async (row, _ctx, links) => links.open({ kind: "workspace", workspace: row.workspace }, projectHome),
		},
	]);
	thingPage(self, Board, {
		title: messages.message("board"),
		icon: OverviewIcon,
		views: [{ id: BoardView, title: messages.message("title"), area: "main", component: DirectBoard }],
	});
});
function Overview({ workspace, held }: WorkspaceViewProps<typeof READ>) {
	return (
		<ProjectPage
			key={workspace}
			workspace={workspace}
			name={held.data.info.name}
			create={mayMake(held.data.makes, Board)}
		/>
	);
}
function DirectBoard({ workspace, thing }: ThingViewProps<typeof Board>) {
	return <ProjectPage key={thing} workspace={workspace} name="Overview board" direct={thing} create={false} />;
}
function ProjectPage({
	workspace,
	name,
	create,
	direct,
}: {
	workspace: WorkspaceId;
	name: string;
	create: boolean;
	direct?: BoardId;
}) {
	const [pinTarget, setPinTarget] = useState<HTMLSpanElement | null>(null);
	const selection = useSelection(Sessions, { workspace });
	const links = useLinks();
	const load = useAction();
	const rooms: Room[] =
		selection.kind === "ready"
			? selection.rows.map((r) => ({
					id: sessionOf(r.row),
					name: r.name,
					status: markOf(r),
					reason: reasonOf(r),
					href: links.href({ kind: "workspace", workspace: r.row }),
				}))
			: [];
	const recent = rooms.slice(0, 4);
	const [all, setAll] = useState(false);
	const unread = rooms.filter((r) => r.status === "unread").length;
	const moreSessions = (
		<>
			{selection.kind === "ready" && selection.moreAfter && (
				<button
					className="ro-link"
					data-ro-load-sessions=""
					type="button"
					disabled={load.pending}
					onClick={() => {
						setAll(true);
						void load.run((ctx) => selection.more(ctx));
					}}
				>
					Load more sessions
				</button>
			)}
			<ErrorLine text={load.error} />
		</>
	);
	const sessions = (
		<section className="ro-sessions">
			<h3>Sessions {unread > 0 && <small> · {unread} unread</small>}</h3>
			{selection.kind === "loading" ? (
				"Loading…"
			) : selection.kind === "failed" ? (
				<ErrorLine text={selection.error} />
			) : selection.kind === "unavailable" ? (
				"Sessions unavailable"
			) : rooms.length === 0 ? (
				"No visible sessions yet. Open a session in this project to work with Pi."
			) : null}
			{(all ? rooms : recent).map((r) => (
				<a key={r.id} href={r.href} data-status={r.status}>
					<SessionMark status={r.status} reason={r.reason} />
					<span>{r.name}</span>
					<small>{r.status === "idle" ? "Open" : r.status}</small>
				</a>
			))}
			{rooms.length > 4 && (
				<button type="button" className="ro-link" onClick={() => setAll(!all)}>
					{all ? "Show fewer" : "Show all loaded"}
				</button>
			)}
			{moreSessions}
		</section>
	);
	const view = { workspace, rooms, sessions, moreSessions };
	return (
		<OverviewPane workspace={workspace}>
			<div className="ro-overview" data-reframe-overview="">
				<div className="ro-inner">
					<div className="ro-head">
						<h2>{name}</h2>
						<div className="ro-row ro-end ro-head-actions">
							<span ref={setPinTarget} className="ro-pin-target" />
							<NewSession workspace={workspace} />
						</div>
					</div>
					<PinTarget.Provider value={pinTarget}>
						{direct ? <Shared {...view} id={direct} /> : <Dashboard {...view} create={create} />}
					</PinTarget.Provider>
				</div>
			</div>
		</OverviewPane>
	);
}
type Props = { workspace: WorkspaceId; rooms: Room[]; sessions: React.ReactNode; moreSessions: React.ReactNode };
function Dashboard({ create, ...view }: Props & { create: boolean }) {
	const { workspace, sessions } = view;
	const list = useThings(workspace, { kind: Board });
	const [choice, choose] = useState("");
	if (list.kind !== "ready")
		return (
			<>
				{sessions}
				{list.kind === "failed" && <ErrorLine text={list.error} />}
			</>
		);
	const own = list.rows.filter((row) => row.from === null);
	const row = own.find((r) => r.thing === choice) ?? own[0];
	const id = row ? idOf(Board, row) : undefined;
	if (row && !id) return sessions;
	return (
		<>
			{own.length > 1 && (
				<label>
					Board
					<select value={id} onChange={(e) => choose(e.target.value)}>
						{own.map((r) => (
							<option key={r.thing} value={r.thing}>
								{r.name}
							</option>
						))}
					</select>
				</label>
			)}
			<Shared {...view} id={id} create={create} />
		</>
	);
}
function Shared({ id, create = false, ...view }: Props & { id?: BoardId; create?: boolean }) {
	const { workspace, sessions } = view;
	const hold = useThing(Board, workspace, id, SNAPSHOT);
	const me = useMe();
	// Keep the initial form mounted while its first save becomes a real board.
	// A different existing board, or deletion, must never inherit another board's drafts.
	const [visit, visitAt] = useState({ id, key: 0 });
	if (visit.id !== id) visitAt({ id, key: visit.id ? visit.key + 1 : visit.key });
	if (id && hold.kind === "failed") return <ErrorLine text={hold.error} />;
	if (me?.kind !== "person" || (id && hold.kind === "unavailable"))
		return (
			<>
				{sessions}
				<p>Board unavailable.</p>
			</>
		);
	return (
		<Work
			key={visit.key}
			{...view}
			id={id}
			me={me.person}
			held={id && hold.kind === "ready" ? hold.held : undefined}
			create={create}
		/>
	);
}
