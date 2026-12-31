import { IconButton, SideNavigation } from "@earendil-works/elanor-react";
import { MyMarks, type WorkspaceId } from "@earendil-works/pi-roam/v1";
import {
	ActionRow,
	ErrorLine,
	KeepIcon,
	KeepOffIcon,
	Menu,
	MoreHorizIcon,
	RowList,
	RowSheet,
	useAction,
	useHeld,
	useLinks,
	useNarrowViewport,
	usePopup,
	useSelection,
} from "@earendil-works/pi-roam/v1/web";
import { useRoute } from "@earendil-works/pi-roam/v1/web/kit";
import { useState } from "react";
import { OverviewView, PinnedProjects, SidebarPin } from "./contract.ts";
import { projectHome } from "./hosting.tsx";

// Keep the 12-unit Kanban drawing centered in the native 20-unit rail slot.
export function OverviewIcon() {
	return (
		<svg
			viewBox="0 0 20 20"
			width="1em"
			height="1em"
			aria-hidden="true"
			fill="none"
			stroke="currentColor"
			strokeWidth="1.4"
			strokeLinecap="round"
			strokeLinejoin="round"
		>
			<path d="M5.5 4.5h9Q16 4.5 16 6v8q0 1.5-1.5 1.5h-9Q4 15.5 4 14V6q0-1.5 1.5-1.5ZM7 7.5v5M10 7.5V10M13 7.5v3.75" />
		</svg>
	);
}

// Coding's own Pinned selection accepts sessions only. This adjacent contribution
// uses the same rail root and person, but never changes a session or a board.
export function PinnedOverviews({ root }: { root: WorkspaceId }) {
	const selection = useSelection(PinnedProjects, { workspace: root });
	const action = useAction();

	if (selection.kind !== "ready" || !selection.rows.length) return null;
	return (
		<SideNavigation.Root aria-label="Pinned overviews" data-ro-pinned={root}>
			<SideNavigation.Group className="ro-favorites" role="group" aria-label="Pinned overviews">
				<SideNavigation.GroupLabel className="ro-pinned-label">Pinned</SideNavigation.GroupLabel>
				<SideNavigation.List>
					{selection.rows.map((row) => (
						<SideNavigation.Item key={row.row}>
							<ProjectLink workspace={row.row} name={row.name} pinned shortcut />
						</SideNavigation.Item>
					))}
					{selection.moreAfter && (
						<SideNavigation.Item>
							<button
								className="ro-link ro-show-pins"
								type="button"
								disabled={action.pending}
								onClick={() => action.run((ctx) => selection.more(ctx))}
							>
								More overviews
							</button>
						</SideNavigation.Item>
					)}
				</SideNavigation.List>
				<ErrorLine text={action.error} />
			</SideNavigation.Group>
		</SideNavigation.Root>
	);
}

type LinkProps = { workspace: WorkspaceId; name: string; pinned: boolean; shortcut?: boolean };
export function ProjectLink({ workspace, name, pinned, shortcut }: LinkProps) {
	const links = useLinks();
	const route = useRoute();
	const current =
		route.kind === "target" &&
		route.target.kind === "workspace" &&
		route.target.workspace === workspace &&
		(route.piece.length === 0 || route.piece[0] === OverviewView);
	const hold = useHeld(MyMarks, {}, []);
	const marks = hold.kind === "ready" ? hold.held.plain : undefined;
	const action = useAction(marks);
	const narrow = useNarrowViewport();
	const popup = usePopup();
	const [sheet, show] = useState(false);
	const label = pinned ? "Unpin from sidebar" : "Pin to sidebar";
	const Icon = pinned ? KeepOffIcon : KeepIcon;
	const title = `${name} · Overview`;
	const more = (
		<IconButton
			className="ro-rail-more"
			data-ro-more={workspace}
			density={narrow ? undefined : "compact"}
			hierarchy="tertiary"
			aria-label={`More actions for ${title}`}
			onClick={narrow ? () => show(true) : undefined}
		>
			<MoreHorizIcon />
		</IconButton>
	);
	async function toggle(close: () => void) {
		if (!marks || action.pending) return;
		const result = await action.run((ctx) =>
			marks.set({ workspace, row: workspace, mark: SidebarPin.name, value: !pinned }, ctx),
		);
		if (result.kind === "done") close();
	}
	return (
		<div className="ro-rail-row" data-ro-shortcut={shortcut ? workspace : undefined}>
			<a
				className="ro-nav"
				data-ro-project={shortcut ? undefined : workspace}
				title={title}
				aria-current={current ? "page" : undefined}
				href={links.href({ kind: "workspace", workspace }, projectHome)}
				onContextMenu={
					marks
						? (e) => {
								e.preventDefault();
								e.stopPropagation();
								if (narrow) show(true);
								else popup.onOpenChange(true);
							}
						: undefined
				}
			>
				<OverviewIcon />
				{shortcut ? (
					<>
						<span>{name}</span>
						<small>Overview</small>
					</>
				) : (
					"Overview"
				)}
			</a>
			{marks &&
				(narrow ? (
					<>
						{more}
						{sheet && (
							<RowSheet line={null} Icon={OverviewIcon} title={title} onClose={() => show(false)}>
								{({ close }) => (
									<RowList>
										<ActionRow
											plain
											label={label}
											Icon={Icon}
											data={{ "data-ro-toggle-pin": workspace }}
											disabled={action.pending}
											onChoose={() => toggle(close)}
										/>
										<ErrorLine text={action.error} />
									</RowList>
								)}
							</RowSheet>
						)}
					</>
				) : (
					<Menu.Root popup={popup}>
						<Menu.Trigger render={more} />
						<Menu.Portal>
							<Menu.Positioner align="end" sideOffset={4}>
								<Menu.Popup data-ro-sidebar-menu="">
									<Menu.Item
										icon={<Icon />}
										data-ro-toggle-pin={workspace}
										disabled={action.pending}
										closeOnClick={false}
										onClick={() => toggle(() => popup.onOpenChange(false))}
									>
										{label}
									</Menu.Item>
									<ErrorLine text={action.error} />
								</Menu.Popup>
							</Menu.Positioner>
						</Menu.Portal>
					</Menu.Root>
				))}
		</div>
	);
}
