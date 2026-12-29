// A real Home → Coding → Work round trip across several routes and a reload, on a separate temporary Pi.
import assert from "node:assert/strict";
import { cp, mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { basename, join } from "node:path";
import { test } from "node:test";
import { BACKGROUND_CONTEXT, type WorkspaceId } from "@earendil-works/pi-roam/v1";
import { CodingApp, Project } from "@earendil-works/pi-roam/v1/coding";
import { SessionWorkspace } from "@earendil-works/pi-roam/v1/sessions";
import {
	BROWSER_SKIP,
	DESKTOP,
	openPage,
	owner,
	PHONE,
	TEST_MODEL_PROVIDER,
	testModelProvider,
	thingsStore,
} from "@earendil-works/pi-roam/v1/testing";

const ROOT = "[data-home-ux-work]";
const TILE = '[data-app-tile="smeidu.reframe.home.work-tile"]';
const WORK_PATH = "/?app=smeidu.reframe.home.work";

test(
	"Home opens Work; viewed sessions survive reload and an archived session falls out",
	{ skip: BROWSER_SKIP },
	async (t) => {
		const ctx = BACKGROUND_CONTEXT;
		// Run the source like an installed folder, outside the testing Pi's npm package tree.
		const fixture = await mkdtemp(join(tmpdir(), "home-view-ux-test-"));
		t.after(() => rm(fixture, { recursive: true, force: true }));
		await cp(process.env.UX_STACK ?? process.cwd(), fixture, {
			recursive: true,
			filter: (path) => ![".git", "node_modules"].includes(basename(path)),
		});
		const page = await openPage(
			{
				plugins: [fixture, TEST_MODEL_PROVIDER],
				as: owner,
				viewport: DESKTOP,
				ownServer: "Plugin source in a temporary folder",
			},
			ctx,
		);
		try {
			const { browser, server } = page;
			const store = await thingsStore(server.host, ctx);
			const by = { kind: "person", person: page.as.person } as const;
			await testModelProvider(server, { by: page.as, workspace: store.pi }, ctx);
			const project = await store.makeWorkspace(
				{ workspace: store.pi, name: "Alpine guide", kind: Project.name, input: { folder: server.home }, by },
				ctx,
			);
			const make = (name: string) =>
				store.makeWorkspace({ workspace: project, kind: SessionWorkspace.name, name, input: {}, by }, ctx);
			const a = await make("Sunrise hike");
			const b = await make("Packing list");
			const shows = (text: string) =>
				browser.wait(
					`document.querySelector(${JSON.stringify(ROOT)})?.textContent.includes(${JSON.stringify(text)})`,
				);
			const workLink = (path: string) => `${ROOT} a[href*="${path}"]`;
			const sessionPath = (session: WorkspaceId) => `/w/${store.pi}/${project}/${session}?app=${CodingApp}`;
			await page.open("/");
			assert.deepEqual(server.errors, []);
			await browser.click(TILE);
			await shows("Open projects");
			await browser.click(`${ROOT} a[href="/?app=${CodingApp}"]`);
			await browser.wait(
				'location.search.includes("pi.coding.app") && document.body.textContent.includes("Alpine guide")',
			);
			await browser.back();
			await shows("Open projects");
			await browser.click(workLink("~new"));
			await browser.wait(
				'location.pathname.includes("~new") && document.body.textContent.includes("What do you want to do?")',
			);
			await page.open(sessionPath(a));
			await browser.wait(
				`Object.entries(localStorage).some(([k,v]) => k.includes("seen-sessions") && v.includes("${a}"))`,
			);
			await page.open(WORK_PATH);
			await shows("Last viewed by you");
			await shows("Sunrise hike");
			await shows("Alpine guide");
			await page.open(sessionPath(b));
			await browser.wait(
				`Object.entries(localStorage).some(([k,v]) => k.includes("seen-sessions") && v.includes("${b}"))`,
			);
			await page.open(WORK_PATH);
			await shows("Recently viewed");
			await shows("Packing list");
			await browser.reload();
			await shows("Packing list");
			assert.match(await browser.text(workLink(`/at/w/${b}`)), /Back to work.*Packing list/s);
			assert.match(await browser.text(workLink(`/at/w/${a}`)), /Sunrise hike.*Alpine guide/s);
			await browser.size(PHONE);
			assert.equal(await browser.evaluate("document.documentElement.scrollWidth <= innerWidth"), true);
			await store.setArchived({ parent: project, workspace: b, archived: true }, ctx);
			await browser.wait(
				`!document.querySelector('${ROOT}')?.textContent.includes("Packing list") && document.querySelector('${ROOT}')?.textContent.includes("Sunrise hike")`,
			);
			await browser.click(workLink(`/at/w/${a}`));
			await browser.wait(`location.pathname.endsWith("/${a}")`);
			await browser.leave();
			assert.deepEqual(browser.errors, []);
			assert.deepEqual(server.errors, []);
		} finally {
			await page.close(ctx);
		}
	},
);
