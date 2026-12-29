import { MyMarks, type PersonId, type SessionId, type WorkspaceId } from "@earendil-works/pi-roam/v1";
import { ErrorLine, type Held, useAction, useHeld, useLinks, useSelection } from "@earendil-works/pi-roam/v1/web";
import type { SessionStatus } from "@earendil-works/pi-roam/v1/web/sessions";
import { type ReactNode, useState } from "react";
import { BriefEditor } from "./brief.tsx";
import { type Board, type BoardId, BoardRows, type Command, Seen, type Stage } from "./contract.ts";
import type { Member, Snapshot, Task } from "./model.ts";

export type Room = { id: SessionId; name: string; status: SessionStatus; reason: string | undefined; href: string };
export type Change = (command: Command) => Promise<boolean>;
const stages: Stage[] = ["To do", "In progress", "Done"];
const time = (at: number) => new Date(at).toLocaleString(undefined, { dateStyle: "medium", timeStyle: "short" });
function priority(t: Task, me: PersonId) {
	return t.offer?.person === me ? 0 : t.brief?.answer ? 1 : t.stage === "In progress" ? 2 : 3;
}
function state(t: Task) {
	return t.offer
		? `Offered to ${t.offer.name}`
		: t.brief?.answer?.kind === "question"
			? "Pi needs an answer"
			: t.brief?.answer
				? "Draft ready"
				: t.brief
					? t.brief.sent
						? "Waiting for Pi"
						: "Ready to send"
					: t.saved
						? "Draft saved"
						: "";
}
export function Work({
	workspace,
	id,
	me,
	held,
	rooms,
	sessions,
}: {
	workspace: WorkspaceId;
	id: BoardId;
	me: PersonId;
	held: Held<typeof Board.contract, readonly ["snapshot"]>;
	rooms: Room[];
	sessions: ReactNode;
}) {
	const action = useAction(held);
	const links = useLinks();
	const { write, manage } = held.can;
	const board: Snapshot = JSON.parse(held.data.snapshot);
	const { tasks, revision, decision, members } = board;
	const [selected, select] = useState("");
	const [pinAt, startPin] = useState(0);
	const [mine, filter] = useState(false);
	const [list, layout] = useState(false);
	const [drag, dragging] = useState("");
	const active = tasks.find((t) => t.id === selected);
	const source = rooms.find((r) => r.id === decision?.source);
	const mineOnly = (t: Task) => t.owner.person === me || t.offer?.person === me;
	const visible = mine ? tasks.filter(mineOnly) : tasks;
	const pending = tasks.filter((t) => mineOnly(t) && t.stage !== "Done" && t.brief?.answer);
	const next = tasks
		.filter((t) => mineOnly(t) && t.stage !== "Done" && !t.brief && (!t.offer || t.offer.person === me))
		.sort((a, b) => priority(a, me) - priority(b, me) || (a.due || "z").localeCompare(b.due || "z"))[0];
	const joined = members.some((m) => m.person === me);
	const change: Change = async (command) => {
		if (!write) return false;
		const result = await action.run((ctx) => write.change({ revision, command }, ctx));
		return result.kind === "done";
	};
	function open(task: string) {
		select(task);
	}
	if (selected && ((selected === "add" && write) || (selected === "pin" && manage) || active)) {
		return (
			<div key={selected} className="ro-detail">
				<button type="button" className="ro-link" onClick={() => open("")}>
					← Overview
				</button>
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
					) : active ? (
						<TaskDetail
							task={active}
							board={id}
							members={members}
							change={change}
							rooms={rooms}
							edit={!!write}
							me={me}
							manage={!!manage}
							close={() => open("")}
						/>
					) : (
						<TaskForm change={change} close={() => open("")} />
					)}
				</fieldset>
				<ErrorLine text={action.error} />
			</div>
		);
	}
	return (
		<>
			<section className="ro-pin">
				<div className="ro-row">
					<strong>Pinned decision</strong>
					{manage && (
						<button
							type="button"
							className="ro-link ro-end"
							onClick={() => {
								startPin(revision);
								open("pin");
							}}
						>
							{decision ? "Edit" : "Pin decision"}
						</button>
					)}
				</div>
				{decision ? (
					<>
						<p className="ro-text">{decision.text}</p>
						<small>
							{decision.by.name} · {time(decision.at)}{" "}
							{source ? (
								<a href={source.href}>View source →</a>
							) : decision.source ? (
								" · Source unavailable or not loaded"
							) : null}
						</small>
					</>
				) : (
					<p>No decision pinned.</p>
				)}
			</section>
			{pending.map((t) => (
				<section className="ro-brief" data-state={t.brief?.answer?.kind} key={t.id}>
					<div className="ro-row">
						<strong>
							{state(t)} · {t.title}
						</strong>
						<button className="ro-primary ro-end" type="button" onClick={() => open(t.id)}>
							Review →
						</button>
					</div>
					<p>{t.brief?.answer?.text.slice(0, 200)}</p>
				</section>
			))}
			<Catchup board={board} id={id} me={me} workspace={workspace} />
			<div className="ro-split">
				{sessions}
				<section>
					<h3>Up next for you</h3>
					{next ? (
						<>
							<small>
								{state(next) || next.stage} {next.due && `· ${next.due}`}
							</small>
							<h4>{next.title}</h4>
							<p>{next.note.slice(0, 200)}</p>
							<button type="button" className="ro-primary" onClick={() => open(next.id)}>
								Open task →
							</button>
						</>
					) : (
						<p>
							{pending.length
								? "Review Pi’s response above before continuing."
								: tasks.some((t) => t.owner.person === me && t.brief)
									? "Open your brief in Project work to check its status."
									: "No tasks waiting for you."}
						</p>
					)}
				</section>
			</div>
			<section className="ro-work">
				<div className="ro-row">
					<h3>Project work</h3>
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
					{write ? (
						<button data-new-task="" type="button" className="ro-primary" onClick={() => open("add")}>
							+ Add task
						</button>
					) : (
						<small>Read only</small>
					)}
				</div>
				<ErrorLine text={action.error} />
				<div className={list ? "ro-list" : "ro-board"}>
					{stages.map((stage) => {
						const group = visible.filter((t) => t.stage === stage);
						return (
							// biome-ignore lint/a11y/noStaticElementInteractions: optional drag shortcut; task buttons expose every move by keyboard.
							<section
								key={stage}
								data-stage={stage}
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
									{stage} <small>{group.length}</small>
								</h4>
								{group.map((t) => {
									const can = !!write && me === t.owner.person && !t.offer && !t.brief;
									return (
										<div className="ro-task" key={t.id}>
											{list && (
												<input
													type="checkbox"
													aria-label={`Complete ${t.title}`}
													disabled={!can || action.pending}
													checked={t.stage === "Done"}
													onChange={() =>
														change({ op: "move", id: t.id, stage: t.stage === "Done" ? "To do" : "Done" })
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
												onClick={() => open(t.id)}
											>
												<strong>{t.title}</strong>
												{state(t) && <span data-state={t.brief?.answer?.kind}>{state(t)}</span>}
												<small>
													{t.owner.name}
													{me === t.owner.person ? " (you)" : ""}
													{t.due && ` · ${t.due}`}
												</small>
											</button>
										</div>
									);
								})}
								{!group.length && <small>Nothing here</small>}
							</section>
						);
					})}
				</div>
				<div className="ro-row">
					{write && (
						<button
							type="button"
							className="ro-link"
							disabled={action.pending}
							onClick={() => change({ op: joined ? "leave" : "join" })}
						>
							{joined ? "Leave handover list" : "Make me available for handovers"}
						</button>
					)}
					<a
						className="ro-end"
						data-ro-settings=""
						href={links.href({ kind: "thing", workspace, thing: id }, { kind: "settings" })}
					>
						Board settings
					</a>
				</div>
			</section>
		</>
	);
}
function TaskForm({ task, change, close }: { task?: Task; change: Change; close: () => void }) {
	return (
		<form
			onSubmit={async (e) => {
				e.preventDefault();
				const data = new FormData(e.currentTarget);
				const fields = {
					title: String(data.get("title")),
					note: String(data.get("note")),
					due: String(data.get("due")),
				};
				if (await change(task ? { op: "edit", id: task.id, ...fields } : { op: "add", ...fields })) close();
			}}
		>
			<h3>{task ? "Edit task" : "New task"}</h3>
			<label>
				Title
				<input required name="title" maxLength={160} defaultValue={task?.title} />
			</label>
			<label>
				Notes
				<textarea name="note" maxLength={2000} defaultValue={task?.note} />
			</label>
			<label>
				Due date
				<input name="due" type="date" defaultValue={task?.due} />
			</label>
			<button type="submit" className="ro-primary">
				{task ? "Save changes" : "Add task for me"}
			</button>
		</form>
	);
}
function TaskDetail({
	task: t,
	board,
	members,
	change,
	rooms,
	edit,
	me,
	manage,
	close,
}: {
	task: Task;
	board: BoardId;
	members: Member[];
	change: Change;
	rooms: Room[];
	edit: boolean;
	me: PersonId;
	manage: boolean;
	close: () => void;
}) {
	const [editing, set] = useState(false);
	const mine = edit && t.owner.person === me;
	const free = mine && !t.offer && !t.brief;
	if (editing && free) return <TaskForm task={t} change={change} close={() => set(false)} />;
	const id = t.id;
	return (
		<>
			<h2>{t.title}</h2>
			<small>
				{t.owner.name} · {t.stage} {t.due && `· ${t.due}`}
			</small>
			<p className="ro-text">{t.note}</p>
			{free && (
				<div className="ro-row">
					{stages.map((stage) => (
						<button
							type="button"
							aria-pressed={stage === t.stage}
							key={stage}
							disabled={stage === t.stage}
							onClick={() => change({ op: "move", id, stage })}
						>
							{stage}
						</button>
					))}
					<button type="button" className="ro-link" onClick={() => set(true)}>
						Edit
					</button>
				</div>
			)}
			{t.saved && (
				<section className="ro-saved">
					<strong>
						Draft saved by {t.saved.by.name} · {time(t.saved.at)}
					</strong>
					<p className="ro-text">{t.saved.text}</p>
					<small>Not published. Task status is separate.</small>
				</section>
			)}
			{t.offer ? (
				<div className="ro-row">
					<p>Offered to {t.offer.name}</p>
					{edit && t.offer.person === me && (
						<button type="button" className="ro-primary" onClick={() => change({ op: "accept", id })}>
							Accept handover
						</button>
					)}
					{(mine || (edit && t.offer.person === me)) && (
						<button type="button" onClick={() => change({ op: "decline", id })}>
							{mine ? "Withdraw" : "Decline"}
						</button>
					)}
				</div>
			) : (
				t.stage !== "Done" && <BriefEditor task={t} board={board} rooms={rooms} change={change} mine={mine} />
			)}
			{free && t.stage !== "Done" && (
				<details>
					<summary>Hand over</summary>
					<p>
						Only people who joined this board’s handover list appear here. You stay responsible until accepted.
					</p>
					{members
						.filter((p) => p.person !== me)
						.map((p) => (
							<button
								type="button"
								key={p.person}
								onClick={() => change({ op: "offer", id, recipient: p.person })}
							>
								Offer to {p.name}
							</button>
						))}
				</details>
			)}
			{free && t.stage === "Done" && (
				<details>
					<summary>Remove completed task</summary>
					<button
						type="button"
						onClick={async () => {
							if (await change({ op: "remove", id })) close();
						}}
					>
						Delete task and saved draft
					</button>
				</details>
			)}
			{!mine && manage && (
				<details>
					<summary>Recover task as editor</summary>
					<p>
						Take ownership if the owner is unavailable. This closes outstanding offers and briefs, not active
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
	const [all, setAll] = useState(false);
	if (!board.activity.length) return null;
	const list = all ? board.activity : row ? unread.slice(0, 3) : [];
	return (
		<section className="ro-log">
			<div className="ro-row">
				<strong>{row && unread.length ? `Since you left · ${unread.length}` : "Board activity"}</strong>
				<button className="ro-link" type="button" aria-expanded={all} onClick={() => setAll(!all)}>
					{all ? "Show less" : `All activity (${board.activity.length})`}
				</button>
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
			{list.map((a, i) => (
				<div className="ro-entry" key={`${a.at}-${i}`}>
					<span>{a.what}</span>
					<small>
						{a.by} · {time(a.at)}
					</small>
				</div>
			))}
		</section>
	);
}
