import assert from "node:assert/strict";
import { it } from "node:test";
import { fileURLToPath } from "node:url";
import { BACKGROUND_CONTEXT as context, sessionOf, until, withTicks } from "@earendil-works/pi-roam/v1";
import {
	ids,
	kindServer,
	owner,
	TEST_MODEL_PROVIDER,
	testHarness,
	testServer,
	thingsStore,
	within,
} from "@earendil-works/pi-roam/v1/testing";
import { fauxAssistantMessage, fauxText, fauxToolCall } from "@earendil-works/pi-roam/v1/worker";
import { Board, type Command, replyTool } from "../contract.ts";
import {
	apply,
	cardPreview,
	cardTitle,
	empty,
	readBoard,
	type Snapshot,
	stageLabel,
	stageOf,
	ticketText,
} from "../model.ts";
import { projectPath } from "../pin-model.ts";
import { overview } from "../plugin.ts";
import server from "../server.ts";
import { fixture as install } from "./fixture.ts";

const root = fileURLToPath(new URL("../", import.meta.url));
const added = { op: "add", title: "Proofread", note: "", due: "" } as const;
const session = ids.session("one");

it("separates viewer, participant, editor and session permissions on the actual server", async () => {
	const k = await kindServer({ name: overview.name, root, server }, Board, context);
	try {
		const editor = await k.person("Editor");
		const member = await k.person("Member");
		const guest = await k.person("Guest");
		const thing = await k.thingIn(k.pi);
		const place = await k.workspace(session);
		await k.role(k.pi, thing, { kind: "person", person: member.person }, "participant");
		await k.role(k.pi, thing, { kind: "person", person: guest.person }, "viewer");
		assert.deepEqual(await k.granted(guest, k.pi, thing), ["read", "snapshot"]);
		assert.deepEqual(await k.granted(member, k.pi, thing), ["change", "read", "snapshot", "write"]);
		assert.deepEqual(await k.granted({ kind: "worker", session }, place, thing), ["reply", "respond"]);
		await k.holding(editor, k.pi, thing, async (ref, ctx) => {
			assert(ref.pin && ref.change && ref.snapshot);
			assert.equal(ref.reply, undefined);
			await ref.pin({ revision: 0, decision: { text: "Wait" } }, ctx);
			await assert.rejects(ref.change({ revision: 0, command: added }, ctx));
			await ref.change({ revision: 1, command: added }, ctx);
			await until(ref.snapshot, (s) => JSON.parse(s).revision === 2, within("committed", ctx));
		});
		await k.reload();
		await k.holding(guest, k.pi, thing, async (ref) => {
			assert.equal(JSON.parse(ref.snapshot?.value ?? "{}").tasks[0].owner.person, editor.person);
		});
	} finally {
		await k.close();
	}
});
function fixture() {
	const board = empty();
	const editor = { person: ids.person("e"), name: "Editor" };
	const user = { person: ids.person("u"), name: "User" };
	const change = (command: Command, actor = editor, recipient?: typeof user) =>
		apply(board, { actor, command, recipient, revision: board.revision, manage: actor === editor }, 42);
	change(added);
	const task = board.tasks[0];
	assert(task);
	return { board, task, id: task.id, user, change };
}
it("only the recipient can accept; an offer never locks out the owner", () => {
	const { task, id, user, change } = fixture();
	const offer = { op: "offer", id, recipient: user.person } as const;
	assert.throws(() => change(offer));
	change({ op: "join" }, user);
	assert.throws(() => change(offer)); // old opt-in is not a permission
	change(offer, undefined, user);
	assert.throws(() => change({ op: "accept", id }));
	change({ op: "move", id, stage: "In progress" });
	change({ op: "decline", id }, user);
	change(offer, undefined, user);
	change({ op: "decline", id });
	change(offer, undefined, user);
	change({ op: "accept", id }, user);
	assert.equal(task.owner.person, user.person);
	assert.throws(() => change({ op: "edit", id, title: "not mine", note: "", due: "" }));
	change({ op: "move", id, stage: "Done" }, user);
	assert.throws(() => change({ op: "reclaim", id }, user));
	change({ op: "reclaim", id });
	change({ op: "remove", id });
});
it("rejects spoofed, stale, duplicate and cancelled replies; only owner can save, not complete automatically", () => {
	const { board, task, id, user, change } = fixture();
	const ask = { op: "ask", id, session, request: "a", text: "Write a draft" } as const;
	change(ask);
	const reply = { id, request: "a", kind: "question", text: "Which day?" } as const;
	assert.throws(() => apply(board, { session: ids.session("other"), reply }, 43));
	change({ op: "move", id, stage: "In progress" });
	apply(board, { session, reply }, 43);
	assert.throws(() => apply(board, { session, reply }, 43));
	assert.throws(() => change({ op: "save", id }));
	change({ ...ask, request: "b", text: "Friday" });
	assert.throws(() => apply(board, { session, reply }, 43));
	apply(board, { session, reply: { ...reply, kind: "draft", text: "Friday", request: "b" } }, 44);
	assert.throws(() => change({ op: "save", id }, user));
	change({ op: "save", id });
	assert.equal(task.saved?.text, "Friday");
	assert.equal(task.stage, "In progress");
	change({ ...ask, request: "c" });
	change({ op: "cancel", id });
	assert.throws(() => apply(board, { session, reply: { ...reply, request: "c" } }, 45));
	assert.equal(task.saved?.text, "Friday");
});
it("bounds shared history and validates titles and due dates", () => {
	const { board, change } = fixture();
	assert.throws(() => change({ ...added, title: "  " }));
	assert.throws(() => change({ ...added, due: "2026-02-31" }));
	for (let i = 0; i < 99; i++) change(added);
	assert.throws(() => change(added));
	assert.equal(board.activity.length, 40);
});
it("the real worker tool returns a draft from a simulated model to a board above the session", async (t) => {
	const { source } = await install(t);
	const pi = await testServer({ plugins: [source, TEST_MODEL_PROVIDER] }, context);
	try {
		const h = await testHarness(pi, { plugins: [source] }, context);
		try {
			const who = await owner(pi, context);
			const store = await thingsStore(pi.host, context);
			const thing = await store.make(
				{
					workspace: store.pi,
					kind: Board.name,
					name: "Work",
					input: {},
					by: { kind: "plugin", plugin: ids.plugin("test.maker") },
				},
				context,
			);
			await pi.host.root(
				async (ctx) => {
					const ref = withTicks(await ctx.get(Board.contract, { workspace: store.pi, thing }), "write");
					assert(ref);
					await ref.change({ revision: 0, command: added }, ctx);
					const snapshot: Snapshot = JSON.parse(
						await until(ref.snapshot, (s) => JSON.parse(s).revision === 1, within("task", ctx)),
					);
					const id = snapshot.tasks[0]?.id;
					assert(id);
					const request = "message";
					await ref.change(
						{
							revision: 1,
							command: { op: "ask", session: sessionOf(h.workspace), id, request, text: "Write a summary" },
						},
						ctx,
					);
					const args = { board: thing, reply: { id, request, kind: "draft", text: "Proposed summary" } };
					h.respond([
						fauxAssistantMessage(
							[fauxToolCall("codemode", { code: `return await tools.${replyTool}(${JSON.stringify(args)})` })],
							{ stopReason: "toolUse" },
						),
						fauxAssistantMessage([fauxText("Ready.")]),
					]);
					assert.equal((await h.ask("Draft a summary.", context)).status, "done");
					assert.match(h.results()[0]?.text ?? "", /sent/);
					await until(
						ref.snapshot,
						(s) => JSON.parse(s).tasks[0].brief?.answer?.text === "Proposed summary",
						within("draft", ctx),
					);
				},
				context,
				{ principal: who },
			);
		} finally {
			await h.close(context);
		}
	} finally {
		await pi.close(context);
	}
});

it("creates an offer in one write and leaves ownership with the creator until acceptance", () => {
	const { board, task, user, change } = fixture();
	const offer = { ...added, assignment: { kind: "person", recipient: user.person } } as const;
	assert.throws(() => change(offer));
	assert.equal(board.tasks.length, 1);
	change({ op: "join" }, user);
	assert.throws(() => change(offer)); // old opt-in is not a permission
	assert.throws(() => change(offer, user));
	change(offer, undefined, user);
	const offered = board.tasks[0];
	assert(offered);
	assert.equal(offered.owner.person, task.owner.person);
	assert.equal(offered.offer?.person, user.person);
	change({ op: "edit", id: offered.id, title: "Updated", note: "", due: "" });
	change({ op: "accept", id: offered.id }, user);
	assert.equal(offered.owner.person, user.person);
});
it("reserves an agent task without dispatching, then binds the reply and review to the right people", () => {
	const { board, user, task, change } = fixture();
	const assignment = { kind: "agent", session, request: "one", text: "Write a paragraph." } as const;
	const add = { ...added, assignment, note: "For the board only", due: "2027-01-01" };
	change(add);
	const first = board.tasks[0];
	assert(first?.brief);
	assert.equal(first.brief.instruction, "Proofread\n\nWrite a paragraph.");
	assert.equal(first.brief.sent, undefined);
	assert.equal(first.stage, "To do");
	assert.equal(first.owner.person, task.owner.person);
	const { id } = first;
	const receipt = { op: "sent", id, request: assignment.request } as const;
	assert.throws(() => change(receipt, user));
	assert.throws(() => change({ ...receipt, request: "other" }));
	change(receipt);
	assert.equal(first.stage, "In progress");
	const reply = { id, request: assignment.request, kind: "draft", text: "Draft" } as const;
	assert.throws(() => apply(board, { session: ids.session("other"), reply }, 44));
	apply(board, { session, reply }, 45);
	assert.throws(() => change({ op: "save", id }, user));
	change({ op: "save", id });
	assert.equal(first.stage, "In progress");
	assert.equal(first.owner.person, task.owner.person);
	change({ op: "move", id, stage: "Done" });
	change({ op: "remove", id });
	change(add);
	assert.notEqual(board.tasks[0]?.id, id);
	assert.throws(() => apply(board, { session, reply }, 46));
});

it("shows legacy drafts in Doing; explicit revision and completion remain separate", () => {
	const { task, change, id, board } = fixture();
	delete task.thread;
	task.stage = "Review";
	task.brief = {
		session,
		request: "legacy",
		instruction: "Check this",
		sent: true,
		answer: { kind: "draft", text: "Previous draft" },
	};
	assert.equal(stageOf(task), "In progress");
	assert.equal(task.stage, "Review");
	change({ op: "ask", session, id, request: "edit", text: "Revise that." });
	change({ op: "sent", id, request: "edit" });
	assert.equal(stageLabel(stageOf(task)), "Doing");
	apply(board, { session, reply: { id, request: "edit", kind: "question", text: "Which section?" } }, 45);
	assert.equal(stageLabel(stageOf(task)), "Doing");
	change({ op: "ask", session, id, request: "answer", text: "The first." });
	apply(board, { session, reply: { id, request: "answer", kind: "draft", text: "Revised." } }, 46);
	change({ op: "sent", id, request: "answer" });
	assert.equal(stageOf(task), "In progress");
	change({ op: "save", id });
	assert.equal(stageOf(task), "In progress");
	change({ op: "move", stage: "Done", id });
	assert.equal(stageOf(task), "Done");
});
it("accepts web references only and leaves task movement independent of dispatch", () => {
	const { task, change, id } = fixture();
	for (const link of ["javascript:alert(1)", "file:///etc/hosts", "https://user:password@example.org", "not a link"])
		assert.throws(() => change({ ...added, link }));
	change({ ...added, id, op: "edit", link: "https://example.org/route" });
	assert.equal(task.link, "https://example.org/route");
	change({ op: "move", stage: "Review", id });
	assert.equal(task.brief, undefined);
});
it("adapts old boards without losing saved drafts, outstanding turns, decision or board-only notes", () => {
	const { board, task, id } = fixture();
	delete task.thread;
	task.stage = "Review";
	task.note = "Do not send";
	board.decision = { by: task.owner, at: 1, text: "Hold" };
	task.saved = { text: "Old result", by: task.owner, session, at: 2 };
	task.brief = { session, request: "old", instruction: "Proofread\n\nCheck first section", sent: true };
	const loaded = readBoard(JSON.stringify(board));
	const item = loaded.tasks[0];
	assert(item);
	assert.equal(item.stage, "In progress");
	assert.equal(item.note, task.note);
	assert.equal(item.description, "Check first section");
	assert.equal(loaded.revision, board.revision);
	assert.deepEqual(loaded.decision, board.decision);
	assert.equal(item.agent, session);
	apply(loaded, { session, reply: { id, request: "old", kind: "draft", text: "Latest" } }, 43);
	assert.deepEqual(
		readBoard(JSON.stringify(loaded)).tasks[0]?.thread?.map((e) => e.text),
		["Old result", task.brief.instruction, "Latest"],
	);
});
it("preserves human moves, edits and comments through delivery; obsolete replies cannot reopen or reassign work", () => {
	const { board, task, id, change, user } = fixture();
	change({ op: "assign", id, assignment: { kind: "agent", session } });
	assert.equal(task.brief, undefined);
	const ask = { op: "ask", id, session, request: "first", text: "Check" } as const;
	const reply = { id, request: "first", kind: "draft", text: "Done?" } as const;
	change(ask);
	change({ op: "comment", id, text: "Board only" }, user);
	change({ op: "edit", id, title: "Updated", note: "Not for session", due: "" });
	change({ op: "move", stage: "To do", id });
	change({ op: "sent", id, request: "first" });
	apply(board, { session, reply }, 43);
	assert.equal(task.stage, "To do");
	assert.equal(task.title, "Updated");
	assert.throws(() => change(ask));
	change({ ...ask, request: "next" });
	change({ op: "assign", id, assignment: { kind: "agent", session: ids.session("next") } });
	assert.throws(() => apply(board, { session, reply: { ...reply, request: "next" } }, 44));
	assert.equal(task.agent, ids.session("next"));
	change({ ...ask, session: ids.session("next"), request: "final" });
	change({ op: "move", id, stage: "Done" });
	assert.throws(() => apply(board, { session: ids.session("next"), reply: { ...reply, request: "final" } }, 45));
	assert.throws(() => change({ op: "sent", id, request: "final" }));
	assert.equal(task.stage, "Done");
	assert.deepEqual(
		task.thread?.map((e) => e.kind),
		["instruction", "comment", "draft", "instruction", "instruction"],
	);
});
it("lets writers claim open work; completion withdraws an offer without granting ownership", () => {
	const { task, id, user, change } = fixture();
	change({ op: "assign", id, assignment: { kind: "unassigned" } });
	change({ op: "assign", id, assignment: { kind: "me" } }, user);
	assert.equal(task.owner.person, user.person);
	assert.throws(() => change({ op: "move", id, stage: "Done" }));
	change({ op: "reclaim", id });
	change({ op: "assign", id, assignment: { kind: "person", recipient: user.person } }, undefined, user);
	change({ op: "move", id, stage: "Done" });
	assert.equal(task.offer, undefined);
	assert.throws(() => change({ op: "accept", id }, user));
});

it("reserves the last conversation entry for the current agent reply without dropping prior comments", () => {
	const { board, task, id, change } = fixture();
	const comment = { op: "comment", id, text: "A note" } as const;
	for (let i = 0; i < 198; i++) change(comment);
	change({ op: "ask", session, id, request: "last", text: "Question" });
	assert.throws(() => change(comment));
	apply(board, { session, reply: { id, request: "last", kind: "draft", text: "The result" } }, 46);
	assert.equal(task.thread?.length, 200);
	assert.equal(task.thread?.at(-1)?.text, "The result");
	assert.throws(() => change(comment));
	change({ op: "move", stage: "Done", id });
});
it("derives compact local labels from free text without splitting graphemes or requiring a first line", () => {
	assert.equal(cardTitle("\n   Check the weather\nBring a map."), "Check the weather");
	assert.equal(cardTitle(`Find alternate routes. ${"Extra context. ".repeat(20)}`), "Find alternate routes.");
	assert.equal(
		cardTitle(`Choose a route near the river that ${"avoids gravel and ".repeat(20)}stairs.`),
		"Choose a route near the river",
	);
	const emoji = "🧑🏽‍🚒";
	const long = emoji.repeat(35);
	const title = cardTitle(long);
	assert(title.length <= 72);
	assert(long.startsWith(title.slice(0, -1)));
	assert.equal(title.slice(0, -1).length % emoji.length, 0);
	const words = cardTitle("north ".repeat(100));
	assert(words.endsWith("north…"));
	assert.throws(() => cardTitle(" \n"));
});
it("keeps long instructions verbatim through creation, renaming, reload and a later start", () => {
	const { board, change } = fixture();
	const instruction = `  ${"Read the complete report. ".repeat(220)}\n\n  Keep indentation.  \n`;
	const title = cardTitle(instruction);
	const fields = { ...added, title, instruction, note: "Board only", link: "https://example.org/" };
	change({ ...fields, assignment: { kind: "agent", session, request: "full" } });
	const task = board.tasks[0];
	assert(task);
	assert.equal(task.brief?.instruction, instruction);
	assert.equal(task.thread?.[0]?.text, instruction);
	change({ ...fields, op: "edit", id: task.id, title: "A different label" });
	const after = readBoard(JSON.stringify(board)).tasks[0];
	assert(after);
	assert.equal(ticketText(after), instruction);
	assert.equal(cardPreview(after), instruction.trim());
	change({ op: "ask", id: task.id, request: "second", session, text: ticketText(after) });
	assert.equal(task.thread?.[1]?.text, instruction);
	assert.equal(ticketText({ title: "Legacy", description: "Original text" }), "Legacy\n\nOriginal text");
	assert.throws(() => change({ ...fields, instruction: "  " }));
});

it("keeps pins separate from decisions and tasks and only lets editors manage them", () => {
	const { board, change, user, task } = fixture();
	const pin = { kind: "file", path: "trails/route.csv" } as const;
	const add = { op: "pinItem", pin } as const;
	const remove = { op: "unpinItem", pin } as const;
	assert.throws(() => change(add, user));
	assert.equal(board.pins, undefined);
	board.decision = { by: task.owner, text: "Hold", at: 10 };
	change(add);
	assert.throws(() => change(add));
	assert.throws(() => change(remove, user));
	for (let i = 0; i < 11; i++) change({ ...add, pin: { kind: "file", path: `file-${i}.csv` } });
	assert.throws(() => change({ ...add, pin: { kind: "file", path: "another.csv" } }));
	change(remove);
	assert.throws(() => change(remove));
	assert.equal(readBoard(JSON.stringify(board)).pins?.length, 11);
	assert.equal(board.decision.text, "Hold");
	assert.equal(board.tasks[0]?.id, task.id);
});
it("limits file pins to relative paths in the project", () => {
	assert.equal(projectPath("/folder", "docs/a #1.txt"), "/folder/docs/a #1.txt");
	for (const path of ["", ".", "..", "a/../b", "a//b", "./b", "/folder/readme", "C:/file", "folder\\file", "a\0b"])
		assert.throws(() => projectPath("/folder", path));
});
