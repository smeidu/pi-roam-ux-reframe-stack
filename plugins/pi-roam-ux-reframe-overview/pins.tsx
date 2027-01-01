import {
	pathBelow,
	pathSegments,
	type SessionId,
	type ThingListRow,
	type WorkspaceId,
} from "@earendil-works/pi-roam/v1";
import { CodingApp } from "@earendil-works/pi-roam/v1/coding";
import { Files } from "@earendil-works/pi-roam/v1/files";
import type { Location } from "@earendil-works/pi-roam/v1/harness";
import {
	CloseSmallIcon,
	createPortal,
	ErrorLine,
	FolderIcon,
	KeyboardArrowDownIcon,
	useAction,
	useComponent,
	useHeld,
	useLinks,
	useLocate,
	useNames,
	useSheet,
	useThings,
} from "@earendil-works/pi-roam/v1/web";
import { FilePane, FilePicker } from "@earendil-works/pi-roam/v1/web/files";
import { useNearestDefaults } from "@earendil-works/pi-roam/v1/web/sessions";
import { type ReactNode, useContext, useState } from "react";
import type { Pin } from "./contract.ts";
import { LaunchApp } from "./navigation.tsx";
import { PinCover } from "./pin-cover.tsx";
import { pinKey, pinLimit, pinType, projectPath } from "./pin-model.ts";
import type { Change, Room } from "./work.tsx";

function Item({ row }: { row: ThingListRow }) {
	const names = useNames();
	const type = pinType(row);
	if (!type) return null;
	const name = names.thing(row.kind, row.name);
	return (
		<>
			<PinCover kind={type} name={name} />
			<span>
				<strong>{name}</strong>
				<small>{type}</small>
			</span>
		</>
	);
}
function ItemLink({ workspace, pin }: { workspace: WorkspaceId; pin: Extract<Pin, { kind: "thing" }> }) {
	const links = useLinks();
	const target = { kind: "thing", workspace: pin.session ?? workspace, thing: pin.thing } as const;
	const located = useLocate(target);
	const launch = useContext(LaunchApp);
	if (
		located.kind !== "ready" ||
		located.placement !== "here" ||
		!pinType(located.row) ||
		located.path.at(-1)?.workspace !== target.workspace ||
		(pin.session && located.path.at(-2)?.workspace !== workspace)
	)
		return <span>{located.kind === "loading" ? "Loading…" : "Item unavailable"}</span>;
	return (
		<a
			href={links.href(target)}
			title={located.row.name}
			onClick={(e) => {
				if (
					!launch ||
					pinType(located.row) !== "Mini app" ||
					e.defaultPrevented ||
					e.button !== 0 ||
					e.altKey ||
					e.ctrlKey ||
					e.metaKey ||
					e.shiftKey
				)
					return;
				e.preventDefault();
				launch(target, located.row.name);
			}}
		>
			<Item row={located.row} />
		</a>
	);
}
function FileLink({
	workspace,
	location,
	path,
	room,
}: {
	workspace: WorkspaceId;
	location?: Location;
	path: string;
	room?: Room;
}) {
	const links = useLinks();
	const file = useHeld(Files, location && !room ? { workspace, machine: location.machine } : undefined, []);
	const files = file.kind === "ready" ? file.held.plain : undefined;
	const action = useAction(files);
	const name = path.split("/").at(-1) ?? path;
	const label = (
		<>
			<PinCover kind="File" name={name} />
			<span>
				<strong>{name}</strong>
				<small>{room ? "Project file" : "Download file"}</small>
			</span>
		</>
	);
	if (!location || (!room && (file.kind === "unavailable" || file.kind === "failed")))
		return <span>File unavailable</span>;
	const full = projectPath(location.folder, path);
	// Coding's native File pane belongs to a session. Only use a visible session
	// of this project. A sessionless project can still download as the reader.
	if (room)
		return (
			<a
				title={`${path} · Open in ${room.name}`}
				href={links.href(
					{ kind: "workspace", workspace: room.id },
					{
						kind: "app",
						app: CodingApp,
						piece: ["~side", FilePane.part, location.machine, ...pathSegments(full)],
					},
				)}
			>
				{label}
			</a>
		);
	return (
		<>
			<button
				type="button"
				title={path}
				disabled={!files || action.pending}
				onClick={async () => {
					if (!files) return;
					const result = await action.run((ctx) => files.download({ path: full }, ctx));
					if (result.kind === "done") {
						const a = document.createElement("a");
						a.href = result.value.url;
						a.download = "";
						a.click();
					}
				}}
			>
				{label}
			</button>
			<ErrorLine text={action.error} />
		</>
	);
}

type Props = {
	hasDecision: boolean;
	editDecision: () => void;
	workspace: WorkspaceId;
	rooms: Room[];
	pins: Pin[];
	change: Change;
	pending: boolean;
	moreSessions: ReactNode;
};
function Choose({
	hasDecision,
	editDecision,
	workspace,
	rooms,
	location,
	pins,
	change,
	pending,
	moreSessions,
	close,
}: Props & { location?: Location; close: () => void }) {
	const [session, set] = useState<SessionId>();
	const sheet = useSheet();
	const Picker = useComponent(FilePicker);
	const [path, pick] = useState("");
	const [problem, warn] = useState("");
	const source = rooms.find((r) => r.id === session)?.id;
	const items = useThings(source ?? workspace, { from: "here" });
	const rows = items.kind === "ready" ? items.rows.filter(pinType).sort((a, b) => a.name.localeCompare(b.name)) : [];
	async function add(pin: Pin) {
		if (await change({ op: "pinItem", pin })) close();
		else warn("Couldn’t pin this item. Check that it’s still accessible and try again.");
	}
	return (
		<section className="ro-choose" aria-label="Pin to Overview">
			<div className="ro-row">
				<h3>Pin to Overview</h3>
				<small>
					{pins.length} / {pinLimit}
				</small>
				<button type="button" className="ro-link ro-end" onClick={close}>
					Done
				</button>
			</div>
			<small>Pins are shared with board readers. Pinning doesn’t grant access to the item.</small>
			<div className="ro-row">
				<div className="ro-location">
					<select
						aria-label="Look in"
						value={source ?? ""}
						onChange={(e) => {
							set(rooms.find((r) => r.id === e.target.value)?.id);
							pick("");
							warn("");
						}}
					>
						<option value="">This project</option>
						{rooms.map((r) => (
							<option key={r.id} value={r.id}>
								{r.name}
							</option>
						))}
					</select>
					<KeyboardArrowDownIcon aria-hidden="true" />
				</div>
				{moreSessions}
				{Picker && location && (
					<button
						type="button"
						className="ro-browse"
						disabled={pending || pins.length >= pinLimit}
						onClick={() => sheet.open("file")}
					>
						<FolderIcon />
						Choose project file
					</button>
				)}
				<button
					type="button"
					data-ro-pin=""
					disabled={pending}
					onClick={() => {
						close();
						editDecision();
					}}
				>
					{hasDecision ? "Edit decision" : "Pin a decision"}
				</button>
			</div>
			{Picker && location && sheet.isOpen("file") && (
				<Picker
					workspace={workspace}
					machine={location.machine}
					start={location.folder}
					onClose={sheet.close}
					onPick={(full) => {
						sheet.close();
						const relative = pathBelow(location.folder, full)?.join("/");
						const duplicate = pins.some((p) => p.kind === "file" && p.path === relative);
						warn(!relative ? "Choose a file inside the project folder." : duplicate ? "Already pinned." : "");
						pick(duplicate ? "" : (relative ?? ""));
					}}
				/>
			)}
			{pins.length >= pinLimit && <small>Unpin an item to add another.</small>}
			{problem && <p role="alert">{problem}</p>}
			{path && (
				<div className="ro-row">
					<span>{path}</span>
					<small>Board readers will see this relative path.</small>
					<button
						type="button"
						data-ro-pin-file=""
						className="ro-primary"
						disabled={pending || pins.length >= pinLimit}
						onClick={() => add({ kind: "file", path })}
					>
						Pin file
					</button>
				</div>
			)}
			{items.kind === "loading" ? (
				<small>Loading…</small>
			) : items.kind !== "ready" ? (
				<small>Items unavailable.</small>
			) : rows.length === 0 ? (
				<small>No mini apps, documents or canvases here. Try another location.</small>
			) : (
				<div className="ro-pick-items">
					{rows.map((row) => {
						const pinned = pins.some((p) => p.kind === "thing" && p.thing === row.thing);
						return (
							<button
								type="button"
								key={row.thing}
								disabled={pending || pinned || pins.length >= pinLimit}
								data-ro-choice={row.thing}
								onClick={() => add({ kind: "thing", thing: row.thing, session: source })}
							>
								<Item row={row} />
								<small className="ro-end">{pinned ? "Pinned" : "Pin"}</small>
							</button>
						);
					})}
				</div>
			)}
		</section>
	);
}
export function Pins({ target, manage, ...props }: Props & { target: HTMLSpanElement | null; manage: boolean }) {
	const { workspace, pins, rooms, change, pending } = props;
	const [editing, show] = useState(false);
	const open = manage && editing;
	const defaults = useNearestDefaults(workspace);
	const choice = defaults.kind === "ready" && defaults.home === workspace ? defaults.defaults?.location : undefined;
	const location = choice?.kind === "folder" ? choice.location : undefined;
	return (
		<>
			{manage &&
				target &&
				createPortal(
					<button
						type="button"
						className="ro-link"
						data-ro-pin-item=""
						aria-expanded={open}
						onClick={() => show(!open)}
					>
						Add/Edit Pins
					</button>,
					target,
				)}
			{!!pins.length && (
				<section aria-label="Pins" className="ro-pins">
					{pins.map((pin, i) => (
						<div className="ro-shortcut" data-pin={pin.kind} key={pinKey(pin)}>
							{pin.kind === "thing" ? (
								<ItemLink workspace={workspace} pin={pin} />
							) : (
								<FileLink workspace={workspace} location={location} path={pin.path} room={rooms[0]} />
							)}
							{open && (
								<button
									type="button"
									className="ro-unpin ro-link"
									title="Unpin"
									aria-label={`Unpin item ${i + 1}`}
									disabled={pending}
									onClick={() => change({ op: "unpinItem", pin })}
								>
									<CloseSmallIcon />
								</button>
							)}
						</div>
					))}
				</section>
			)}
			{open && <Choose {...props} location={location} close={() => show(false)} />}
		</>
	);
}
