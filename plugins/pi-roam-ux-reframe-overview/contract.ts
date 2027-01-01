import {
	agentTool,
	arr,
	bool,
	editor,
	type IdOf,
	int,
	lit,
	marked,
	method,
	nul,
	obj,
	opt,
	PersonId,
	participant,
	Server,
	Session,
	SessionId,
	type Static,
	str,
	ThingId,
	union,
	viewer,
	WorkspaceId,
} from "@earendil-works/pi-roam/v1";
import { Project } from "@earendil-works/pi-roam/v1/coding";
import { ModelChoice } from "@earendil-works/pi-roam/v1/harness";
import { SessionWorkspace } from "@earendil-works/pi-roam/v1/sessions";
import { overview } from "./plugin.ts";

export const messages = overview.messages({
	en: {
		title: "Overview",
		board: "Overview board",
		read: "Read shared board",
		write: "Manage tasks",
		pin: "Manage pins, decisions and task recovery",
		respond: "Return a requested draft or question",
	},
});
export const OverviewView = overview.view("overview");
export const BoardView = overview.view("board");
// Personal shortcut to a project view, independent of any shared board.
export const SidebarPin = overview.mark("sidebar-pin", bool(), false);
export const PinnedProjects = overview.selection("pinned-projects", {
	kinds: [Project],
	depth: "below",
	where: marked(SidebarPin, true),
	sort: [{ by: "name", dir: "asc" }],
});
export const Sessions = overview.selection("sessions", {
	kinds: [SessionWorkspace],
	depth: "here",
	sort: [{ by: "touchedAt", dir: "desc" }],
});
const key = str({ min: 1, max: 64 });
export const instructionLimit = 16000;
const instruction = str({ min: 1, max: instructionLimit });
const title = str({ min: 1, max: 160 });
const text = str({ min: 1, max: 2000 });
const date = str({ max: 10 });
export const Stage = union([lit("To do"), lit("In progress"), lit("Review"), lit("Done")]);
export type Stage = Static<typeof Stage>;
const fields = {
	title,
	instruction: opt(instruction),
	description: opt(str({ max: 2000 })),
	note: str({ max: 2000 }),
	due: date,
	link: opt(str({ max: 2048 })),
};
const Assignment = union([
	obj({ kind: lit("me") }),
	obj({ kind: lit("unassigned") }),
	obj({ kind: lit("person"), recipient: PersonId }),
	obj({
		kind: lit("agent"),
		session: SessionId,
		request: opt(str({ min: 1, max: 40 })),
		text: opt(str({ max: 2000 })),
	}),
]);
export type Assignment = Static<typeof Assignment>;
const Pin = union([
	obj({ kind: lit("thing"), thing: ThingId, session: opt(SessionId) }),
	obj({ kind: lit("file"), path: str({ min: 1, max: 2048 }) }),
]);
export type Pin = Static<typeof Pin>;
export const Command = union([
	obj({ op: lit("pinItem"), pin: Pin }),
	obj({ op: lit("unpinItem"), pin: Pin }),
	obj({ op: lit("checkin"), text, recipient: opt(PersonId) }),
	obj({ op: lit("requestReview"), id: key, recipient: PersonId, text }),
	obj({
		op: lit("respondReview"),
		id: key,
		response: union([lit("accept"), lit("decline"), lit("finish"), lit("withdraw")]),
		text: opt(text),
	}),
	obj({ op: lit("join") }),
	obj({ op: lit("leave") }),
	obj({ op: lit("add"), ...fields, assignment: opt(Assignment) }),
	obj({ op: lit("edit"), id: key, ...fields }),
	obj({ op: lit("move"), id: key, stage: Stage }),
	obj({ op: lit("remove"), id: key }),
	obj({ op: lit("assign"), id: key, assignment: Assignment }),
	obj({ op: lit("comment"), id: key, text }),
	obj({ op: lit("reviewed"), id: key }),
	obj({ op: lit("offer"), id: key, recipient: PersonId }),
	obj({ op: lit("accept"), id: key }),
	obj({ op: lit("decline"), id: key }),
	obj({ op: lit("reclaim"), id: key }),
	obj({ op: lit("ask"), id: key, session: SessionId, request: key, text: instruction }),
	obj({ op: lit("sent"), id: key, request: key }),
	obj({ op: lit("save"), id: key }),
	obj({ op: lit("cancel"), id: key }),
]);
export type Command = Static<typeof Command>;
export const Decision = obj({ text: str({ max: 2000 }), source: opt(SessionId) });
export type Decision = Static<typeof Decision>;
export const Reply = obj({
	id: key,
	request: key,
	kind: union([lit("question"), lit("draft")]),
	text: str({ min: 1, max: 6000 }),
});
export type Reply = Static<typeof Reply>;
const revision = int({ min: 0 });
export const Board = overview.thing("board", {
	version: 1,
	make: { atLeast: editor, for: "people" },
	input: obj({}),
	state: { snapshot: str() },
	methods: {
		change: method(obj({ revision, command: Command })),
		pin: method(obj({ revision, decision: Decision })),
		reply: method(Reply),
	},
	ticks: {
		read: { for: "people", label: messages.message("read"), gives: ["snapshot"], atLeast: viewer },
		write: { for: "people", label: messages.message("write"), gives: ["read", "change"], atLeast: participant },
		manage: { for: "people", label: messages.message("pin"), gives: ["write", "pin"], atLeast: editor },
		respond: { for: "agents", label: messages.message("respond"), gives: ["reply"], atLeast: participant },
	},
});
export type BoardId = IdOf<typeof Board>;
export const BoardId = str<BoardId>();
// A project starts empty. Only a deliberate first write can create its shared board.
export const FirstSave = overview.remote("first-save", {
	version: 1,
	params: { workspace: WorkspaceId },
	hostAddress: () => Server(),
	admission: obj({}),
	methods: {
		save: method(union([Command, obj({ op: lit("pin"), decision: Decision })]), BoardId),
		sent: method(obj({ board: BoardId, id: key, request: key })),
	},
});
export const replyTool = agentTool(Board.name, "reply");
// A personal watermark; it never changes the shared board or a session read mark.
export const Seen = overview.mark("seen", int({ min: 0 }), 0, { rises: true });
export const BoardRows = overview.selection("boards", {
	kinds: [Board],
	depth: "here",
	sort: [{ by: "madeAt", dir: "desc" }],
});

// A read on one session's worker. Only final assistant text leaves the worker.
export const EvidencePage = obj({
	count: int({ min: 0 }),
	partial: bool(),
	replies: arr(obj({ at: int({ min: 0 }), excerpt: str({ max: 1800 }) }), { max: 12 }),
});
export type EvidencePage = Static<typeof EvidencePage>;
export const SessionEvidence = overview.remote("session-evidence", {
	version: 1,
	params: { session: SessionId },
	hostAddress: ({ session }) => Session({ session }),
	admission: obj({}),
	methods: { collect: method(obj({ from: int({ min: 0 }), through: int({ min: 0 }) }), EvidencePage) },
	ticks: { read: { gives: ["collect"] } },
});
export const digestLimit = 96000;
// A single request, not a chat turn. The worker's Send capability is required.
export const Digest = overview.remote("digest", {
	version: 2,
	params: { session: SessionId },
	hostAddress: ({ session }) => Session({ session }),
	admission: obj({}),
	state: { choice: union([nul(), ModelChoice]) },
	methods: {
		summarize: method(obj({ choice: ModelChoice, sources: str({ min: 1, max: digestLimit }) }), str({ max: 14000 })),
	},
	ticks: { send: { gives: ["choice", "summarize"] } },
});
