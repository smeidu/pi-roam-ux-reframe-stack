import {
	type Ctx,
	defineFacet,
	eq,
	forbidden,
	idOf,
	Locate,
	method,
	NOT_ASKED,
	obj,
	type PiRoamPrincipal,
	pathBelow,
	queries,
	query,
	ShareList,
	str,
	ThingsList,
	type WorkspaceId,
	withTicks,
} from "@earendil-works/pi-roam/v1";
import { Files } from "@earendil-works/pi-roam/v1/files";
import { serveMarks, serveSelections, thingServer } from "@earendil-works/pi-roam/v1/server";
import { SessionDefaultsKind, SessionWorkspace } from "@earendil-works/pi-roam/v1/sessions";
import { Board, BoardId, BoardRows, type Pin, PinnedProjects, Plain, Seen, Sessions, SidebarPin } from "./contract.ts";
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
export default defineFacet((host) => {
	serveMarks(host, [Seen, SidebarPin, Plain]);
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
					const recipientId =
						command.op === "offer" || command.op === "requestReview" || command.op === "checkin"
							? command.recipient
							: (command.op === "assign" || command.op === "add") && command.assignment?.kind === "person"
								? command.assignment.recipient
								: undefined;
					let recipient: Member | undefined;
					if (recipientId) {
						const share = await ctx.get(ShareList, { workspace, thing });
						const held = await share.list.watch(ctx);
						try {
							recipient = participants(held.value.rows).find((p) => p.person === recipientId);
						} finally {
							await held.stop();
						}
					}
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
