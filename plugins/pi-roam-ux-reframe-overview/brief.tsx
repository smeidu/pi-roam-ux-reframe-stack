import { type SessionId, uuidv7 } from "@earendil-works/pi-roam/v1";
import { AgentConversation } from "@earendil-works/pi-roam/v1/sessions";
import { ErrorLine, useAction, useHeld } from "@earendil-works/pi-roam/v1/web";
import { useMainConversation } from "@earendil-works/pi-roam/v1/web/sessions";
import { type Dispatch, type SetStateAction, useState } from "react";
import { inFlight } from "./assignment.tsx";
import { type BoardId, type Command, replyTool } from "./contract.ts";
import { newTaskId, type Task, ticketText } from "./model.ts";
import type { Change, Room } from "./work.tsx";

type Add = Extract<Command, { op: "add" }>;
export function wireMessage(board: BoardId, id: string, request: string, text: string) {
	return `${text}\n\nUX-reframe · Overview: reply once to this explicit request using ${replyTool} (or its code-mode equivalent). Arguments: ${JSON.stringify({ board, reply: { id, request, kind: "draft", text: "Your draft here" } })}. Use kind "question" for clarification instead. The reply is shared with board readers: keep it under 6000 characters and exclude secrets and private session content. Do not publish, make external changes or mark work done. If the tool is unavailable, tell me in this session.`;
}
// Only a deliberate button click submits to a session.
// Reserve the turn first; a failed submission leaves a single, editable ticket.
export function Send({
	room,
	board,
	change,
	add,
	task,
	text,
	label,
	finish,
	onSending,
	disabled,
}: {
	room: Room;
	board: BoardId;
	change: Change;
	add?: { read: () => Add | undefined; revision: number };
	task?: Task;
	text?: string;
	label: string;
	finish: (id: string, error?: string) => void;
	disabled?: boolean;
	onSending?: (value: boolean) => void;
}) {
	const main = useMainConversation(room.id);
	const feed = useHeld(
		AgentConversation,
		main.kind === "ready" ? { session: room.id, conversation: main.main } : undefined,
		[],
	);
	const held = feed.kind === "ready" ? feed.held : undefined;
	const sender = held?.can.send;
	const action = useAction(held);
	if (!sender)
		return (
			<small>
				{main.kind === "loading" || (main.kind === "ready" && feed.kind === "loading")
					? "Connecting…"
					: "No send access to this session."}
			</small>
		);
	return (
		<>
			<button
				type="button"
				data-ro-send=""
				className="ro-primary"
				disabled={action.pending || disabled}
				onClick={async () => {
					const request = uuidv7();
					const fields = add?.read();
					if (add && !fields) return;
					const id = task?.id ?? newTaskId(add?.revision ?? 0, request);
					const instruction = fields ? ticketText(fields) : text;
					if (!instruction?.trim()) return;
					if (
						task &&
						inFlight(task) &&
						!window.confirm(
							"Send a new instruction? The prior run may continue. Only the new request will accept a reply.",
						)
					)
						return;
					onSending?.(true);
					let reserved = false;
					const result = await action.run(async (ctx) => {
						const command: Command = fields
							? { ...fields, assignment: { kind: "agent", session: room.id, request } }
							: { op: "ask", session: room.id, request, id, text: instruction };
						if (!(await change(command))) return;
						reserved = true;
						await sender.submit(
							{
								parts: [wireMessage(board, id, request, instruction)],
								whenBusy: "followUp",
								requestId: request,
							},
							ctx,
						);
					});
					if (!reserved) {
						onSending?.(false);
						return;
					}
					if (result.kind !== "done") {
						onSending?.(false);
						finish(id, "Delivery not confirmed. Check the session before retrying.");
						return;
					}
					const confirmed = await change({ op: "sent", id, request });
					onSending?.(false);
					finish(
						id,
						confirmed
							? undefined
							: "Message sent. The ticket changed before receipt was recorded. Check the session.",
					);
				}}
			>
				{action.pending ? "Sending…" : label}
			</button>
			<ErrorLine text={action.error} />
		</>
	);
}
export function Discussion({
	text,
	set,
	task: t,
	rooms,
	board,
	change,
	mine,
	write,
}: {
	task: Task;
	rooms: Room[];
	board: BoardId;
	change: Change;
	mine: boolean;
	write: boolean;
	text: string;
	set: Dispatch<SetStateAction<string>>;
}) {
	const [error, warn] = useState<string>();
	const room = rooms.find((r) => r.id === t.agent);
	const name = (id: SessionId) => rooms.find((r) => r.id === id)?.name ?? "Agent session";
	const latest = t.brief?.answer ? t.thread?.findLastIndex((e) => e.kind === t.brief?.answer?.kind) : undefined;
	const canSend = room && mine && t.stage !== "Done";
	const finish = (_: string, error?: string) => {
		warn(error);
		if (!error) set((current) => (current === text ? "" : current));
	};
	return (
		<section className="ro-thread">
			<h3>Conversation</h3>
			{t.thread?.map((e, i) => (
				<article key={`${e.at}-${i}`} data-entry={i === latest ? "shown" : e.kind}>
					<div className="ro-row">
						<strong>{"by" in e ? e.by.name : name(e.session)}</strong>
						<small>
							{e.kind === "review"
								? "Team review"
								: e.kind === "comment"
									? "Board comment"
									: e.kind === "instruction"
										? `${e.sent ? "Sent to" : "Unconfirmed ·"} ${e.session ? name(e.session) : "agent"}`
										: e.kind === "saved"
											? "Saved draft"
											: e.kind === "question"
												? "Question"
												: "Draft"}
						</small>
						{e.at && (
							<small className="ro-end">
								{new Date(e.at).toLocaleString(undefined, { dateStyle: "medium", timeStyle: "short" })}
							</small>
						)}
					</div>
					{i === latest ? <small>Shown above</small> : <p className="ro-text">{e.text}</p>}
				</article>
			))}
			{mine && t.stage !== "Done" && !t.reviewed && !t.brief?.answer && t.reviewed === false && (
				<button type="button" className="ro-link" onClick={() => change({ op: "reviewed", id: t.id })}>
					Mark reviewed
				</button>
			)}
			{write && (
				<>
					<textarea
						aria-label="Ticket message"
						value={text}
						onChange={(e) => set(e.target.value)}
						maxLength={2000}
						placeholder={canSend ? "Write a board comment or an instruction…" : "Write a board comment…"}
					/>
					<div className="ro-row">
						<button
							type="button"
							disabled={!text.trim()}
							onClick={async () => {
								if (await change({ op: "comment", id: t.id, text })) set("");
							}}
						>
							Comment
						</button>
						{canSend && (
							<Send
								key={room.id}
								board={board}
								room={room}
								change={change}
								task={t}
								text={text.trim() || ticketText(t)}
								label={text.trim() ? `Send to ${room.name}` : t.brief ? "Send current ticket" : "Start agent"}
								finish={finish}
							/>
						)}
					</div>
					<ErrorLine text={error} />
					<small>
						{canSend
							? `Comment stays on the board. ${text.trim() ? "Send shares only this message" : "Start or send shares the instruction"} with ${room.name}. Replies appear here. Session permissions and costs apply.`
							: "Comments are visible to board readers."}
					</small>
				</>
			)}
		</section>
	);
}
