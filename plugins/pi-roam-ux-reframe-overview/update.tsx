import type { WorkspaceId } from "@earendil-works/pi-roam/v1";
import { useState } from "react";
import { type Period, updates } from "./briefing.ts";
import type { Snapshot } from "./model.ts";
import { ProjectBrief } from "./project-brief.tsx";
import { time } from "./team.tsx";
import type { Change } from "./work.tsx";

export function Update({
	needs,
	change,
	pending,
	workspace,
	board,
	seen,
	open,
}: {
	board: Snapshot;
	needs: { id: string; title: string; reason: string }[];
	change?: Change;
	pending: boolean;
	workspace: WorkspaceId;
	seen: number;
	open: (id: string) => void;
}) {
	const [period, setPeriod] = useState<Period>("week");
	const [now] = useState(Date.now);
	const [draft, edit] = useState<{ revision: number; text: string }>();

	const { data, partial, from, rows } = updates(board, seen, period, now);

	return (
		<section className="ro-update">
			<div className="ro-row">
				<h2>Update me</h2>
				<select
					aria-label="Activity period"
					value={period}
					disabled={!!draft}
					onChange={(e) => setPeriod(e.target.value as Period)}
				>
					{seen > 0 && <option value="seen">Since board marker</option>}
					<option value="day">Last 24 hours</option>
					<option value="week">Last 7 days</option>
					<option value="all">All available history</option>
				</select>
			</div>
			<small>
				{from === 0 ? "All available history" : from ? `From ${time(from)}` : `After revision ${seen}`} · through{" "}
				{time(Math.max(now, board.activity[0]?.at ?? 0))} · {rows.length} board change{rows.length === 1 ? "" : "s"}
			</small>
			{partial && <p>Earlier board changes may be missing. Only the last 40 are kept.</p>}
			{needs.length > 0 && (
				<div className="ro-row ro-next">
					<strong>Up next · {needs.length} pending</strong>
					<button type="button" className="ro-link" onClick={() => open(needs[0]?.id ?? "")}>
						{needs[0]?.reason} · {needs[0]?.title} →
					</button>
				</div>
			)}
			<ProjectBrief key={`${period}-${from}`} workspace={workspace} data={data} from={from} />
			<div className="ro-row">
				<h3>Board activity · No AI</h3>
				{change && (data.length > 0 || draft) && (
					<button
						type="button"
						className="ro-end ro-link"
						data-ro-draft=""
						onClick={() =>
							edit(
								draft
									? undefined
									: {
											revision: board.revision,
											text: data
												.slice(0, 3)
												.map((d) => `${d.by}: ${d.event}`)
												.join("\n"),
										},
							)
						}
					>
						{draft ? "Discard draft" : "Draft team check-in"}
					</button>
				)}
			</div>
			{draft && change && (
				<form
					onSubmit={async (e) => {
						e.preventDefault();
						if (draft.revision === board.revision && (await change({ op: "checkin", text: draft.text })))
							open("");
					}}
				>
					<label>
						Review before posting
						<textarea
							name="boardDigest"
							maxLength={2000}
							value={draft.text}
							onChange={(e) => edit({ ...draft, text: e.target.value })}
						/>
					</label>
					<small>
						Based on the latest board events in this period, not the AI reply or session preview. Everyone with
						board access can read your post.
					</small>
					{draft.revision !== board.revision && (
						<p role="alert">Board changed. Copy your edits and start a fresh draft.</p>
					)}
					<button
						className="ro-primary"
						type="submit"
						disabled={pending || !draft.text.trim() || draft.revision !== board.revision}
					>
						Post check-in
					</button>
				</form>
			)}
			{!data.length && <p>No board changes in this period. Session replies are separate.</p>}
			{data.map((d, i) => {
				const ticket = board.tasks.find((t) => t.id === rows[i]?.task);
				return (
					<article tabIndex={-1} data-ro-source={d.source} key={d.source}>
						<strong>
							{d.source}. {d.event}
						</strong>{" "}
						{ticket && (
							<button className="ro-link" type="button" onClick={() => open(ticket.id)}>
								Open ticket →
							</button>
						)}
						<p>{d.excerpt}</p>
						<small>
							{d.by} · {time(Date.parse(d.at))}
						</small>
					</article>
				);
			})}
		</section>
	);
}
