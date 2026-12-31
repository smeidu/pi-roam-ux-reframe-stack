import { digestLimit, type EvidencePage } from "./contract.ts";
import type { Snapshot } from "./model.ts";
export type Period = "seen" | "day" | "week" | "month" | "all";
export function updates(board: Snapshot, seen: number, period: Period, now: number) {
	const marker = period === "seen" && seen > 0 ? seen : 0;
	const cutoff = period === "all" ? 0 : now - (period === "month" ? 30 : period === "week" ? 7 : 1) * 86400000;
	const rows = board.activity.filter((a, i) => (marker ? board.revision - i > marker : a.at >= cutoff));
	const partial =
		board.revision > board.activity.length &&
		(marker ? marker < board.revision - board.activity.length : rows.length === board.activity.length);
	// Deliberately omit IDs, instructions, links, legacy notes and full conversations.
	const data = rows.map((a, i) => {
		const update = board.checkins?.find(
			(u) => u.at === a.at && u.by.person === a.person && /^(Posted a check-in|Checked in for )/.test(a.what),
		);
		const decision =
			a.what === "Pinned a decision"
				? [board.decision, ...(board.decisions ?? [])].find((d) => d?.at === a.at && d.by.person === a.person)
				: undefined;
		const task = board.tasks.find((t) => t.id === a.task);
		const entry = task?.thread?.find(
			(e) => e.at === a.at && (e.kind === "question" || e.kind === "draft" || e.kind === "review"),
		);
		const detail = update?.text ?? decision?.text ?? entry?.text;
		return {
			source: i + 1,
			at: new Date(a.at).toISOString(),
			by: a.by.slice(0, 80),
			event: a.what.slice(0, 220),
			excerpt: detail && detail.length > 270 ? `${detail.slice(0, 269)}…` : detail,
		};
	});
	return { rows, partial, data, from: marker ? board.activity[rows.length]?.at : cutoff };
}
// Preserve the latest result as well as earlier milestones. Input is newest first.
export function spread<T>(values: readonly T[], size: number): T[] {
	if (values.length <= size) return [...values];
	return Array.from(
		{ length: size },
		(_, i) => values[Math.round((i * (values.length - 1)) / Math.max(1, size - 1))] as T,
	);
}
export function clip(text: string, limit: number) {
	if (text.length <= limit) return text;
	const end = Math.floor(limit / 3);
	const start = text.slice(0, limit - end - 3).replace(/[\uD800-\uDBFF]$/, "");
	return `${start} … ${text.slice(-end).replace(/^[\uDC00-\uDFFF]/, "")}`;
}
export type BoardData = ReturnType<typeof updates>["data"];
export type Evidence = { id: string; name: string; page: EvidencePage };
// Allocate space across sessions, not by global recency. Never silently drop a session.
export function packet(board: BoardData, included: Evidence[]) {
	const active = included.filter((s) => s.page.replies.length);
	function build(size: number, limit: number) {
		let number = board.length;
		const extra = active.flatMap((s) =>
			spread(s.page.replies, size).map((r) => ({
				id: s.id,
				source: ++number,
				session: s.name.slice(0, 120),
				at: new Date(r.at).toISOString(),
				excerpt: clip(r.excerpt, limit),
			})),
		);
		const sources = JSON.stringify([...board, ...extra.map(({ id: _, ...v }) => v)]);
		return { extra, sources, tooLarge: sources.length > digestLimit };
	}
	// Keep short updates intact even when one busy session has many replies.
	let size = 12,
		limit = 1800;
	let next = build(size, limit);
	while (next.tooLarge && next.extra.length && (size > 1 || limit > 220)) {
		if (limit > 750 || size === 1) limit = Math.max(220, Math.floor(limit * 0.72));
		else size = Math.max(1, Math.floor(size * 0.8));
		next = build(size, limit);
	}
	return next;
}
export const sections = { outcomes: "Outcomes & decisions", progress: "In progress", attention: "Needs attention" };
export type SummaryLine = { source: number; text: string; section?: keyof typeof sections; also?: number[] };
export function parseSummary(raw: string, count: number): SummaryLine[] | undefined {
	try {
		const rows: unknown = JSON.parse(
			raw
				.trim()
				.replace(/^```(?:json)?\s*/, "")
				.replace(/```$/, ""),
		);
		const valid = (n: number) => Number.isInteger(n) && n >= 1 && n <= count;
		if (!Array.isArray(rows) || !rows.length || rows.length > 16) return;
		const result: SummaryLine[] = [];
		for (const row of rows) {
			if (!row || !valid(row.source) || typeof row.text !== "string" || !row.text.trim() || row.text.length > 500)
				return;
			const item: SummaryLine = { source: row.source, text: row.text.trim() };
			if (row.section !== undefined) {
				if (typeof row.section !== "string" || !Object.hasOwn(sections, row.section)) return;
				item.section = row.section;
			}
			if (row.also !== undefined) {
				if (!Array.isArray(row.also) || row.also.length > 4 || !row.also.every(valid)) return;
				item.also = row.also;
			}
			if (!result.some((other) => other.text === item.text && other.source === item.source)) result.push(item);
		}
		return result;
	} catch {
		return;
	}
}
