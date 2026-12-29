import { type SessionId, uuidv7 } from "@earendil-works/pi-roam/v1";
import { AgentConversation } from "@earendil-works/pi-roam/v1/sessions";
import { ErrorLine, useAction, useHeld } from "@earendil-works/pi-roam/v1/web";
import { useMainConversation } from "@earendil-works/pi-roam/v1/web/sessions";
import { useState } from "react";
import { type BoardId, replyTool } from "./contract.ts";
import type { Task } from "./model.ts";
import type { Change, Room } from "./work.tsx";

// A board write reserves the turn first. Only the explicit second action submits
// the visible words under the current person's own Send permission.
export function BriefEditor({
	task,
	board,
	rooms,
	change,
	mine,
}: {
	task: Task;
	board: BoardId;
	rooms: Room[];
	change: Change;
	mine: boolean;
}) {
	const b = task.brief;
	const [chosen, setChosen] = useState<SessionId | undefined>(rooms[0]?.id);
	const [instruction, setInstruction] = useState("");
	const room = rooms.find((r) => r.id === (b?.session ?? chosen));
	if (!b && !mine) return null;
	const label = !b
		? "Ask Pi"
		: b.answer?.kind === "draft"
			? "Review draft"
			: b.answer
				? "Pi needs an answer"
				: "Open brief";
	return (
		<section className="ro-brief" data-state={b?.answer?.kind}>
			<h3>{label}</h3>
			{b && (
				<>
					<p className="ro-text">{b.instruction}</p>
					{room ? <a href={room.href}>Open {room.name} →</a> : <p>Session not loaded or unavailable.</p>}
					{b.answer && <blockquote className="ro-text">{b.answer.text}</blockquote>}
					{mine && (
						<div className="ro-row">
							{b.answer?.kind === "draft" && (
								<button
									type="button"
									className="ro-primary"
									onClick={() => change({ op: "save", id: task.id })}
								>
									{task.saved ? "Replace saved draft" : "Save draft to task"}
								</button>
							)}
							<button type="button" onClick={() => change({ op: "cancel", id: task.id })}>
								{b.answer ? "Discard response" : "Close brief"}
							</button>
						</div>
					)}
				</>
			)}
			{mine && b && !b.answer && room && (
				<Dispatch key={b.request} task={task} board={board} room={room} change={change} />
			)}
			{mine && (!b || b.answer) && (
				<form
					onSubmit={async (e) => {
						e.preventDefault();
						if (!room) return;
						if (await change({ op: "ask", id: task.id, session: room.id, request: uuidv7(), text: instruction }))
							setInstruction("");
					}}
				>
					{!b && (
						<label>
							Session
							<select
								value={room?.id ?? ""}
								onChange={(e) => setChosen(rooms.find((r) => r.id === e.target.value)?.id)}
							>
								<option value="" disabled>
									Choose a session
								</option>
								{rooms.map((r) => (
									<option key={r.id} value={r.id}>
										{r.name}
									</option>
								))}
							</select>
						</label>
					)}
					<label>
						{!b
							? "Brief, allowed sources and limits"
							: b.answer?.kind === "draft"
								? "Revision request"
								: "Your answer"}
						<textarea
							required
							maxLength={2000}
							value={instruction}
							onChange={(e) => setInstruction(e.target.value)}
							placeholder="Describe the work and what Pi must not do."
						/>
					</label>
					<p>
						Shared with board readers. {b ? "Replaces the current response. " : ""}You’ll review the message
						before sending it to the session.
					</p>
					<button type="submit" disabled={!room || !instruction.trim()}>
						Prepare message
					</button>
				</form>
			)}
		</section>
	);
}
function Dispatch({ room, task, board, change }: { room: Room; task: Task; board: BoardId; change: Change }) {
	const main = useMainConversation(room.id);
	const feed = useHeld(
		AgentConversation,
		main.kind === "ready" ? { session: room.id, conversation: main.main } : undefined,
		[],
	);
	const held = feed.kind === "ready" ? feed.held : undefined;
	const sender = held?.can.send;
	const action = useAction(held);
	const [sent, setSent] = useState(false);
	const b = task.brief;
	if (!b) return null;
	const message = `${b.instruction}\n\nUX-reframe · Overview: reply once to this explicit brief using ${replyTool} (or its code-mode equivalent). Arguments: ${JSON.stringify({ board, reply: { id: task.id, request: b.request, kind: "draft", text: "Your draft here" } })}. Use kind "question" for clarification instead. The reply is shared with board readers: keep it under 6000 characters and exclude secrets and private session content. Do not publish, make external changes or mark work done. If the tool is unavailable, tell me in this session.`;
	return (
		<div className="ro-dispatch">
			<details>
				<summary>Exact message to {room.name}</summary>
				<p className="ro-text">{message}</p>
			</details>
			<p>
				Pi uses the session’s existing permissions and may incur costs. Closing a brief rejects later replies; it
				does not stop a run. Use the session to stop Pi.
			</p>
			{sent || b.sent ? (
				<output>Message sent. Waiting for Pi’s reply.</output>
			) : sender ? (
				<button
					type="button"
					className="ro-primary"
					disabled={action.pending}
					onClick={async () => {
						const result = await action.run((ctx) =>
							sender.submit({ parts: [message], whenBusy: "followUp", requestId: b.request }, ctx),
						);
						if (result.kind === "done") {
							setSent(true);
							await change({ op: "sent", id: task.id, request: b.request });
						}
					}}
				>
					Send to {room.name}
				</button>
			) : (
				<p>{feed.kind === "loading" ? "Connecting…" : "Sending is unavailable in this session."}</p>
			)}
			<ErrorLine text={action.error} />
		</div>
	);
}
