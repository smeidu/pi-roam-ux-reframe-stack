import type { PersonId } from "@earendil-works/pi-roam/v1";
import { useContext, useState } from "react";
import { Directory } from "./assignment.tsx";
import type { Snapshot, Task } from "./model.ts";
import type { Change, Room } from "./work.tsx";
export const time = (at: number) => new Date(at).toLocaleString(undefined, { dateStyle: "medium", timeStyle: "short" });
export function Team({
	board,
	change,
	write,
	me,
	pending,
}: {
	board: Snapshot;
	change: Change;
	write: boolean;
	me: PersonId;
	pending: boolean;
}) {
	const people = useContext(Directory)?.people ?? [];
	const [posting, show] = useState(false);
	const [all, expand] = useState(false);
	const logs = board.checkins ?? [];
	return (
		<section className="ro-team">
			<div className="ro-row">
				<h3>Team check-ins</h3>
				{write && (
					<button type="button" className="ro-link ro-end" aria-expanded={posting} onClick={() => show(!posting)}>
						{posting ? "Cancel" : "+ Check in"}
					</button>
				)}
			</div>
			{write && (
				<form
					hidden={!posting}
					onSubmit={async (e) => {
						e.preventDefault();
						const form = e.currentTarget,
							f = new FormData(form);
						const recipient = people.find((p) => p.person === f.get("person"))?.person;
						if (await change({ op: "checkin", recipient, text: String(f.get("update")) })) {
							form.reset();
							show(false);
						}
					}}
				>
					<fieldset disabled={pending}>
						<textarea
							name="update"
							aria-label="Team check-in"
							maxLength={2000}
							required
							placeholder="What changed? What’s blocked or next?"
						/>
						<div className="ro-row">
							<select name="person" aria-label="For the attention of">
								<option value="">For the team</option>
								{people.map((p) => (
									<option key={p.person} value={p.person}>
										For {p.name}
									</option>
								))}
							</select>
							<button className="ro-primary" type="submit">
								Post check-in
							</button>
						</div>
						<small>Visible to all board readers.</small>
					</fieldset>
				</form>
			)}
			{!logs.length && !posting && (
				<small>{write ? "Share progress, a blocker or your next step." : "No updates yet."}</small>
			)}
			{logs.slice(0, all ? 30 : 1).map((u, i) => (
				<article key={`${u.at}-${i}`}>
					<strong>{u.by.name}</strong>
					{u.recipient && <strong> → {u.recipient.person === me ? "You" : u.recipient.name}</strong>}{" "}
					<small>{time(u.at)}</small>
					<p className="ro-text">{u.text}</p>
				</article>
			))}
			{logs.length > 1 && (
				<button type="button" className="ro-link" onClick={() => expand(!all)}>
					{all ? "Show latest" : `Earlier updates · ${logs.length - 1}`}
				</button>
			)}
		</section>
	);
}
export function History({ board, rooms }: { board: Snapshot; rooms: Room[] }) {
	if (!board.decisions?.length) return null;
	return (
		<details className="ro-fold ro-history">
			<summary>
				Past decisions <small>{board.decisions.length}</small>
			</summary>
			{board.decisions.map((d, i) => {
				const source = rooms.find((r) => r.id === d.source);
				return (
					<article key={`${d.at}-${i}`} className="ro-pin">
						<p className="ro-text">{d.text}</p>
						<small>
							{d.by.name} · {time(d.at)}{" "}
							{source ? (
								<a href={source.href}>View source →</a>
							) : d.source ? (
								" · Source unavailable or not loaded"
							) : null}
						</small>
					</article>
				);
			})}
		</details>
	);
}
export function Review({
	task: t,
	change,
	me,
	mine,
	write,
}: {
	task: Task;
	change: Change;
	me: PersonId;
	mine: boolean;
	write: boolean;
}) {
	const people = useContext(Directory)?.people ?? [];
	const r = t.review,
		id = t.id;
	if (!r)
		return mine && t.stage !== "Done" && !t.unassigned && !t.offer && people.length ? (
			<details>
				<summary>Ask a teammate to review</summary>
				<form
					onSubmit={async (e) => {
						e.preventDefault();
						const data = new FormData(e.currentTarget);
						const recipient = people.find((p) => p.person === data.get("person"))?.person;
						if (recipient)
							await change({ op: "requestReview", id, recipient, text: String(data.get("request")) });
					}}
				>
					<select name="person" required defaultValue="" aria-label="Reviewer">
						<option value="" disabled>
							Choose a teammate
						</option>
						{people.map((p) => (
							<option key={p.person} value={p.person}>
								{p.name}
							</option>
						))}
					</select>
					<textarea
						name="request"
						required
						maxLength={2000}
						aria-label="Review request"
						placeholder="What should they check?"
					/>
					<small>Shared on this ticket. You stay responsible.</small>
					<button type="submit">Request review</button>
				</form>
			</details>
		) : null;
	const reviewer = write && r.reviewer.person === me;
	const respond = (response: "accept" | "finish" | "withdraw" | "decline", text?: string) =>
		change({ op: "respondReview", id, response, text });
	return (
		<section className="ro-review">
			<strong>
				{t.owner.name} → {r.reviewer.name} · {r.accepted ? "Review in progress" : "Review requested"}
			</strong>
			<p className="ro-text">{r.text}</p>
			<small>
				Ownership stays with {t.owner.name}.{" "}
				{mine ? "Finish or withdraw the review before reassigning or completing the task." : ""}
			</small>
			{reviewer && r.accepted && (
				<form
					onSubmit={(e) => {
						e.preventDefault();
						void respond("finish", String(new FormData(e.currentTarget).get("feedback")));
					}}
				>
					<textarea
						required
						maxLength={2000}
						aria-label="Review feedback"
						name="feedback"
						placeholder="Share your feedback on this ticket…"
					/>
					<button type="submit" className="ro-primary">
						Post review
					</button>
				</form>
			)}
			<div className="ro-row">
				{reviewer && (
					<>
						{!r.accepted && (
							<button type="button" className="ro-primary" onClick={() => respond("accept")}>
								Accept review
							</button>
						)}
						<button type="button" onClick={() => respond("decline")}>
							Decline review
						</button>
					</>
				)}
				{mine && (
					<button className="ro-link" type="button" onClick={() => respond("withdraw")}>
						Withdraw review
					</button>
				)}
			</div>
		</section>
	);
}
