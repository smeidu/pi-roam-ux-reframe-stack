import {
	type Ctx,
	defineFacet,
	eq,
	forbidden,
	method,
	obj,
	type PiRoamPrincipal,
	queries,
	query,
	ShareList,
	str,
} from "@earendil-works/pi-roam/v1";
import { serveMarks, serveSelections, thingServer } from "@earendil-works/pi-roam/v1/server";
import { Board, BoardId, BoardRows, Seen, Sessions } from "./contract.ts";
import { apply, empty, type Member, type Mutation, participants, readBoard, type Snapshot } from "./model.ts";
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
export default defineFacet((host) => {
	serveMarks(host, [Seen]);
	serveSelections(host, [Sessions, BoardRows]);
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
					const recipientId =
						command.op === "offer"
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
