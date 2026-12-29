import { checkValue, WorkspaceId } from "@earendil-works/pi-roam/v1";

// Keep only enough opaque ids to find a replacement after a session is removed. Never store names or content.
export const HISTORY_LIMIT = 12;
export const RECENT_LIMIT = 3;
export type VisitHistory = readonly WorkspaceId[];

export function readHistory(value: unknown): VisitHistory | undefined {
	if (!Array.isArray(value) || value.length > HISTORY_LIMIT) return undefined;
	const ids = new Set<WorkspaceId>();
	for (const id of value) {
		if (typeof id !== "string" || id.length === 0 || checkValue(WorkspaceId, id) !== undefined) return undefined;
		ids.add(id as WorkspaceId);
	}
	return [...ids];
}

export function recordVisit(before: VisitHistory, session: WorkspaceId): VisitHistory {
	if (before[0] === session) return before;
	return [session, ...before.filter((id) => id !== session)].slice(0, HISTORY_LIMIT);
}
