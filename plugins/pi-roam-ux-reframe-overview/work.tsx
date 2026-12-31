import { MyMarks, type PersonId, type SessionId, type WorkspaceId } from "@earendil-works/pi-roam/v1";
import {
	createPortal,
	ErrorLine,
	type Held,
	useAction,
	useHeld,
	useLinks,
	useSelection,
} from "@earendil-works/pi-roam/v1/web";
import type { SessionStatus } from "@earendil-works/pi-roam/v1/web/sessions";
import { createContext, type ReactNode, useContext, useRef, useState } from "react";
import { Assignee, Directory, inFlight, useDirectory } from "./assignment.tsx";
import { Discussion } from "./brief.tsx";
import { type Board, type BoardId, BoardRows, type Command, Seen, type Stage } from "./contract.ts";
import { cardPreview, readBoard, type Snapshot, stageLabel, stageOf, type Task } from "./model.ts";
import { Pins } from "./pins.tsx";
import { Composer, TaskForm } from "./task-form.tsx";

// Keep the pin action tied to the selected board’s permissions and revision,
// even when it appears beside New Session in the project header.
export const PinTarget = createContext<HTMLSpanElement | null>(null);
export type Room = { id: SessionId; name: string; status: SessionStatus; reason: string | undefined; href: string };
export type Change = (command: Command) => Promise<boolean>;
const stages: Stage[] = ["To do", "In progress", "Done"];
const time = (at: number) => new Date(at).toLocaleString(undefined, { dateStyle: "medium", timeStyle: "short" });
function session(t: Task, rooms: Room[]) {
	return rooms.find((r) => r.id === t.agent);
}
function state(t: Task, rooms: Room[]) {
	if (t.offer) return `Offered to ${t.offer.name}`;
	if (t.stage === "Done") return "";
	if (t.reviewed) return "";
	if (t.brief?.answer) return t.brief.answer.kind === "question" ? "Needs input" : "Needs review";
	if (t.reviewed === false) return "Needs review";
	if (!t.agent) return "";
	if (!t.brief) return "Not started";
	if (!t.brief.sent) return "Delivery unconfirmed";
	const status = session(t, rooms)?.status;
	return status === "working"
		? "Session running"
		: status === "failed"
			? "Session failed"
			: !status
				? "Session unavailable"
				: "Awaiting reply";
}
function attention(t: Task, me: PersonId, rooms: Room[], today: string) {
	if (t.offer?.person === me) return "Handover";
	if (t.stage === "Done" || t.owner.person !== me || t.unassigned) return;
	if (
		!t.reviewed &&
		(t.reviewed === false ||
			t.brief?.answer ||
			(t.brief && (!t.brief.sent || session(t, rooms)?.status === "failed")))
	)
		return state(t, rooms);
	if (t.due && t.due <= today) return t.due === today ? "Due today" : "Overdue";
}
export function Work({
	workspace,
	id,
	me,
	held,
	rooms,
	sessions,
	moreSessions,
}: {
	workspace: WorkspaceId;
	id: BoardId;
	me: PersonId;
	held: Held<typeof Board.contract, readonly ["snapshot"]>;
	rooms: Room[];
	sessions: ReactNode;
	moreSessions: ReactNode;
}) {
	const pinTarget = useContext(PinTarget);
	const action = useAction(held);
	const links = useLinks();
	const { write, manage } = held.can;
	const board: Snapshot = readBoard(held.data.snapshot);
	const { tasks, revision, decision } = board;
	const directory = useDirectory(workspace, id, me, rooms);
	const [selected, select] = useState("");
	const [deliveryError, report] = useState<string>();
	const [pinAt, startPin] = useState(0);
	const [mine, filter] = useState(false);
	const [list, layout] = useState(false);
	const [drag, dragging] = useState("");
	const active = tasks.find((t) => t.id === selected);
	const source = rooms.find((r) => r.id === decision?.source);
	const mineOnly = (t: Task) => (!t.unassigned && t.owner.person === me) || t.offer?.person === me;
	const visible = mine ? tasks.filter(mineOnly) : tasks;
	const [column, showColumn] = useState<Stage>("To do");
	const [composer, reset] = useState(0);
	const touch = useRef<{ x: number; y: number } | null>(null);
	const now = new Date();
	const today = new Date(now.valueOf() - now.getTimezoneOffset() * 60000).toISOString().slice(0, 10);
	// Don't turn every ordinary task into a notification. Put questions and
	// reviews before reminders, without changing the order of the board.
	const needs = write
		? tasks
				.flatMap((task) => {
					const reason = attention(task, me, rooms, today);
					return reason ? [{ task, reason }] : [];
				})
				.sort((a, b) => Number(!!b.task.brief?.answer) - Number(!!a.task.brief?.answer))
		: [];
	const required = new Set(needs.map(({ task }) => task.id));
	const unread = rooms.filter((r) => r.status === "unread").length;
	const columns = stages.map((stage) => ({ stage, group: visible.filter((t) => stageOf(t) === stage) }));

	const change: Change = async (command) => {
		if (!write) return false;
		if (command.op === "move" && command.stage === "Done") {
			const t = tasks.find((t) => t.id === command.id);
			if (
				t &&
				inFlight(t) &&
				!window.confirm(
					"Mark done? This will ignore later replies, not stop the agent. Use the session to stop it.",
				)
			)
				return false;
		}
		const result = await action.run((ctx) => write.change({ revision, command }, ctx));
		return result.kind === "done";
	};
	function open(task: string) {
		if (!task && active) showColumn(stageOf(active));
		report(undefined);
		select(task);
	}
	const detail =
		(selected === "pin" && manage) || active ? (
			<div key={selected} className="ro-detail">
				<button type="button" className="ro-link" onClick={() => open("")}>
					← Overview
				</button>
				<ErrorLine text={deliveryError} />
				<fieldset disabled={action.pending}>
					{selected === "pin" && manage ? (
						<form
							onSubmit={async (e) => {
								e.preventDefault();
								const f = new FormData(e.currentTarget);
								const source = rooms.find((r) => r.id === f.get("source"))?.id;
								const result = await action.run((ctx) =>
									manage.pin({ revision: pinAt, decision: { text: String(f.get("text")), source } }, ctx),
								);
								if (result.kind === "done") open("");
							}}
						>
							<h3>Pinned decision</h3>
							<label>
								Decision and reason
								<textarea maxLength={2000} name="text" defaultValue={decision?.text} />
							</label>
							<label>
								Source session (optional)
								<select name="source" defaultValue={source?.id ?? ""}>
									<option value="">No link</option>
									{rooms.map((r) => (
										<option key={r.id} value={r.id}>
											{r.name}
										</option>
									))}
								</select>
							</label>
							<p>
								Shared with board readers. A link does not grant session access. Leave the text empty to unpin.
							</p>
							{revision !== pinAt && (
								<p role="alert">
									The board changed. Return to Overview and check the latest decision before editing.
								</p>
							)}
							<button className="ro-primary" type="submit" disabled={revision !== pinAt}>
								Save decision
							</button>
						</form>
					) : (
						active && (
							<TaskDetail
								task={active}
								board={id}
								moreSessions={moreSessions}
								change={change}
								rooms={rooms}
								edit={!!write}
								me={me}
								manage={!!manage}
								close={() => open("")}
							/>
						)
					)}
				</fieldset>
				<ErrorLine text={action.error} />
			</div>
		) : null;
	const editDecision = () => {
		startPin(revision);
		open("pin");
	};
	return (
		<Directory.Provider value={directory}>
			{detail}
			{/* Keep the inline draft mounted when a card or decision is opened. */}
			<div hidden={!!detail}>
				<Pins
					target={detail ? null : pinTarget}
					manage={!!manage}
					workspace={workspace}
					rooms={rooms}
					pins={board.pins ?? []}
					change={change}
					pending={action.pending}
					moreSessions={moreSessions}
				/>
				{decision ? (
					<section className="ro-pin">
						<div className="ro-row">
							<strong>Pinned decision</strong>
							{manage && (
								<button type="button" className="ro-link ro-end" onClick={editDecision}>
									Edit
								</button>
							)}
						</div>
						<p className="ro-text">{decision.text}</p>
						<small>
							{decision.by.name} · {time(decision.at)}{" "}
							{source ? (
								<a href={source.href}>View source →</a>
							) : decision.source ? (
								" · Source unavailable or not loaded"
							) : null}
						</small>
					</section>
				) : !detail && manage && pinTarget ? (
					createPortal(
						<button type="button" className="ro-link" data-ro-pin="" onClick={editDecision}>
							Pin decision
						</button>,
						pinTarget,
					)
				) : null}
				{write && (
					<Composer
						key={composer}
						board={id}
						change={change}
						moreSessions={moreSessions}
						revision={revision}
						pending={action.pending}
						finish={(stage, task, error) => {
							reset((n) => n + 1);
							showColumn(stage);
							if (task && error) {
								open(task);
								report(error);
							}
						}}
					/>
				)}
				{needs.length > 0 && (
					<details className="ro-needs">
						<summary>
							Needs you · {needs.length}{" "}
							<small>
								{needs[0]?.reason} · {needs[0]?.task.title}
							</small>
						</summary>
						{needs.map(({ task, reason }) => (
							<button type="button" className="ro-attention" key={task.id} onClick={() => open(task.id)}>
								<span>{reason}</span>
								<strong>{task.title}</strong>
								<small>
									{task.brief?.answer?.text.slice(0, 100) ??
										(task.offer ? `From ${task.owner.name}` : (session(task, rooms)?.name ?? task.due))}
								</small>
								<span>→</span>
							</button>
						))}
					</details>
				)}
				<section data-ro-work={id} className="ro-work" aria-label="Project work">
					<div className="ro-row">
						<div className="ro-tabs">
							<button type="button" aria-pressed={!list} onClick={() => layout(false)}>
								Board
							</button>
							<button type="button" aria-pressed={list} onClick={() => layout(true)}>
								List
							</button>
						</div>
						<button className="ro-end" type="button" aria-pressed={mine} onClick={() => filter(!mine)}>
							Mine only
						</button>
						{!write && <small>Read only</small>}
					</div>
					<ErrorLine text={action.error} />
					{!list && (
						<fieldset className="ro-columns" aria-label="Board column">
							{columns.map(({ stage, group }) => (
								<button
									key={stage}
									type="button"
									data-column={stage}
									data-notice={group.some((t) => required.has(t.id)) ? "" : undefined}
									aria-pressed={column === stage}
									onClick={() => showColumn(stage)}
								>
									{stageLabel(stage)} <small>{group.length}</small>
								</button>
							))}
						</fieldset>
					)}
					<div
						className={list ? "ro-list" : "ro-board"}
						onTouchStart={(e) => {
							const point = e.touches[0];
							touch.current = e.touches.length === 1 && point ? { x: point.clientX, y: point.clientY } : null;
						}}
						onTouchEnd={(e) => {
							const start = touch.current,
								end = e.changedTouches[0];
							touch.current = null;
							if (list || !start || !end || e.touches.length) return;
							const dx = end.clientX - start.x,
								dy = end.clientY - start.y;
							if (Math.abs(dx) > 50 && Math.abs(dx) > Math.abs(dy) * 1.5) {
								const next = stages[stages.indexOf(column) + (dx < 0 ? 1 : -1)];
								if (next) showColumn(next);
							}
						}}
					>
						{columns.map(({ stage, group }) => {
							return (
								// biome-ignore lint/a11y/noStaticElementInteractions: optional drag shortcut; task buttons expose every move by keyboard.
								<section
									key={stage}
									data-stage={stage}
									data-current={column === stage ? "" : undefined}
									onDragOver={(e) => {
										if (drag) e.preventDefault();
									}}
									onDrop={(e) => {
										if (!drag) return;
										e.preventDefault();
										void change({ op: "move", stage, id: drag });
										dragging("");
									}}
								>
									<h4>
										{stageLabel(stage)} <small>{group.length}</small>
									</h4>
									{group.map((t) => {
										const can = !!write && me === t.owner.person;
										const status = state(t, rooms);
										const preview = cardPreview(t);
										return (
											<div className="ro-task" key={t.id} data-needs={required.has(t.id) ? "" : undefined}>
												{list && (
													<input
														type="checkbox"
														aria-label={`Complete ${t.title}`}
														disabled={!can || action.pending}
														checked={t.stage === "Done"}
														onChange={() =>
															change({
																op: "move",
																id: t.id,
																stage: t.stage === "Done" ? "To do" : "Done",
															})
														}
													/>
												)}
												<button
													type="button"
													draggable={!list && can}
													onDragStart={(e) => {
														e.dataTransfer.setData("text/plain", t.id);
														dragging(t.id);
													}}
													onDragEnd={() => dragging("")}
													onClick={() => {
														showColumn(stage);
														open(t.id);
													}}
												>
													<strong>{t.title}</strong>
													{preview && !list && <small className="ro-description">{preview}</small>}
													{status && (
														<span
															data-state={
																t.brief?.answer?.kind ??
																(t.brief?.sent ? session(t, rooms)?.status : undefined)
															}
														>
															{status}
														</span>
													)}
													{t.due && <small>{t.due}</small>}
												</button>
												<div className="ro-card-foot">
													{can ? (
														<Assignee task={t} change={change} pending={action.pending} />
													) : t.unassigned && write ? (
														<button
															className="ro-link"
															type="button"
															onClick={() =>
																change({ op: "assign", id: t.id, assignment: { kind: "me" } })
															}
														>
															Claim
														</button>
													) : (
														<small>
															{t.unassigned ? "Unassigned" : (session(t, rooms)?.name ?? t.owner.name)}
														</small>
													)}
													{!list && can && stage === "To do" && !t.offer && !t.agent && !t.unassigned && (
														<button
															className="ro-start ro-link"
															type="button"
															disabled={action.pending}
															aria-label={`Start ${t.title}`}
															onClick={async () => {
																if (await change({ op: "move", stage: "In progress", id: t.id }))
																	showColumn("In progress");
															}}
														>
															Start →
														</button>
													)}
													{!list && can && t.agent && !t.brief && stage !== "Done" && (
														<button type="button" className="ro-link" onClick={() => open(t.id)}>
															Open →
														</button>
													)}
												</div>
											</div>
										);
									})}
									{!group.length && <small className="ro-none">No tasks</small>}
								</section>
							);
						})}
					</div>
				</section>
				<details className="ro-fold ro-session-fold">
					<summary>
						Sessions{" "}
						<small>
							{rooms.length}
							{unread ? ` · ${unread} unread` : ""}
						</small>
					</summary>
					{sessions}
				</details>
				<Catchup board={board} id={id} me={me} workspace={workspace} />
				<div className="ro-row ro-footer">
					<a
						className="ro-end"
						data-ro-settings=""
						href={links.href({ kind: "thing", workspace, thing: id }, { kind: "settings" })}
					>
						Board settings
					</a>
				</div>
			</div>
		</Directory.Provider>
	);
}
function TaskDetail({
	task: t,
	board,
	change,
	rooms,
	edit,
	me,
	manage,
	close,
	moreSessions,
}: {
	task: Task;
	board: BoardId;
	change: Change;
	rooms: Room[];
	edit: boolean;
	me: PersonId;
	manage: boolean;
	close: () => void;
	moreSessions: ReactNode;
}) {
	const [editing, set] = useState(false);
	const [message, setMessage] = useState("");
	const mine = edit && t.owner.person === me;
	if (editing && mine) return <TaskForm task={t} change={change} close={() => set(false)} />;
	const id = t.id,
		room = session(t, rooms);
	return (
		<>
			<div className="ro-row">
				<h2>{t.title}</h2>
				{mine && (
					<button type="button" className="ro-link ro-end" onClick={() => set(true)}>
						Edit
					</button>
				)}
			</div>
			{t.instruction !== undefined
				? t.instruction !== t.title && (
						<div>
							<small>Instruction</small>
							<p className="ro-text" data-ro-instruction="">
								{t.instruction}
							</p>
						</div>
					)
				: t.description && <p className="ro-text">{t.description}</p>}
			<div className="ro-row ro-task-state">
				{mine ? (
					stages.map((stage) => (
						<button
							type="button"
							key={stage}
							aria-pressed={stage === stageOf(t)}
							disabled={stage === stageOf(t)}
							onClick={() => change({ op: "move", id, stage })}
						>
							{stageLabel(stage)}
						</button>
					))
				) : (
					<small>{stageLabel(stageOf(t))}</small>
				)}
				{mine ? (
					<div className="ro-row ro-target">
						Assigned to <Assignee task={t} change={change} pending={false} />
					</div>
				) : (
					<small>{t.unassigned ? "Unassigned" : (room?.name ?? t.owner.name)}</small>
				)}
				{t.unassigned && !mine && edit && (
					<button type="button" onClick={() => change({ op: "assign", id, assignment: { kind: "me" } })}>
						Claim
					</button>
				)}
				{t.due && <small>Due {t.due}</small>}
			</div>
			{mine && moreSessions}
			{t.agent && (
				<div className="ro-row">
					<strong>{state(t, rooms)}</strong>
					{room ? <a href={room.href}>Open {room.name} →</a> : <small>Session not loaded or unavailable.</small>}
				</div>
			)}
			{room?.status === "failed" && inFlight(t) && room.reason && <small>Session: {room.reason}</small>}
			{inFlight(t) && mine && (
				<small>
					Edits stay on the board until you send them. Reassigning or completing this ticket does not stop the
					session.
				</small>
			)}
			{t.offer && (
				<div className="ro-row">
					<span>
						{t.owner.name} offered this to {t.offer.name}
					</span>
					{edit && t.offer.person === me && (
						<button type="button" className="ro-primary" onClick={() => change({ op: "accept", id })}>
							Accept
						</button>
					)}
					{edit && (mine || t.offer.person === me) && (
						<button type="button" onClick={() => change({ op: "decline", id })}>
							{mine ? "Withdraw" : "Decline"}
						</button>
					)}
				</div>
			)}
			{t.note && (
				<div className="ro-note">
					<small>Board notes</small>
					<p className="ro-text">{t.note}</p>
				</div>
			)}
			{t.link && (
				<a href={t.link} rel="noreferrer" target="_blank">
					{t.link} ↗
				</a>
			)}
			<Discussion
				text={message}
				set={setMessage}
				task={t}
				rooms={rooms}
				board={board}
				change={change}
				mine={mine}
				write={edit}
			/>
			{mine && t.stage === "Done" && (
				<details>
					<summary>Remove completed task</summary>
					<button
						type="button"
						onClick={async () => {
							if (await change({ op: "remove", id })) close();
						}}
					>
						Delete task and conversation
					</button>
				</details>
			)}
			{!mine && manage && !t.unassigned && (
				<details>
					<summary>Recover task as editor</summary>
					<p>
						Take ownership if the owner is unavailable. This closes outstanding offers and requests, not active
						runs.
					</p>
					<button type="button" onClick={() => change({ op: "reclaim", id })}>
						Take ownership
					</button>
				</details>
			)}
		</>
	);
}

function Catchup({ board, id, me, workspace }: { board: Snapshot; id: BoardId; me: PersonId; workspace: WorkspaceId }) {
	const selection = useSelection(BoardRows, { workspace });
	const hold = useHeld(MyMarks, {}, []);
	const marks = hold.kind === "ready" ? hold.held : undefined;
	const action = useAction(marks);
	const row = selection.kind === "ready" ? selection.rows.find((r) => r.row === id) : undefined;
	const value = row?.marks[Seen.name];
	const seen = typeof value === "number" ? value : 0;
	const unread = board.activity.filter((a, i) => a.person !== me && board.revision - i > seen);

	if (!board.activity.length) return null;
	return (
		<details className="ro-log ro-fold">
			<summary>
				Project activity <small>{row && unread.length ? `${unread.length} new` : board.activity.length}</small>
			</summary>
			<div className="ro-row">
				{row && unread.length > 0 && <strong>Since you left · {unread.length}</strong>}
				{marks && row && unread.length > 0 && (
					<button
						type="button"
						disabled={action.pending}
						className="ro-link ro-end"
						onClick={() =>
							action.run((ctx) =>
								marks.plain.set({ workspace, row: id, mark: Seen.name, value: board.revision }, ctx),
							)
						}
					>
						Mark all seen
					</button>
				)}
			</div>
			<ErrorLine text={action.error} />
			{board.activity.map((a, i) => (
				<div className="ro-entry" key={`${a.at}-${i}`}>
					<span>{a.what}</span>
					<small>
						{a.by} · {time(a.at)}
					</small>
				</div>
			))}
		</details>
	);
}
