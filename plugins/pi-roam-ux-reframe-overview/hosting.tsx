import { CodingApp, ProjectView } from "@earendil-works/pi-roam/v1/coding";
import { ErrorLine, NotAvailable, Settings, useHostedRoute } from "@earendil-works/pi-roam/v1/web";
import {
	type HostedViewProps,
	InHostedView,
	NamedCommandScope,
	type Shown,
	targetKey,
	useDrawingApp,
	useViewOrder,
} from "@earendil-works/pi-roam/v1/web/kit";
import { TargetCommands } from "@earendil-works/pi-roam/v1/web/things";
import { OverviewView } from "./contract.ts";

// A menu/rail request can also reach Overview when a project prefers another view.
export const projectHome = { kind: "app", app: CodingApp, piece: [OverviewView] } as const;

// Coding resolves the project's own view before workspace views. Substitute just that
// default in the host, without writing a shared Opens with setting or leaving Coding.
// HostedView has no BuiltIn render prop: use the kit's live view order, scoped
// commands and checked view components for all targets, including non-projects.
export function ProjectHost(props: HostedViewProps) {
	const coding = useDrawingApp() === CodingApp;
	const explicit = props.piece.length === 1 && props.piece[0] === OverviewView;
	const project = coding && props.target.kind === "workspace" && (props.view === ProjectView || explicit);
	const asked = project ? OverviewView : props.view;
	const pick = useViewOrder(props.target, { where: "tab", asked });
	const { target } = props;
	let content: React.ReactNode;
	if (pick.kind === "view" && (asked === undefined || pick.shown.entry.id === asked)) {
		content = (
			<Registered
				key={`${targetKey(target)}:${pick.shown.entry.id}`}
				{...props}
				piece={project && explicit ? [] : props.piece}
				shown={pick.shown}
			/>
		);
	} else if (pick.kind === "loading") return null;
	else if (pick.kind === "failed") content = <ErrorLine text={pick.error} />;
	else if (pick.kind === "settings" && asked === undefined && (target.kind === "thing" || target.kind === "workspace"))
		content = <Settings key={targetKey(target)} target={target} />;
	else content = <NotAvailable />;
	return <InHostedView>{content}</InHostedView>;
}
function Registered({ shown, target, piece, onPiece }: HostedViewProps & { shown: Shown }) {
	const route = useHostedRoute(shown.entry.route, piece, onPiece);
	const common = { route, workspace: target.workspace };
	let view: React.ReactNode;
	if (shown.kind === "workspace" && target.kind === "workspace") view = <shown.entry.component {...common} />;
	else if (shown.kind === "thing" && target.kind === "thing")
		view = <shown.entry.component {...common} thing={target.thing} />;
	else if (shown.kind === "person" && target.kind === "person")
		view = <shown.entry.component {...common} person={target.person} />;
	else if (shown.kind === "group" && target.kind === "group")
		view = <shown.entry.component {...common} group={target.group} />;
	else return <NotAvailable />;
	return (
		<NamedCommandScope name={`view ${shown.entry.id}`}>
			{view}
			<TargetCommands target={target} />
		</NamedCommandScope>
	);
}
