import {
	agentTool,
	editor,
	type IdOf,
	int,
	lit,
	method,
	obj,
	opt,
	PersonId,
	participant,
	SessionId,
	type Static,
	str,
	union,
	viewer,
} from "@earendil-works/pi-roam/v1";
import { SessionWorkspace } from "@earendil-works/pi-roam/v1/sessions";
import { overview } from "./plugin.ts";

export const messages = overview.messages({
	en: {
		title: "Overview",
		board: "Overview board",
		read: "Read shared board",
		write: "Manage tasks",
		pin: "Manage decisions and recover tasks",
		respond: "Return a requested draft or question",
	},
});
export const OverviewView = overview.view("overview");
export const BoardView = overview.view("board");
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
export const Command = union([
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
export const replyTool = agentTool(Board.name, "reply");
// A personal watermark; it never changes the shared board or a session read mark.
export const Seen = overview.mark("seen", int({ min: 0 }), 0, { rises: true });
export const BoardRows = overview.selection("boards", {
	kinds: [Board],
	depth: "here",
	sort: [{ by: "madeAt", dir: "desc" }],
});
