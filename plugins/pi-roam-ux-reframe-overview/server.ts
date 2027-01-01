import {
	allow,
	type Ctx,
	constant,
	defineFacet,
	deny,
	eq,
	forbidden,
	idOf,
	invalid,
	Locate,
	mayMake,
	method,
	NO_THING,
	NOT_ASKED,
	obj,
	type PiRoamPrincipal,
	pathBelow,
	queries,
	query,
	ShareList,
	str,
	type ThingId,
	ThingsList,
	Workspace,
	type WorkspaceId,
	withTicks,
} from "@earendil-works/pi-roam/v1";
import { Project } from "@earendil-works/pi-roam/v1/coding";
import { Files } from "@earendil-works/pi-roam/v1/files";
import { serveMarks, serveSelections, thingServer } from "@earendil-works/pi-roam/v1/server";
import { SessionDefaultsKind, SessionWorkspace } from "@earendil-works/pi-roam/v1/sessions";
import {
	Board,
	BoardId,
	BoardRows,
	FirstSave,
	type Pin,
	PinnedProjects,
	Seen,
	Sessions,
	SidebarPin,
} from "./contract.ts";
import { apply, empty, type Member, type Mutation, participants, readBoard, type Snapshot } from "./model.ts";
import { pinType, projectPath } from "./pin-model.ts";
import { overview } from "./plugin.ts";

const Boards = overview.table("boards", { version: 1, columns: { id: BoardId, snapshot: str() }, key: ["id"] });
// Private to this server facet. No raw replace method on the board contract.
const Store = overview.local("store", {
	version: 1,
	params: {},
	members: {
		rows: queries(obj({ snapshot: str() }), { one: obj({ id: BoardId }) }),
		update: method(obj({ id: BoardId, mutation: str() })),
		clear: method(obj({ id: BoardId })),
	},
});
function person(ctx: Ctx<PiRoamPrincipal>) {
	const p = ctx.principal;
	if (p?.kind !== "person") throw forbidden("Overview: person required");
	return { person: p.person, name: p.name };
}
// Read through the caller's own capabilities. Shared snapshots contain references,
// never absolute machine paths, widget HTML, file contents or session names.
async function checkPin(pin: Pin, workspace: WorkspaceId, ctx: Ctx<PiRoamPrincipal>) {
	const unavailable = () => forbidden("Choose an accessible item in this project.");
	if (pin.kind === "thing") {
		const ref = await ctx.get(Locate, {
			...NOT_ASKED,
			workspace: pin.session ?? workspace,
			thing: pin.thing,
			under: workspace,
		});
		const held = await ref.located.watch(ctx);
		try {
			const a = held.value;
			if (a.kind !== "ready" || a.placement !== "here" || !pinType(a.row)) throw unavailable();
			const home = a.path.at(-1);
			if (
				pin.session !== undefined
					? home?.kind !== SessionWorkspace.name ||
						home.workspace !== pin.session ||
						a.path.at(-2)?.workspace !== workspace
					: home?.workspace !== workspace
			)
				throw unavailable();
		} finally {
			await held.stop();
		}
		return;
	}
	const things = await ctx.get(ThingsList, { workspace, kind: SessionDefaultsKind.name, from: "here" });
	const listed = await things.list.watch(ctx);
	const row = listed.value.rows.find((r) => !r.hidden && r.fixed);
	await listed.stop();
	const thing = row && idOf(SessionDefaultsKind, row);
	if (!thing) throw unavailable();
	const defaults = withTicks(await ctx.get(SessionDefaultsKind.contract, { workspace, thing }), "read");
	if (!defaults) throw unavailable();
	const settings = await defaults.defaults.watch(ctx);
	const choice = settings.value.location;
	await settings.stop();
	if (choice?.kind !== "folder") throw unavailable();
	const { folder, machine } = choice.location;
	const path = projectPath(folder, pin.path);
	const files = await ctx.get(Files, { workspace, machine });
	const entry = await files.info({ path }, ctx).catch(() => {
		throw unavailable();
	});
	if (entry.kind !== "file" || pathBelow(folder, entry.path)?.join("/") !== pin.path) throw unavailable();
}

type HumanCommand = Extract<Mutation, { actor: Member }>["command"];
async function recipientFor(command: HumanCommand, workspace: WorkspaceId, thing: ThingId, ctx: Ctx<PiRoamPrincipal>) {
	const recipientId =
		command.op === "offer" || command.op === "requestReview" || command.op === "checkin"
			? command.recipient
			: (command.op === "assign" || command.op === "add") && command.assignment?.kind === "person"
				? command.assignment.recipient
				: undefined;

	if (recipientId) {
		const share = await ctx.get(ShareList, { workspace, thing });
		const held = await share.list.watch(ctx);
		try {
			return participants(held.value.rows).find((p) => p.person === recipientId);
		} finally {
			await held.stop();
		}
	}
}

// Queue the check and native make across callers, not just tabs of one person.
// Never create as the plugin: Workspace checks Make again at commit and the
// new board performs its normal permission, recipient and revision checks.
async function first(workspace: WorkspaceId, command: HumanCommand, ctx: Ctx<PiRoamPrincipal>) {
	const actor = person(ctx);
	const place = await ctx.get(Workspace, { workspace });
	if (place.info.value.kind !== Project.name || !place.makeThing || !place.makes || !mayMake(place.makes.value, Board))
		throw forbidden("Project editor required.");
	if (command.op !== "pin" && command.op !== "pinItem" && command.op !== "add" && command.op !== "checkin")
		throw invalid("args", "Choose an item to save.");
	if (command.op === "pin" && !command.decision.text.trim()) throw invalid("args", "Enter a decision.");
	if (command.op === "pinItem") await checkPin(command.pin, workspace, ctx);
	const recipient = await recipientFor(command, workspace, NO_THING, ctx);
	apply(empty(), { actor, recipient, command, revision: 0, manage: true }, Date.now());
	const list = await ctx.get(ThingsList, { workspace, kind: Board.name, from: "here" });
	const held = await list.list.watch(ctx);
	try {
		if (held.value.rows.some((r) => r.from === null))
			throw invalid("args", "A board is now available. Review it and save again.");
	} finally {
		await held.stop();
	}
	const made = await place.makeThing({ kind: Board.name, name: "Overview", input: {} }, ctx);
	const thing = made.thing as BoardId;
	const ref = withTicks(await ctx.get(Board.contract, { workspace, thing }), "manage", "write");
	if (!ref) throw forbidden("Board unavailable.");
	if (command.op === "pin") await ref.pin({ revision: 0, decision: command.decision }, ctx);
	else await ref.change({ revision: 0, command }, ctx);
	return thing;
}
export default defineFacet((host) => {
	const starting = new Map<WorkspaceId, Promise<void>>();
	host.serve(
		FirstSave,
		({ workspace }) => ({
			save: async (command, ctx) => {
				const run = (starting.get(workspace) ?? Promise.resolve()).then(() => first(workspace, command, ctx));
				const end = run.then(
					() => {},
					() => {},
				);
				starting.set(workspace, end);
				try {
					return await run;
				} finally {
					if (starting.get(workspace) === end) starting.delete(workspace);
				}
			},
			// The first Add & start can finish before the page receives its board hold.
			sent: async ({ board: thing, id, request }, ctx) => {
				person(ctx);
				const ref = withTicks(await ctx.get(Board.contract, { workspace, thing }), "write");
				if (!ref) throw forbidden("Board unavailable.");
				return ref.change({ revision: 0, command: { op: "sent", id, request } }, ctx);
			},
		}),
		{ admit: (_params, p) => constant(p.kind === "person" ? allow({}) : deny("Overview: person required")) },
	);
	serveMarks(host, [Seen, SidebarPin]);
	serveSelections(host, [Sessions, BoardRows, PinnedProjects]);
	host.serve(Store, (_params, self) => {
		const rows = self.table(Boards);
		return {
			rows: self.queries(
				rows,
				{ map: ({ snapshot }) => ({ snapshot }), reads: ["snapshot"] },
				{ one: ({ id }: { id: BoardId }) => query(Boards).where((r) => eq(r.id, id)) },
			),
			update: ({ id, mutation }, ctx) =>
				self.tx(async (tx) => {
					const found = await tx.get(rows, { id });
					const board: Snapshot = found ? readBoard(found.snapshot) : empty();
					apply(board, JSON.parse(mutation), Date.now());
					tx.put(rows, { id, snapshot: JSON.stringify(board) });
					return null;
				}, ctx),
			clear: ({ id }, ctx) =>
				self.tx(async (tx) => {
					tx.delete(rows, { id });
					return null;
				}, ctx),
		};
	});
	thingServer(host, Board, {
		implement: ({ thing, workspace, self, granted }) => {
			const store = self.get(Store, {});
			const update = (mutation: Mutation, ctx: Ctx<PiRoamPrincipal>) =>
				store.update({ id: thing, mutation: JSON.stringify(mutation) }, ctx);
			return {
				snapshot: () =>
					self.derive(
						[self.liveQuery(store.rows.one, { id: thing }, { first: 1 })],
						([{ rows }]) => rows[0]?.snapshot ?? JSON.stringify(empty()),
					),
				change: async ({ command, revision }, ctx) => {
					const actor = person(ctx);
					if (command.op === "pinItem") {
						if (!granted.has("manage")) throw forbidden("Only board editors can pin items.");
						await checkPin(command.pin, workspace, ctx);
					}
					const recipient = await recipientFor(command, workspace, thing, ctx);
					return update({ actor, recipient, command, revision, manage: granted.has("manage") }, ctx);
				},
				pin: ({ decision, revision }, ctx) =>
					update(
						{ actor: person(ctx), command: { op: "pin", decision }, revision, manage: granted.has("manage") },
						ctx,
					),
				reply: (reply, ctx) => {
					const p = ctx.principal;
					if (p?.kind !== "worker") throw forbidden("Overview: agent required");
					return update({ session: p.session, reply }, ctx);
				},
			};
		},
		deleted: async (thing, ctx) => {
			await (await ctx.get(Store, {})).clear({ id: thing }, ctx);
		},
	});
});
