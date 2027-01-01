import type { WorkspaceId } from "@earendil-works/pi-roam/v1";
import { type ReactNode, useState } from "react";
import { type Period, updates } from "./briefing.ts";
import type { Snapshot } from "./model.ts";
import { ProjectBrief } from "./project-brief.tsx";
import { time } from "./team.tsx";
import type { Change } from "./work.tsx";

export function Update({
	activity,
	change,
	pending,
	workspace,
	board,
	seen,
	open,
}: {
	board: Snapshot;
	activity?: ReactNode;
	change?: Change;
	pending: boolean;
	workspace: WorkspaceId;
	seen: number;
	open: (id: string) => void;
}) {
	const [period, setPeriod] = useState<Period>("day");
	const [now] = useState(Date.now);
	const [draft, edit] = useState<{ revision: number; text: string }>();

	const since = seen > 0 ? board.activity[board.revision - seen]?.at : undefined;
	const range = period === "seen" && since === undefined ? "day" : period;
	const { data, from } = updates(board, seen, range, now);
	// The activity log always retains all available changes; the time range only scopes the report and check-in.
	const log = updates(board, seen, "all", now);
	return (
		<div className="ro-report-layout">
			<section className="ro-detail ro-update">
				<h3>Private report</h3>
				<label>
					Time range
					<select
						aria-label="Time range"
						value={range}
						disabled={!!draft}
						onChange={(e) => setPeriod(e.target.value as Period)}
					>
						{since !== undefined && <option value="seen">Since {time(since)}</option>}
						<option value="day">Last 24 hours</option>
						<option value="week">Last 7 days</option>
						<option value="month">Last 30 days</option>
						<option value="all">All available history</option>
					</select>
				</label>
				<ProjectBrief workspace={workspace} data={data} from={from ?? now} />
			</section>
			{(log.rows.length > 0 || draft) && (
				<section className="ro-detail ro-log">
					{activity}
					{change && (data.length > 0 || draft) && (
						<button
							type="button"
							className="ro-link"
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
					{log.partial && <small>Showing the latest 40 board changes.</small>}
					{draft && change && (
						<form
							onSubmit={async (e) => {
								e.preventDefault();
								if (draft.revision === board.revision && (await change({ op: "checkin", text: draft.text })))
									edit(undefined);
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
								Based on the latest board events in this period, not the AI reply or session preview. Everyone
								with board access can read your post.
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

					{log.data.map((d, i) => {
						const ticket = board.tasks.find((t) => t.id === log.rows[i]?.task);
						return (
							<article tabIndex={-1} data-ro-source={d.source} key={d.source}>
								<strong>{d.event}</strong>{" "}
								{ticket && (
									<button className="ro-link" type="button" onClick={() => open(ticket.id)}>
										Open ticket →
									</button>
								)}
								{d.excerpt && <p>{d.excerpt}</p>}
								<small>
									{d.by} · {time(Date.parse(d.at))}
								</small>
							</article>
						);
					})}
				</section>
			)}
		</div>
	);
}
