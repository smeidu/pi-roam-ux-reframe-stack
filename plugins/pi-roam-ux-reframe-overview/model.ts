import { forbidden, invalid, type PersonId, type SessionId, uuidv7 } from "@earendil-works/pi-roam/v1";
import type { Command, Decision, Reply, Stage } from "./contract.ts";

export type Member = { person: PersonId; name: string };
export type Brief = {
	session: SessionId;
	request: string;
	instruction: string;
	sent?: boolean;
	answer?: { kind: Reply["kind"]; text: string };
};
export type Task = {
	id: string;
	title: string;
	note: string;
	due: string;
	stage: Stage;
	owner: Member;
	offer?: Member;
	brief?: Brief;
	saved?: { text: string; session: SessionId; by: Member; at: number };
};
export type Snapshot = {
	revision: number;
	decision?: Decision & { by: Member; at: number };
	members: Member[];
	tasks: Task[];
	activity: { at: number; by: string; what: string; person?: PersonId }[];
};
export const empty = (): Snapshot => ({ revision: 0, members: [], tasks: [], activity: [] });
export type Mutation =
	| { actor: Member; revision: number; manage: boolean; command: Command | { op: "pin"; decision: Decision } }
	| { session: SessionId; reply: Reply };
function reject(message: string): never {
	throw invalid("args", `Overview: ${message}`);
}
function deny(): never {
	throw forbidden("Overview: not permitted for this task.");
}
function nonempty(text: string) {
	return text.trim() || reject("Enter some text.");
}
function details(input: Pick<Task, "due" | "title" | "note">) {
	const due = input.due;
	if (
		due &&
		(!/^\d{4}-\d{2}-\d{2}$/.test(due) ||
			!Number.isFinite(Date.parse(due)) ||
			new Date(due).toISOString().slice(0, 10) !== due)
	)
		reject("Invalid due date.");
	return { due, title: nonempty(input.title), note: input.note.trim() };
}
// Runs inside a single database transaction on a private copy. Human writes use
// optimistic concurrency; agent replies match a specific pending turn instead.
export function apply(board: Snapshot, m: Mutation, now: number) {
	function log(by: string, what: string) {
		board.revision++;
		board.activity.unshift({ by, what, at: now, person: "actor" in m ? m.actor.person : undefined });
		board.activity.length = Math.min(40, board.activity.length);
	}
	if ("reply" in m) {
		const r = m.reply;
		const t = board.tasks.find((t) => t.id === r.id);
		if (!t?.brief || t.brief.session !== m.session || t.brief.request !== r.request || t.brief.answer) deny();
		t.brief.answer = { kind: r.kind, text: nonempty(r.text) };
		return log("Pi", `${r.kind === "draft" ? "Returned draft" : "Asked a question"} · ${t.title}`);
	}
	if (m.command.op !== "sent" && m.revision !== board.revision)
		reject("The board changed. Check the latest version and try again.");
	const { actor, command: c } = m;
	const me = actor.person;
	const record = (what: string) => log(actor.name, what);
	const member = (id: PersonId) => board.members.find((p) => p.person === id);
	switch (c.op) {
		case "pin": {
			if (!m.manage) deny();
			const text = c.decision.text.trim();
			if (text) board.decision = { ...c.decision, text, by: actor, at: now };
			else delete board.decision;
			return record(text ? "Pinned a decision" : "Removed the decision");
		}
		case "join":
			if (member(me)) reject("Already listed.");
			if (board.members.length >= 100) reject("The handover list is full.");
			board.members.push(actor);
			return record("Available for handovers");
		case "leave":
			board.members = board.members.filter((p) => p.person !== me);
			for (const t of board.tasks) if (t.offer?.person === me) delete t.offer;
			return record("Left the handover list");
		case "add": {
			if (board.tasks.length >= 100) reject("Remove finished tasks first (100 tasks per board).");
			const task = { ...details(c), owner: actor, id: uuidv7(), stage: "To do" as const };
			board.tasks.unshift(task);
			return record(`Added · ${task.title}`);
		}
	}
	const t = board.tasks.find((t) => t.id === c.id) ?? reject("This task no longer exists.");
	const note = (verb: string) => record(`${verb} · ${t.title}`);
	const mine = t.owner.person === me;
	if (c.op === "reclaim") {
		if (!m.manage || mine) deny();
		delete t.offer;
		delete t.brief;
		t.owner = actor;
		return note("Took ownership");
	}
	if (c.op === "accept" || c.op === "decline") {
		const recipient = t.offer?.person === me;
		if (!t.offer || (!recipient && !(mine && c.op === "decline"))) deny();
		if (c.op === "accept") t.owner = actor;
		delete t.offer;
		return note(c.op === "accept" ? "Accepted handover" : mine ? "Withdrew offer" : "Declined handover");
	}
	if (!mine || t.offer) deny();
	// A send acknowledgement may trail an unrelated edit or even the reply.
	if (c.op === "sent") {
		if (t.brief?.request !== c.request) deny();
		if (!t.brief.sent && !t.brief.answer) {
			t.brief.sent = true;
			return note("Sent to Pi");
		}
		return;
	}
	if (c.op === "cancel" || c.op === "save") {
		const b = t.brief;
		if (!b) deny();
		if (c.op === "save") {
			if (b.answer?.kind !== "draft") deny();
			t.saved = { text: b.answer.text, session: b.session, by: actor, at: now };
		}
		delete t.brief;
		return note(c.op === "save" ? "Saved draft" : "Closed brief");
	}
	if (c.op === "ask") {
		if (
			t.stage === "Done" ||
			(t.brief && (!t.brief.answer || t.brief.session !== c.session || t.brief.request === c.request))
		)
			deny();
		t.brief = { session: c.session, request: c.request, instruction: nonempty(c.text) };
		return note("Opened brief");
	}
	if (t.brief) deny();
	switch (c.op) {
		case "move":
			t.stage = c.stage;
			return note(c.stage);
		case "edit":
			Object.assign(t, details(c));
			return note("Edited");
		case "remove":
			if (t.stage !== "Done") deny();
			board.tasks = board.tasks.filter((task) => task.id !== t.id);
			return note("Removed");
		case "offer":
			if (t.stage === "Done" || c.recipient === me) deny();
			t.offer = member(c.recipient) ?? reject("Recipient not available.");
			return note(`Offered to ${t.offer.name}`);
	}
}
