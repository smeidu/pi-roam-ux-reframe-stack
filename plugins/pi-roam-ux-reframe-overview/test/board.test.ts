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
import { apply, empty, type Snapshot } from "../model.ts";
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
	const change = (command: Command, actor = editor) =>
		apply(board, { actor, command, revision: board.revision, manage: actor === editor }, 42);
	change(added);
	const task = board.tasks[0];
	assert(task);
	return { board, task, id: task.id, user, change };
}
it("only an opted-in recipient can accept; withdrawal, decline and task locks work", () => {
	const { task, id, user, change } = fixture();
	const offer = { op: "offer", id, recipient: user.person } as const;
	assert.throws(() => change(offer));
	change({ op: "join" }, user);
	change(offer);
	assert.throws(() => change({ op: "accept", id }));
	assert.throws(() => change({ op: "move", id, stage: "Done" }));
	change({ op: "decline", id }, user);
	change(offer);
	change({ op: "decline", id });
	change(offer);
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
	assert.throws(() => change({ op: "move", id, stage: "Done" }));
	apply(board, { session, reply }, 43);
	assert.throws(() => apply(board, { session, reply }, 43));
	assert.throws(() => change({ op: "save", id }));
	change({ ...ask, request: "b", text: "Friday" });
	assert.throws(() => apply(board, { session, reply }, 43));
	apply(board, { session, reply: { ...reply, kind: "draft", text: "Friday", request: "b" } }, 44);
	assert.throws(() => change({ op: "save", id }, user));
	change({ op: "save", id });
	assert.equal(task.saved?.text, "Friday");
	assert.equal(task.stage, "To do");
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
