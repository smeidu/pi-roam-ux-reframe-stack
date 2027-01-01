import { mayMake, type PersonId, sessionOf, type WorkspaceId } from "@earendil-works/pi-roam/v1";
import { SessionWorkspace } from "@earendil-works/pi-roam/v1/sessions";
import { ErrorLine, KeyboardArrowDownIcon, useAction, usePeople, useWorkspace } from "@earendil-works/pi-roam/v1/web";
import { firstOffered, useSessionModels } from "@earendil-works/pi-roam/v1/web/providers";
import { useNearestDefaults } from "@earendil-works/pi-roam/v1/web/sessions";
import { createContext, useContext, useState } from "react";
import type { Assignment, BoardId } from "./contract.ts";
import { participants, type Task } from "./model.ts";
import type { Change, Room } from "./work.tsx";

const MAKES = ["makes"] as const;
export function useDirectory(workspace: WorkspaceId, id: BoardId | undefined, me: PersonId, rooms: Room[]) {
	const hold = useWorkspace(workspace, MAKES);
	const share = usePeople(workspace, { thing: id });
	const listed = share.kind === "ready" ? participants(share.rows) : [];
	const people = [...new Map(listed.map((p) => [p.person, p])).values()].filter((p) => p.person !== me);
	const make =
		hold.kind === "ready" && mayMake(hold.held.data.makes, SessionWorkspace) ? hold.held.can.make : undefined;
	return { workspace, rooms, people, make };
}
export const Directory = createContext<ReturnType<typeof useDirectory> | null>(null);
function NewSession({ choose, cancel }: { choose: (a: Assignment) => void; cancel: () => void }) {
	const dir = useContext(Directory);
	if (!dir) throw Error("Missing project");
	const [name, set] = useState("");
	const action = useAction();
	const offered = useSessionModels(dir.workspace, "new");
	const nearest = useNearestDefaults(dir.workspace);
	const model =
		nearest.kind === "ready" && offered.kind === "ready"
			? (nearest.defaults?.model ?? firstOffered(offered.rows))
			: undefined;
	const make = dir.make;
	return (
		<div className="ro-row ro-new-agent">
			<input
				aria-label="Session name"
				maxLength={70}
				value={name}
				onKeyDown={(e) => {
					if (e.key === "Enter") e.preventDefault();
				}}
				onChange={(e) => set(e.target.value)}
				placeholder="Session name"
			/>
			<button
				type="button"
				disabled={!model || !make || !name.trim() || action.pending}
				onClick={async () => {
					if (!model || !make || nearest.kind !== "ready") return;
					const result = await action.run((ctx) =>
						make.makeWorkspace(
							{
								kind: SessionWorkspace.name,
								name: name.trim(),
								input: { model, ...(nearest.defaults?.shared === false ? { shared: false } : {}) },
							},
							ctx,
						),
					);
					if (result.kind === "done") choose({ kind: "agent", session: sessionOf(result.value.workspace) });
				}}
			>
				Create session
			</button>
			<button type="button" className="ro-link" disabled={action.pending} onClick={cancel}>
				Cancel
			</button>
			<small>
				{model
					? "Uses the project’s session settings. No message is sent."
					: nearest.kind === "loading" || offered.kind === "loading"
						? "Loading models…"
						: "Choose a model in New Session first."}
			</small>
			<ErrorLine text={action.error} />
		</div>
	);
}
function code(a: Assignment) {
	return a.kind === "agent" ? `agent:${a.session}` : a.kind === "person" ? `person:${a.recipient}` : a.kind;
}
export function Picker({
	value,
	choose,
	label = "Assign to",
	offered,
	disabled,
	onAdding,
}: {
	value: Assignment;
	choose: (a: Assignment) => void;
	label?: string;
	offered?: string;
	disabled?: boolean;
	onAdding?: (adding: boolean) => void;
}) {
	const [adding, setAdding] = useState(false);
	function show(value: boolean) {
		setAdding(value);
		onAdding?.(value);
	}
	const dir = useContext(Directory);
	if (!dir) return null;
	const { rooms, people, make } = dir;
	const missing =
		(value.kind === "agent" && !rooms.some((r) => r.id === value.session)) ||
		(value.kind === "person" && !people.some((p) => p.person === value.recipient));
	return (
		<>
			<div className="ro-assignee">
				<select
					name="assignee"
					aria-label={label}
					disabled={disabled || adding}
					value={code(value)}
					onChange={(e) => {
						const to = e.target.value;
						const room = rooms.find((r) => `agent:${r.id}` === to);
						const person = people.find((p) => `person:${p.person}` === to);
						if (to === "new") show(true);
						else if (room) choose({ kind: "agent", session: room.id });
						else if (person) choose({ kind: "person", recipient: person.person });
						else if (to === "me" || to === "unassigned") choose({ kind: to });
					}}
				>
					<option value="me">Me</option>
					<option value="unassigned">Unassigned</option>
					{missing && (
						<option disabled value={code(value)}>
							{offered ?? "Unavailable"}
						</option>
					)}
					{!!people.length && (
						<optgroup label="People · offer task">
							{people.map((p) => (
								<option key={p.person} value={`person:${p.person}`}>
									{p.name}
								</option>
							))}
						</optgroup>
					)}
					{(!!rooms.length || make) && (
						<optgroup label="Project agents">
							{rooms.map((r) => (
								<option key={r.id} value={`agent:${r.id}`}>
									{r.name}
								</option>
							))}
							{make && <option value="new">+ New agent session…</option>}
						</optgroup>
					)}
				</select>
				<KeyboardArrowDownIcon aria-hidden="true" />
			</div>
			{adding && (
				<NewSession
					cancel={() => show(false)}
					choose={(a) => {
						show(false);
						choose(a);
					}}
				/>
			)}
		</>
	);
}
export function inFlight(t: Task) {
	return !!t.brief && !t.brief.answer;
}
export function Assignee({ task: t, change, pending }: { task: Task; change: Change; pending: boolean }) {
	const value: Assignment = t.unassigned
		? { kind: "unassigned" }
		: t.offer
			? { kind: "person", recipient: t.offer.person }
			: t.agent
				? { kind: "agent", session: t.agent }
				: { kind: "me" };
	return (
		<Picker
			value={value}
			label={`Assign ${t.title}`}
			offered={t.offer?.name}
			disabled={pending}
			choose={(assignment) => {
				if (
					inFlight(t) &&
					!window.confirm(
						"Reassign this task? The previous agent may keep running. Its later reply will not be added here.",
					)
				)
					return;
				void change({ op: "assign", id: t.id, assignment });
			}}
		/>
	);
}
