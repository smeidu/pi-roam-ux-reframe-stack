import assert from "node:assert/strict";
import { test } from "node:test";
import type { WorkspaceId } from "@earendil-works/pi-roam/v1";
import { HISTORY_LIMIT, readHistory, recordVisit, type VisitHistory } from "../history.ts";

const id = (n: number) => `01a2c36c-e1f9-70a8-b832-${String(n).padStart(12, "0")}` as WorkspaceId;

test("revisiting moves a session to the front without duplicates", () => {
	const entries = [id(1), id(2), id(3)];
	assert.deepEqual(recordVisit(entries, id(2)), [id(2), id(1), id(3)]);
	assert.equal(recordVisit(entries, id(1)), entries);
});

test("visit history has a cap", () => {
	let entries: VisitHistory = [];
	for (let i = 0; i <= HISTORY_LIMIT; i++) entries = recordVisit(entries, id(i));
	assert.equal(entries.length, HISTORY_LIMIT);
	assert.equal(entries[0], id(HISTORY_LIMIT));
	assert.equal(entries.includes(id(0)), false);
});

test("stored history contains only valid opaque ids", () => {
	assert.deepEqual(readHistory([id(2), id(2), id(1)]), [id(2), id(1)]);
	assert.deepEqual(readHistory([]), []);
	assert.equal(readHistory([{ title: "private" }]), undefined);
	assert.equal(readHistory([""]), undefined);
	assert.equal(readHistory(Array(HISTORY_LIMIT + 1).fill(id(1))), undefined);
});
