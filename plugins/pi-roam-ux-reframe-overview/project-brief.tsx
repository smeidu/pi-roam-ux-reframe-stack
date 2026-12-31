import { type Context, type SessionId, sessionOf, type WorkspaceId, withCancel } from "@earendil-works/pi-roam/v1";
import { ROOT_MAIN } from "@earendil-works/pi-roam/v1/sessions";
import { useAction, useHeld, useLinks, useSelection } from "@earendil-works/pi-roam/v1/web";
import { useSessionModels } from "@earendil-works/pi-roam/v1/web/providers";
import { useNearestDefaults, useSessionAgent } from "@earendil-works/pi-roam/v1/web/sessions";
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { type BoardData, packet, parseSummary, type SummaryLine, sections } from "./briefing.ts";
import { Digest, type EvidencePage, SessionEvidence, Sessions } from "./contract.ts";
import { time } from "./team.tsx";

type SessionRow = { id: SessionId; name: string; href: string; latest: unknown; main: unknown };
type Props = { data: BoardData; from: number; workspace: WorkspaceId };
// Selecting a model is independent of the set of sessions whose work we read.
export function ProjectBrief({ data, from, workspace }: Props) {
	const list = useSelection(Sessions, { workspace });
	const links = useLinks();
	const defaults = useNearestDefaults(workspace);
	const model = defaults.kind === "ready" ? defaults.defaults?.model : null;
	const preferred = model ? JSON.stringify([model.provider, model.model]) : undefined;
	const [excluded, omit] = useState<string[]>([]);
	const [boardOnly, only] = useState(false);
	const rooms: SessionRow[] =
		list.kind === "ready"
			? list.rows
					.map((r) => ({
						id: sessionOf(r.row),
						name: r.name,
						href: links.href({ kind: "workspace", workspace: r.row }),
						latest: r.summary?.answeredAt ?? 0,
						main: r.summary?.main ?? ROOT_MAIN,
					}))
					.sort((a, b) => a.id.localeCompare(b.id))
			: [];

	if (list.kind !== "ready")
		return <small>{list.kind === "loading" ? "Finding sessions…" : "Project sessions unavailable."}</small>;
	if (list.moreAfter) return <LoadPage key={rooms.length} more={list.more} />;
	return (
		<section className="ro-ai">
			<ModelPicker rooms={rooms} preferred={preferred} waiting={defaults.kind === "loading"}>
				{(chosen) => (
					<Review
						key={JSON.stringify([from, rooms, boardOnly])}
						data={data}
						rooms={boardOnly ? [] : rooms}
						from={from}
						chosen={chosen}
						excluded={excluded}
						omit={omit}
						boardOnly={boardOnly}
						only={only}
					/>
				)}
			</ModelPicker>
		</section>
	);
}
function LoadPage({ more }: { more: (ctx: Context) => Promise<unknown> }) {
	const { run, error } = useAction();
	const [load] = useState(() => more);
	useEffect(() => {
		void run(load);
	}, [run, load]);
	return error ? (
		<button type="button" onClick={() => void run(more)}>
			Retry loading sessions
		</button>
	) : (
		<small>Finding all sessions…</small>
	);
}
type Report = EvidencePage | null;
type Finish = (id: SessionId, page: Report) => void;
// Keep each Read grant live through the preview. Withdrawal removes its data.
function ReadSession({ id, from, through, finish }: { id: SessionId; from: number; through: number; finish: Finish }) {
	const feed = useHeld(SessionEvidence, { session: id }, []);
	const read = feed.kind === "ready" ? feed.held.can.read : undefined;
	const { overlap } = useAction(read);
	const state = feed.kind;
	useEffect(() => {
		let live = true;
		let cancel: (() => void) | undefined;
		const timer = setTimeout(() => {
			if (live) {
				live = false;
				cancel?.();
				finish(id, null);
			}
		}, 20000);
		const end = (page: Report) => {
			clearTimeout(timer);
			if (live) finish(id, page);
		};
		if (read)
			void overlap(async (ctx) => {
				const scope = withCancel(ctx);
				cancel = () => scope.cancel();
				try {
					return await read.collect({ from, through }, scope.context);
				} finally {
					scope.cancel();
				}
			}).then((r) => end(r.kind === "done" ? r.value : null));
		else if (state !== "loading") end(null);
		return () => {
			live = false;
			clearTimeout(timer);
			cancel?.();
		};
	}, [id, read, state, from, through, finish, overlap]);
	return null;
}
type Selection = { room: SessionRow; expected: string };
function Review({
	data,
	rooms,
	from,
	chosen,
	excluded,
	omit,
	boardOnly,
	only,
}: {
	data: BoardData;
	rooms: SessionRow[];
	from: number;
	chosen?: Selection;
	excluded: string[];
	omit: (ids: string[]) => void;
	boardOnly: boolean;
	only: (v: boolean) => void;
}) {
	// The parent keys this read by time range and session revisions. Never carry a report into a new snapshot.
	const [through] = useState(Date.now);
	const [pages, set] = useState(() => new Map<SessionId, Report>());

	const finish = useCallback<Finish>(
		(id, page) => set((old) => (old.get(id) === page ? old : new Map(old).set(id, page))),
		[],
	);
	const included = rooms.flatMap((r) => {
		const page = pages.get(r.id);
		return page && !excluded.includes(r.id) ? [{ id: r.id, name: r.name, page }] : [];
	});
	const active = included.filter((s) => s.page.count > 0);
	const payload = packet(data, pages.size === rooms.length ? active : []);
	const missing = rooms.filter((r) => pages.get(r.id) === null).length;
	const partial = included.filter((s) => s.page.partial).length;
	const complete = pages.size === rooms.length;
	const total = active.reduce((n, r) => n + r.page.count, 0);
	return (
		<>
			{rooms.slice(0, pages.size + 3).map((r) => (
				<ReadSession key={r.id} id={r.id} from={from} through={through} finish={finish} />
			))}
			{chosen && complete ? (
				<Generate {...chosen} data={data} payload={payload} rooms={rooms} />
			) : (
				<button className="ro-primary" type="button" disabled>
					Create report
				</button>
			)}
			{!complete ? (
				<output>
					Checking project sessions · {pages.size} of {rooms.length}…
				</output>
			) : (
				<>
					{!data.length && !payload.extra.length && (
						<small>No activity to report. Try a longer time range or include more sessions.</small>
					)}
					{!!(missing || partial || excluded.length) && !boardOnly && (
						<small>
							{missing} unavailable · {partial} history limits reached · {excluded.length} excluded
						</small>
					)}
				</>
			)}
			<details className="ro-evidence">
				<summary data-ro-coverage={complete ? "" : undefined}>
					Sources ·{" "}
					{!complete
						? "Checking sessions…"
						: boardOnly
							? "Board only"
							: `${active.length} session${active.length === 1 ? "" : "s"} included`}
					{!!data.length && !boardOnly && ` · ${data.length} board event${data.length === 1 ? "" : "s"}`}
				</summary>
				{data.length > 0 && (
					<button type="button" className="ro-link" data-ro-board-only="" onClick={() => only(!boardOnly)}>
						{boardOnly ? "Include project sessions" : "Board only"}
					</button>
				)}
				{!boardOnly && complete && (
					<small>
						{rooms.length - missing} of {rooms.length} sessions checked · {payload.extra.length} of {total}{" "}
						completed replies. Long replies are shortened.{" "}
						{total > payload.extra.length ? "Replies sampled across the period." : ""}
					</small>
				)}
				{rooms.map((r) => {
					const page = pages.get(r.id);
					const replies = payload.extra.filter((d) => d.id === r.id);
					return (
						<article key={r.id}>
							<div className="ro-row">
								{page?.count ? (
									<label>
										<input
											type="checkbox"
											checked={!excluded.includes(r.id)}
											onChange={(e) =>
												omit(e.target.checked ? excluded.filter((x) => x !== r.id) : [...excluded, r.id])
											}
										/>
										{r.name}
									</label>
								) : (
									<strong>{r.name}</strong>
								)}
								<a className="ro-end" href={r.href}>
									Open session ↗
								</a>
							</div>
							<small>
								{!page
									? "Unavailable"
									: page.count
										? `${replies.length} of ${page.count} replies included`
										: "No completed text replies found"}
								{page?.partial ? " · Older entries not checked" : ""}
							</small>
							{replies.map((d) => (
								<div key={d.source} data-ro-source={d.source} tabIndex={-1}>
									<small>
										Source {d.source} · {time(Date.parse(d.at))}
									</small>
									<p className="ro-text">{d.excerpt}</p>
								</div>
							))}
						</article>
					);
				})}
			</details>
		</>
	);
}
// Discover the configured model through the native agent's settings. No transcript
// or worker request is needed to list a model, including in Board only mode.
type Option = { id: SessionId; key: string; label: string };
function ModelOption({ id, report }: { id: SessionId; report: (id: SessionId, option: Option | null) => void }) {
	const agent = useSessionAgent(id, ["settings", "main", "model"]);
	const data = agent.kind === "ready" ? agent.held.data : undefined;
	const settings = data?.settings,
		main = data?.main,
		base = data?.model;
	const choice = settings?.rows.find((r) => r.conversation === main)?.model ?? base;
	const allowed = agent.kind === "ready" && !!agent.held.can.send;
	const models = useSessionModels(allowed && choice ? id : undefined, "own");
	const provider = models.kind === "ready" ? models.rows.find((p) => p.provider === choice?.provider) : undefined;
	const model = provider?.models.find((m) => m.model === choice?.model);
	const key = choice && allowed && provider && model ? JSON.stringify([choice.provider, choice.model]) : "";
	const label = `${provider?.name} · ${model?.name || model?.model}`;
	useLayoutEffect(() => {
		report(id, key ? { key, id, label } : null);
		return () => report(id, null);
	}, [id, key, label, report]);
	return null;
}
function ModelPicker({
	rooms,
	preferred,
	waiting,
	children,
}: {
	rooms: SessionRow[];
	preferred?: string;
	waiting: boolean;
	children: (chosen?: Selection) => React.ReactNode;
}) {
	const [options, set] = useState(() => new Map<SessionId, Option>());
	const report = useCallback(
		(id: SessionId, option: Option | null) =>
			set((prev) => {
				if (!option && !prev.has(id)) return prev;
				const next = new Map(prev);
				if (option) next.set(id, option);
				else next.delete(id);
				return next;
			}),
		[],
	);
	const [selection, pick] = useState<Option>();
	const choices = rooms.flatMap((r) => options.get(r.id) ?? []);
	const unique = choices.filter((o, i) => choices.findIndex((v) => v.key === o.key) === i);
	const chosen = selection
		? choices.find((o) => o.id === selection.id && o.key === selection.key)
		: waiting
			? undefined
			: preferred
				? choices.find((o) => o.key === preferred)
				: unique.length === 1
					? unique[0]
					: undefined;
	const room = rooms.find((r) => r.id === chosen?.id);
	const duplicate = rooms.filter((r) => chosen && options.get(r.id)?.key === chosen.key);
	return (
		<>
			{rooms.map((r) => (
				<ModelOption key={r.id} id={r.id} report={report} />
			))}
			<label>
				Model
				<select
					aria-label="Model"
					value={chosen?.key ?? ""}
					onChange={(e) => pick(unique.find((o) => o.key === e.target.value))}
				>
					<option value="" disabled>
						{unique.length ? "Choose a model…" : "No available model"}
					</option>
					{unique.map((o) => (
						<option key={o.key} value={o.key}>
							{o.label}
							{o.key === preferred ? " (default)" : ""}
						</option>
					))}
				</select>
			</label>
			{unique.length > 0 && preferred && !chosen && !choices.some((o) => o.key === preferred) && (
				<small>Project default unavailable. Choose a model.</small>
			)}
			{!unique.length ? <small>Requires an available model in a session where you can send messages.</small> : null}
			{children(chosen && room ? { room, expected: chosen.key } : undefined)}
			{chosen && room && duplicate.length > 1 && (
				<details className="ro-usage">
					<summary>Change where usage is recorded</summary>
					<label>
						Usage record only · does not change sources
						<select
							aria-label="Usage session"
							value={room.id}
							onChange={(e) => pick(choices.find((o) => o.id === e.target.value))}
						>
							{duplicate.map((r) => (
								<option key={r.id} value={r.id}>
									{r.name}
								</option>
							))}
						</select>
					</label>
				</details>
			)}
		</>
	);
}
function Generate({
	rooms,
	room,
	expected,
	data,
	payload,
}: {
	rooms: SessionRow[];
	room: SessionRow;
	expected: string;
	data: BoardData;
	payload: ReturnType<typeof packet>;
}) {
	const feed = useHeld(Digest, { session: room.id }, ["choice"]);
	const models = useSessionModels(room.id, "own");
	const held = feed.kind === "ready" ? feed.held : undefined;
	const choice = held?.data.choice,
		send = held?.can.send;
	const provider = models.kind === "ready" ? models.rows.find((r) => r.provider === choice?.provider) : undefined;
	const action = useAction(held);
	const cancel = useRef<{ key: string; stop: () => void }>(undefined);
	const { extra, sources, tooLarge } = payload;
	const key = JSON.stringify([room.id, choice, sources, extra.map((d) => d.id)]);
	useEffect(() => {
		// End any outstanding request as soon as the approved inputs change.
		return () => {
			if (cancel.current?.key === key) cancel.current.stop();
		};
	}, [key]);
	const [result, set] = useState<{ key: string; lines: SummaryLine[] | undefined }>();
	const offering = provider?.models.find((m) => m.model === choice?.model);
	if (choice && expected !== JSON.stringify([choice.provider, choice.model]))
		return <small>Model changed. Choose again.</small>;
	if (!held || !send || !choice || !provider || !offering)
		return (
			<>
				<button className="ro-primary" type="button" disabled>
					Create report
				</button>
				<small>
					{feed.kind === "loading" || models.kind === "loading"
						? "Connecting…"
						: "Needs Send access and an available session model."}
				</small>
			</>
		);
	if (result?.key === key && result.lines)
		return (
			<>
				<button
					className="ro-link"
					data-ro-back=""
					type="button"
					onClick={(e) => {
						const form = e.currentTarget.closest(".ro-update");
						set(undefined);
						requestAnimationFrame(() => {
							form?.querySelector<HTMLSelectElement>("select:not(:disabled)")?.focus({ preventScroll: true });
							form?.closest(".ro-overview")?.scrollTo(0, 0);
						});
					}}
				>
					← Update me
				</button>
				<Summary lines={result.lines} extra={extra} board={data} rooms={rooms} />
			</>
		);
	return (
		<>
			{tooLarge && <small>Too much material. Exclude sessions or shorten the period.</small>}
			<div className="ro-row">
				<button
					data-ro-generate=""
					className="ro-primary"
					type="button"
					disabled={action.pending || tooLarge || (!data.length && !extra.length)}
					onClick={async () => {
						set(undefined);
						const response = await action.run(async (ctx) => {
							const scope = withCancel(ctx);
							const request = { key, stop: () => scope.cancel() };
							cancel.current = request;
							try {
								return await send.summarize({ choice, sources }, scope.context);
							} finally {
								if (cancel.current === request) cancel.current = undefined;
								scope.cancel();
							}
						});
						if (response.kind === "done")
							set({ key, lines: parseSummary(response.value, data.length + extra.length) });
					}}
				>
					{action.pending ? "Creating report…" : "Create report"}
				</button>
				{action.pending && (
					<button className="ro-link" type="button" onClick={() => cancel.current?.stop()}>
						Cancel
					</button>
				)}
			</div>
			{(!!data.length || !!extra.length) && (
				<small className="ro-terms">
					{provider.name} receives {extra.length ? "session names and reply excerpts" : ""}
					{extra.length && data.length ? " and " : ""}
					{data.length ? "board activity" : ""}. Charges may apply. Usage recorded in {room.name}. No chat message
					or tools.
				</small>
			)}
			{action.error && <p role="alert">Briefing unavailable or cancelled. Your activity is still here.</p>}
			{result &&
				(result.key !== key ? (
					<p>Sources or model changed. Create a new report.</p>
				) : (
					<p role="alert">No usable citations returned. Check the sources.</p>
				))}
		</>
	);
}
function Summary({
	lines,
	extra,
	board,
	rooms,
}: {
	board: BoardData;
	rooms: SessionRow[];
	lines: SummaryLine[];
	extra: ReturnType<typeof packet>["extra"];
}) {
	const ref = useRef<HTMLDivElement>(null);
	const count = new Set(extra.map((r) => r.id)).size;
	useEffect(() => {
		ref.current?.focus({ preventScroll: true });
		ref.current?.closest(".ro-overview")?.scrollTo(0, 0);
	}, []);
	return (
		<div data-ro-summary="" ref={ref} tabIndex={-1}>
			<small>
				Private report · {extra.length ? `${count} session${count === 1 ? "" : "s"}` : "Board only"} · Verify
				sources
			</small>
			{extra.length > 0 &&
				!lines.some((line) => extra.some((e) => e.source === line.source || line.also?.includes(e.source))) && (
					<p role="alert">
						The model only cited board events. This is not a project summary. Try another model or check the
						session sources.
					</p>
				)}
			{Object.entries(sections).map(([section, title]) => {
				const group = lines.filter((line) => (line.section ?? "progress") === section);
				if (!group.length) return null;
				return (
					<section key={section}>
						<h3>{title}</h3>
						{group.map(({ text, source, also }) => (
							<article key={`${source}-${text}`}>
								<p>{text}</p>
								{[...new Set([source, ...(also ?? [])])].map((n) => (
									<Citation key={n} number={n} board={board} extra={extra} rooms={rooms} />
								))}
							</article>
						))}
					</section>
				);
			})}
		</div>
	);
}

function Citation({
	number,
	board,
	extra,
	rooms,
}: {
	number: number;
	board: BoardData;
	extra: ReturnType<typeof packet>["extra"];
	rooms: SessionRow[];
}) {
	const [open, toggle] = useState(false);
	const reply = extra.find((r) => r.source === number);
	const event = board.find((d) => d.source === number);
	const source = reply ?? event;
	const room = reply && rooms.find((r) => r.id === reply.id);
	if (!source) return null;
	return (
		<>
			<button type="button" className="ro-link" aria-expanded={open} onClick={() => toggle(!open)}>
				{reply?.session ?? "Board"} · {number} {open ? "▴" : "▾"}
			</button>
			{open && (
				<div className="ro-citation" data-ro-citation={number}>
					<small>
						{event ? `${event.by} · ` : ""}
						{time(Date.parse(source.at))}
					</small>
					{event && (
						<p>
							<strong>{event.event}</strong>
						</p>
					)}
					{source.excerpt && <p className="ro-text">{source.excerpt}</p>}
					{room && <a href={room.href}>Open session ↗</a>}
				</div>
			)}
		</>
	);
}
