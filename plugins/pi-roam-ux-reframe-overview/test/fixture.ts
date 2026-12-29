import { cp, mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { basename, join } from "node:path";
import type { TestContext } from "node:test";
import { fileURLToPath } from "node:url";
// Like a Git install: the host provides Pi Roam, not a local devDependency.
export async function fixture(t: TestContext) {
	const dir = await mkdtemp(join(tmpdir(), "overview-test-"));
	t.after(() => rm(dir, { recursive: true, force: true }));
	const source = join(dir, "overview");
	await cp(fileURLToPath(new URL("../", import.meta.url)), source, {
		recursive: true,
		filter: (f) => !["node_modules", ".git"].includes(basename(f)),
	});
	return { dir, source };
}
