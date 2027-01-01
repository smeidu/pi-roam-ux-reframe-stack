import { Button, SegmentedControl } from "@earendil-works/elanor-react";
import { MyMarks, type PersonId, type SessionId, type WorkspaceId } from "@earendil-works/pi-roam/v1";
import { ErrorLine, type Held, useAction, useHeld, useLinks, useSelection } from "@earendil-works/pi-roam/v1/web";
import type { SessionStatus } from "@earendil-works/pi-roam/v1/web/sessions";
import { createContext, type ReactNode, useContext, useLayoutEffect, useMemo, useRef, useState } from "react";
import { Assignee, Directory, inFlight, useDirectory } from "./assignment.tsx";
import { Discussion } from "./brief.tsx";
import { type Board, type BoardId, BoardRows, type Command, FirstSave, Seen, type Stage } from "./contract.ts";
import { cardPreview, empty, readBoard, type Snapshot, stageLabel, stageOf, type Task } from "./model.ts";
import { Pins } from "./pins.tsx";
import { Composer, TaskForm } from "./task-form.tsx";
import { History, Review, Team, time } from "./team.tsx";
import { Update } from "./update.tsx";

// Keep the pin action tied to the selected board’s permissions and revision,
// even when it appears beside New Session in the project header.
export const PinTarget = createContext<HTMLSpanElement | null>(null);
export type Room = { id: SessionId; name: string; status: SessionStatus; reason: string | undefined; href: string };
export type Change = (command: Command, reserved?: BoardId) => Promise<BoardId | false>;
const labels = { home: "Briefing", board: "Board", update: "Update me" };
export type Section = keyof typeof labels;
export function Tabs({
	view,
	switchTo,
	children,
}: {
	view: Section;
	switchTo: (v: Section) => void;
	children?: ReactNode;
}) {
	return (
		<div className="ro-mode ro-row">
			<nav className="ro-tabs" aria-label="Overview views">
				{(["home", "board", "update"] as const).map((v) => (
					<button
						type="button"
						key={v}
						data-ro-view={v}
						data-ro-update={v === "update" ? "" : undefined}
						aria-pressed={view === v}
						onClick={() => switchTo(v)}
					>
						{labels[v]}
					</button>
				))}
			</nav>
			{view !== "update" && children}
		</div>
	);
}
const stages: Stage[] = ["To do", "In progress", "Done"];

function session(t: Task, rooms: Room[]) {
	return rooms.find((r) => r.id === t.agent);
}
function state(t: Task, rooms: Room[]) {
	if (t.review) return `${t.review.accepted ? "Reviewing" : "Review requested"} · ${t.review.reviewer.name}`;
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
	if (t.review?.reviewer.person === me) return t.review.accepted ? "Reviewing" : "Review request";
	if (t.offer?.person === me) return "Handover";
	if (t.stage === "Done" || t.owner.person !== me || t.unassigned) return;
	if (
		!t.reviewed &&
		(t.reviewed === false ||
			t.brief?.answer ||
			(t.brief && (!t.brief.sent || session(t, rooms)?.status === "failed")))
	)
		return state({ ...t, review: undefined }, rooms);
	if (t.due && t.due <= today) return t.due === today ? "Due today" : "Overdue";
}
export function Work({
	create,
	workspace,
	id,
	me,
	held,
	rooms,
	sessions,
	moreSessions,
}: {
	workspace: WorkspaceId;
	create: boolean;
	id: BoardId | undefined;
	me: PersonId;
	held?: Held<typeof Board.contract, readonly ["snapshot"]>;
	rooms: Room[];
	sessions: ReactNode;
	moreSessions: ReactNode;
}) {
	const pinTarget = useContext(PinTarget);
	const action = useAction();
	const links = useLinks();
	const setup = useHeld(FirstSave, create ? { workspace } : undefined, []);
	const start = setup.kind === "ready" ? setup.held.plain : undefined;
	const write = !!held?.can.write || (!id && create && !!start);
	const manage = !!held?.can.manage || (!id && create && !!start);
	const snapshot = held?.data.snapshot;
	const board = useMemo(() => (snapshot ? readBoard(snapshot) : empty()), [snapshot]);
	const { tasks, revision, decision } = board;
	const directory = useDirectory(workspace, id, me, rooms);
	const [selected, select] = useState("");
	const [deliveryError, report] = useState<string>();
	const [pinAt, startPin] = useState(0);
	const [mine, filter] = useState(false);
	const [view, viewAs] = useState<Section>("home");
	const home = view === "home";
	const [list, setList] = useState(false);
	const [compose, showForm] = useState(false);
	const top = useRef<HTMLDivElement>(null);
	const [notes, draft] = useState<Record<string, string>>({});
	const selection = useSelection(BoardRows, { workspace });
	const row = selection.kind === "ready" ? selection.rows.find((r) => r.row === id) : undefined;
	const marker = row?.marks[Seen.name];
	const seen = typeof marker === "number" ? marker : 0;
	function switchTo(next: typeof view) {
		viewAs(next);
		if (next === "board" && !columns.some((c) => c.stage === column && c.group.length))
			showColumn(columns.find((c) => c.group.length)?.stage ?? "To do");
	}

	const [drag, dragging] = useState("");
	const active = tasks.find((t) => t.id === selected);
	const source = rooms.find((r) => r.id === decision?.source);
	const mineOnly = (t: Task) =>
		(!t.unassigned && t.owner.person === me) || t.offer?.person === me || t.review?.reviewer.person === me;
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
				.sort((a, b) => priority(b.task) - priority(a.task))
		: [];
	function priority(t: Task) {
		return t.review?.reviewer.person === me || t.offer?.person === me ? 3 : t.brief?.answer ? 2 : t.brief ? 1 : 0;
	}
	const required = new Set(needs.map(({ task }) => task.id));
	const unread = rooms.filter((r) => r.status === "unread").length;
	const columns = stages.map((stage) => ({ stage, group: visible.filter((t) => stageOf(t) === stage) }));

	const underway = tasks.filter((t) => stageOf(t) === "In progress");
	const resume = tasks
		.filter((t) => !required.has(t.id) && t.stage !== "Done")
		.sort((a, b) => Number(stageOf(b) === "In progress") - Number(stageOf(a) === "In progress"));
	const queue = [...needs.map((n) => n.task), ...resume];
	// Stay with the pending decisions while there is another one to consider.
	const cycle = needs.length > 1 && required.has(selected) ? queue.slice(0, needs.length) : queue;
	const next = cycle.length ? cycle[(cycle.findIndex((t) => t.id === selected) + 1) % cycle.length] : undefined;
	const change: Change = async (command, reserved) => {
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
		const result = await action.run(async (ctx) => {
			if (id && held?.can.write) {
				await held.can.write.change({ revision, command }, ctx);
				return id;
			}
			if (start && !id) {
				if (command.op === "sent" && reserved) {
					await start.sent({ board: reserved, id: command.id, request: command.request }, ctx);
					return reserved;
				}
				return start.save(command, ctx);
			}
			return false as const;
		});
		return result.kind === "done" ? result.value : false;
	};
	useLayoutEffect(() => {
		if (!selected) return;
		const el = top.current;
		el?.querySelector<HTMLButtonElement>(".ro-detail > button")?.focus({ preventScroll: true });
		el?.querySelector(".ro-reader nav [aria-pressed=true]")?.scrollIntoView({ block: "nearest", inline: "nearest" });
	}, [selected]);
	function open(task: string) {
		if (!task && active) showColumn(stageOf(active));
		report(undefined);
		select(task);
		top.current?.closest(".ro-overview")?.scrollTo(0, 0);
	}
	const connecting = create && !!id && !held;
	const editingDecision = selected === "pin" && (manage || connecting);
	const detail =
		editingDecision || active ? (
			<div key={selected} className="ro-detail">
				<button type="button" className="ro-link" onClick={() => open("")}>
					← {labels[view]}
				</button>
				<ErrorLine text={deliveryError} />
				<fieldset disabled={action.pending || connecting}>
					{editingDecision ? (
						<form
							onSubmit={async (e) => {
								e.preventDefault();
								const f = new FormData(e.currentTarget);
								const source =
									f.get("source") === decision?.source
										? decision.source
										: rooms.find((r) => r.id === f.get("source"))?.id;
								const value = { text: String(f.get("text")), source };
								const result = await action.run(async (ctx) => {
									if (held?.can.manage) return held.can.manage.pin({ revision: pinAt, decision: value }, ctx);
									if (!id && start) return start.save({ op: "pin", decision: value }, ctx);
									throw Error("Decision unavailable");
								});
								if (result.kind === "done") open("");
							}}
						>
							<h3>Pinned decision</h3>
							<label>
								Decision and reason
								<textarea maxLength={2000} name="text" required={!decision} defaultValue={decision?.text} />
							</label>
							<label>
								Source session (optional)
								<select name="source" defaultValue={decision?.source ?? ""}>
									<option value="">No link</option>
									{decision?.source && !source && (
										<option value={decision.source}>Keep current source (not loaded)</option>
									)}
									{rooms.map((r) => (
										<option key={r.id} value={r.id}>
											{r.name}
										</option>
									))}
								</select>
							</label>
							<p>
								Shared with board readers. A link does not grant session access.{" "}
								{decision && "Leave the text empty to unpin."}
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
								message={notes[active.id] ?? ""}
								setMessage={(fn) =>
									draft((all) => ({
										...all,
										[active.id]: typeof fn === "function" ? fn(all[active.id] ?? "") : fn,
									}))
								}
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
	function briefing() {
		return (
			<>
				<section className="ro-brief-heading">
					<small>Project briefing</small>
					<h2>
						{needs.length
							? needs.length === 1
								? "One thing needs you."
								: `${["", "", "Two", "Three", "Four", "Five"][needs.length] ?? needs.length} things need you.`
							: !tasks.length
								? "A fresh start."
								: write
									? tasks.some((t) => t.stage !== "Done")
										? "Ready when you are."
										: "You’re caught up."
									: "At a glance."}
					</h2>
					<p>
						{!tasks.length
							? write
								? "Tasks, pins and check-ins are shared with board readers."
								: "No tasks yet."
							: `${underway.length} in progress · ${tasks.filter((t) => stageOf(t) === "To do").length} to do · ${rooms.length} session${rooms.length === 1 ? "" : "s"}`}
					</p>
				</section>
				<div className="ro-home">
					<section>
						{needs.length > 0 && (
							<>
								<h3>Needs you</h3>
								{needs.slice(0, 4).map(({ task: t, reason }) => {
									const human = t.review?.reviewer.person === me || t.offer?.person === me;
									const room = session(t, rooms);
									const answer = !t.reviewed ? t.brief?.answer : undefined;
									return (
										<button
											key={t.id}
											className="ro-call"
											type="button"
											data-topic={human ? "person" : (answer?.kind ?? "due")}
											onClick={() => open(t.id)}
										>
											<i aria-hidden="true">
												{human
													? t.owner.name.slice(0, 1)
													: answer?.kind === "question"
														? "?"
														: answer
															? "✦"
															: "!"}
											</i>
											<span>
												<small>
													{reason} · {human ? t.owner.name : (room?.name ?? t.due ?? "Ticket")}
												</small>
												<strong>{t.title}</strong>
												<span className="ro-description">{human ? t.review?.text : answer?.text}</span>
											</span>
											<b>
												{human
													? t.review
														? "Review"
														: "Open"
													: answer?.kind === "question"
														? "Answer"
														: answer
															? "Review"
															: "Open"}{" "}
												→
											</b>
										</button>
									);
								})}
								{needs.length > 4 && (
									<button className="ro-link" type="button" onClick={() => open(needs[0]?.task.id ?? "")}>
										All {needs.length} in Focus →
									</button>
								)}
							</>
						)}
						{resume.length > 0 && (
							<>
								<div className="ro-row ro-resume">
									<h3>Pick up where you left off</h3>
									<button className="ro-end ro-link" type="button" onClick={() => switchTo("board")}>
										View board →
									</button>
								</div>
								{resume.slice(0, 4).map((t) => (
									<button className="ro-continue" type="button" onClick={() => open(t.id)} key={t.id}>
										<small>{state(t, rooms) || stageLabel(stageOf(t))}</small>
										<strong>{t.title}</strong>
										<small>{t.unassigned ? "Unassigned" : (session(t, rooms)?.name ?? t.owner.name)}</small>
									</button>
								))}
							</>
						)}
						{!needs.length && !resume.length && sessions}
					</section>
					<aside>
						<Team board={board} me={me} write={!!write} change={change} pending={action.pending} />
						{board.activity.length > 0 && (
							<section className="ro-latest">
								<h3>Latest changes</h3>
								{board.activity.slice(0, 3).map((a, i) => (
									<div key={`${a.at}-${i}`}>
										{a.task && tasks.some((t) => t.id === a.task) ? (
											<button type="button" className="ro-link" onClick={() => open(a.task ?? "")}>
												{a.what}
											</button>
										) : (
											<p>{a.what}</p>
										)}
										<small>
											{a.by} · {time(a.at)}
										</small>
									</div>
								))}
							</section>
						)}
					</aside>
				</div>
			</>
		);
	}
	function studio() {
		return (
			<>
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
									{(task.review?.reviewer.person === me ? task.review.text : task.brief?.answer?.text)?.slice(
										0,
										100,
									) ?? (task.offer ? `From ${task.owner.name}` : (session(task, rooms)?.name ?? task.due))}
								</small>
								<span>→</span>
							</button>
						))}
					</details>
				)}
				<section className="ro-work" aria-label="Project work">
					<div className="ro-row">
						<strong>
							{visible.length} task{visible.length === 1 ? "" : "s"}
						</strong>
						<div className="ro-actions ro-end ro-board-actions">
							<Button
								hierarchy="secondary"
								density="compact"
								data-ro-mine=""
								type="button"
								aria-pressed={mine}
								onClick={() => {
									const subset = mine ? tasks : tasks.filter(mineOnly);
									if (!subset.some((t) => stageOf(t) === column))
										showColumn(subset[0] ? stageOf(subset[0]) : "To do");
									filter(!mine);
								}}
							>
								Mine only
							</Button>
							<SegmentedControl.Root
								className="ro-layout"
								aria-label="Board layout"
								density="compact"
								value={[list ? "list" : "kanban"]}
								onValueChange={([next]) => {
									if (next) setList(next === "list");
								}}
							>
								<SegmentedControl.Item value="kanban" data-ro-layout="kanban">
									Kanban View
								</SegmentedControl.Item>
								<SegmentedControl.Item value="list" data-ro-layout="list">
									List View
								</SegmentedControl.Item>
							</SegmentedControl.Root>
						</div>
					</div>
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
						style={
							list || !visible.length
								? undefined
								: {
										gridTemplateColumns: columns
											.map((c) => (c.group.length ? "minmax(0,1fr)" : "minmax(5rem,10%)"))
											.join(" "),
									}
						}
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
									data-empty={!group.length ? "" : undefined}
									data-solo={columns.filter((c) => c.group.length).length === 1 ? "" : undefined}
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
										const status =
											t.review?.reviewer.person === me
												? t.review.accepted
													? "Your review"
													: "Review requested from you"
												: state(t, rooms);
										const preview = required.has(t.id)
											? (t.review?.text ?? t.brief?.answer?.text)
											: cardPreview(t);
										return (
											<div className="ro-task" key={t.id} data-needs={required.has(t.id) ? "" : undefined}>
												{list && (
													<input
														type="checkbox"
														aria-label={`Complete ${t.title}`}
														disabled={!can || action.pending || !!t.review}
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
													{!list &&
														!required.has(t.id) &&
														can &&
														stage === "To do" &&
														!t.offer &&
														!t.agent &&
														!t.unassigned && (
															<button
																className="ro-start ro-link"
																type="button"
																disabled={action.pending}
																aria-label={`Start ${t.title}`}
																onClick={async () => {
																	if (
																		await change({
																			op: "move",
																			stage: "In progress",
																			id: t.id,
																		})
																	)
																		showColumn("In progress");
																}}
															>
																Start →
															</button>
														)}
													{!list && required.has(t.id) && (
														<button type="button" className="ro-link" onClick={() => open(t.id)}>
															{t.review?.reviewer.person === me
																? "Review"
																: t.brief?.answer?.kind === "question"
																	? "Answer"
																	: t.brief?.answer
																		? "Review"
																		: "Open"}{" "}
															→
														</button>
													)}
													{!list &&
														!required.has(t.id) &&
														can &&
														t.agent &&
														!t.brief &&
														stage !== "Done" && (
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
			</>
		);
	}
	return (
		<Directory.Provider value={directory}>
			<div data-ro-work={id} data-ro-empty={!id ? "" : undefined} ref={top}>
				{active ? (
					<>
						<section className="ro-focus-heading">
							<div>
								<small>Focus · {needs.length} pending</small>
								<h3>One at a time.</h3>
							</div>
							{next && next !== active && (
								<button className="ro-end" type="button" onClick={() => open(next.id)}>
									Next →
								</button>
							)}
						</section>
						<div className="ro-reader">
							<nav aria-label="Focus queue">
								{(queue.includes(active) ? queue : [active, ...queue]).map((t) => (
									<button type="button" key={t.id} aria-pressed={t === active} onClick={() => open(t.id)}>
										<small>{needs.find((n) => n.task === t)?.reason ?? stageLabel(stageOf(t))}</small>
										<strong>{t.title}</strong>
									</button>
								))}
							</nav>
							{detail}
						</div>
					</>
				) : (
					detail
				)}
				<div className="ro-content" hidden={!!detail}>
					<Pins
						hasDecision={!!decision}
						editDecision={editDecision}
						target={detail ? null : pinTarget}
						manage={!!manage}
						workspace={workspace}
						rooms={rooms}
						pins={board.pins ?? []}
						change={change}
						pending={action.pending}
						moreSessions={moreSessions}
					/>
					<Tabs view={view} switchTo={switchTo}>
						<div className="ro-actions ro-end">
							{write ? (
								<Button
									hierarchy="secondary"
									density="compact"
									data-ro-new=""
									type="button"
									aria-expanded={compose}
									onClick={() => {
										showForm(!compose);
										if (!compose)
											requestAnimationFrame(() =>
												top.current?.querySelector<HTMLTextAreaElement>("[data-new-task]")?.focus(),
											);
									}}
								>
									{compose ? "Hide draft" : "New task"}
								</Button>
							) : (
								<small>Read only</small>
							)}
						</div>
					</Tabs>
					<ErrorLine text={action.error} />
					<div hidden={!compose || view === "update"}>
						{(write || connecting) && (
							<Composer
								key={composer}
								change={change}
								moreSessions={moreSessions}
								revision={revision}
								pending={action.pending || !write}
								finish={(stage, task, error) => {
									reset((n) => n + 1);
									showColumn(stage);
									showForm(false);
									viewAs("board");
									filter(false);
									if (task && error) {
										open(task);
										report(error);
									}
								}}
							/>
						)}
					</div>
					{view === "update" ? (
						<Update
							change={write ? change : undefined}
							pending={action.pending}
							workspace={workspace}
							board={board}
							seen={seen}
							open={open}
							activity={id && <Catchup board={board} id={id} me={me} workspace={workspace} />}
						/>
					) : (
						<>
							{home ? briefing() : studio()}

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
							) : null}
							<History board={board} rooms={rooms} />
							{(!home || needs.length + resume.length > 0) && (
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
							)}

							{id && held && (
								<div className="ro-row ro-footer">
									<a
										className="ro-end"
										data-ro-settings=""
										href={links.href({ kind: "thing", workspace, thing: id }, { kind: "settings" })}
									>
										Board settings
									</a>
								</div>
							)}
						</>
					)}
				</div>
			</div>
		</Directory.Provider>
	);
}
function TaskDetail({
	task: t,
	message,
	setMessage,
	change,
	rooms,
	edit,
	me,
	manage,
	close,
	moreSessions,
}: {
	task: Task;
	message: string;
	setMessage: React.Dispatch<React.SetStateAction<string>>;

	change: Change;
	rooms: Room[];
	edit: boolean;
	me: PersonId;
	manage: boolean;
	close: () => void;
	moreSessions: ReactNode;
}) {
	const [editing, set] = useState(false);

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
			{t.brief?.answer && (
				<section className="ro-answer" data-entry={t.brief.answer.kind} data-kind={t.brief.answer.kind}>
					<small>
						{room?.name ?? "Agent"} ·{" "}
						{t.brief.answer.kind === "draft"
							? t.reviewed
								? "Draft · Reviewed"
								: "Draft for review"
							: "Question"}
					</small>
					<p className="ro-text">{t.brief.answer.text}</p>
					{mine && (
						<div className="ro-row">
							{t.brief.answer.kind === "draft" && !t.reviewed && (
								<button type="button" className="ro-primary" onClick={() => change({ op: "reviewed", id })}>
									Mark reviewed
								</button>
							)}
							<button
								type="button"
								className="ro-link"
								onClick={(e) =>
									e.currentTarget
										.closest(".ro-detail")
										?.querySelector<HTMLTextAreaElement>(".ro-thread textarea")
										?.focus()
								}
							>
								{t.brief.answer.kind === "draft" ? "Discuss →" : "Write an answer →"}
							</button>
							{room && <a href={room.href}>Source ↗</a>}
						</div>
					)}
				</section>
			)}
			<div className="ro-row ro-task-state">
				{mine ? (
					stages.map((stage) => (
						<button
							type="button"
							key={stage}
							aria-pressed={stage === stageOf(t)}
							disabled={stage === stageOf(t) || (!!t.review && stage === "Done")}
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
			{t.agent && !(mine && t.brief?.answer) && (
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
			<Review task={t} mine={mine} write={edit} me={me} change={change} />
			<Discussion text={message} set={setMessage} task={t} rooms={rooms} change={change} mine={mine} write={edit} />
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
		<>
			<div className="ro-row">
				<h3>Project activity</h3>
				{row && unread.length > 0 && <small>Since you left · {unread.length}</small>}
				{marks && row && board.revision > seen && (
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
		</>
	);
}
