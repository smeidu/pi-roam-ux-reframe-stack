import { appendedPath, invalid, pathBelow, type ThingListRow } from "@earendil-works/pi-roam/v1";
import type { Pin } from "./contract.ts";

// Pin only content that opens in Roam, never configuration or another board's settings.
export function pinType(row: ThingListRow) {
	if (!row.letIn || row.hidden || !row.available || row.from !== null || row.blocked) return;
	switch (row.kind) {
		case "pi.html-widgets.widget":
			return "Mini app";
		case "pi.markdown-documents.document":
			return "Document";
		case "pi.canvas.board":
			return "Canvas";
	}
}
export const pinLimit = 12;
export function pinKey(pin: Pin) {
	return pin.kind === "file" ? `file:${pin.path}` : `thing:${pin.thing}`;
}
// Portable, project-relative paths only. The Files service resolves symlinks and
// checks machine access as the person, both when picking and when opening.
export function projectPath(folder: string, relative: string) {
	if (
		!relative ||
		relative.includes("\\") ||
		relative.includes("\0") ||
		relative.includes(":") ||
		relative.split("/").some((s) => !s || s === "." || s === "..")
	)
		throw invalid("args", "Choose a file inside the project folder.");
	const full = appendedPath(folder, relative);
	if (!full || pathBelow(folder, full)?.join("/") !== relative) throw invalid("args", "Invalid project file.");
	return full;
}
