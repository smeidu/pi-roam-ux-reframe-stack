import assert from "node:assert/strict";
import { cp, writeFile } from "node:fs/promises";
import { basename, join } from "node:path";
import { it } from "node:test";
import {
	BACKGROUND_CONTEXT as ctx,
	SelectionList,
	sessionOf,
	ThingsList,
	until,
	withTicks,
} from "@earendil-works/pi-roam/v1";
import { BoardKind } from "@earendil-works/pi-roam/v1/canvas";
import { Project } from "@earendil-works/pi-roam/v1/coding";
import { WidgetKind } from "@earendil-works/pi-roam/v1/html-widgets";
import { DocumentKind } from "@earendil-works/pi-roam/v1/markdown-documents";
import { AgentConversation, ROOT_MAIN, SessionWorkspace } from "@earendil-works/pi-roam/v1/sessions";
import {
	DESKTOP,
	ids,
	openPage,
	PHONE,
	person,
	pluginFacet,
	TEST_MODEL_PROVIDER,
	testModelProvider,
	thingsStore,
} from "@earendil-works/pi-roam/v1/testing";
import { Board, type BoardId, FirstSave, PinnedProjects } from "../contract.ts";
import type { Snapshot } from "../model.ts";
import { fixture } from "./fixture.ts";

async function reveal(b: Awaited<ReturnType<typeof openPage>>["browser"], selector: string) {
	// Crossing the phone breakpoint remounts the native pane. Scroll the current node,
	// then require a real hit target before clicking, even after a drawer transition.
	await b.wait(
		`(()=>{const e=document.querySelector(${JSON.stringify(selector)});if(!e)return false;e.scrollIntoView({block:'center'});const r=e.getBoundingClientRect();return e.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2))})()`,
	);
	await b.settled(selector);
}
it("opens a real project in an isolated Pi, persists a board and offers only its own sessions", async (t) => {
	const { source, dir } = await fixture(t);
	await pluginFacet(source, "worker", ctx);
	const page = await openPage(
		{
			plugins: [
				source,
				TEST_MODEL_PROVIDER,
				...(process.env.REFRAME_COMPANION ? [process.env.REFRAME_COMPANION] : []),
			],
			viewport: DESKTOP,
			as: async (server, c) => person(server, { name: "Editor", in: [(await thingsStore(server.host, c)).pi] }, c),
			colorScheme: "light",
		},
		ctx,
	);
	const { browser: b, server } = page;
	try {
		const store = await thingsStore(server.host, ctx);
		const provider = await testModelProvider(
			server,
			{ workspace: store.pi, by: page.as, script: ['[{"source":1,"text":"Private simulated summary."}]'] },
			ctx,
		);
		const by = { kind: "plugin" as const, plugin: ids.plugin("test.maker") };
		const project = await store.makeWorkspace(
			{ workspace: store.pi, kind: Project.name, name: "Field guide", input: { folder: dir }, by },
			ctx,
		);
		const input = { model: { provider, model: ids.model("faux-1"), thinking: "off" } };
		const room = await store.makeWorkspace(
			{ workspace: project, kind: SessionWorkspace.name, name: "Editing", input, by },
			ctx,
		);
		const outside = await store.makeWorkspace(
			{ workspace: store.pi, kind: SessionWorkspace.name, name: "Outside the project", input, by },
			ctx,
		);
		const empty = await store.makeWorkspace(
			{ workspace: store.pi, kind: Project.name, name: "Research", input: { folder: dir }, by },
			ctx,
		);
		await page.open(`/w/${store.pi}/${project}/${room}?app=pi.coding.app`);
		const row = `[data-coding-row="${project}"]`;
		const link = `[data-ro-project="${project}"]`;
		const session = `[data-coding-row="${room}"]`;
		const start = `[data-coding-start-composer="${project}"]`;
		const fold = `[data-coding-fold="${project}"]`;
		await b.settled(`[data-coding-session="${room}"]`);
		const band = "[data-title-row=up] [data-pane-tabs][data-top-band]";
		await b.settled(band);
		let chatBand = await b.box(band);
		let chatTab = await b.box(`${band} [data-pane-tab][data-active]`);
		await b.settled(`${band} [data-coding-add]`);
		let chatAdd = await b.box(`${band} [data-coding-add]`);
		const checkHeader = async () => {
			const tab = `${band} [data-pane-tab=overview][data-active]`;
			const add = `${band} [data-pane-group-end] [data-ro-add]`;
			await b.settled(tab);
			await b.settled(add);
			assert.equal(await b.text(tab), "Overview");
			assert.deepEqual(await b.box(band), chatBand);
			const plus = await b.box(add);
			assert.equal(plus.y, chatAdd.y);
			assert.equal(plus.height, chatAdd.height);
			const label = await b.box(tab);
			assert.equal(plus.x - label.x - label.width, chatAdd.x - chatTab.x - chatTab.width);
			assert.equal(await b.evaluate(`document.querySelectorAll('[data-pane-tabs]').length`), 1);
		};
		await b.settled(link);
		await b.click(fold);
		await b.wait(`!document.querySelector('${link}')`);
		await b.click(fold);
		await b.settled(link);
		await b.click(row);
		await b.settled("[data-coding-hosted-view] [data-pane-layout] [data-ro-empty] [data-ro-new]");
		await b.settled("[data-coding-sidebar]");
		await checkHeader();
		await b.click("[data-ro-new-session]");
		await b.settled(start);
		await b.click(link);
		await b.settled("[data-ro-add]");
		await b.click("[data-ro-add]");
		const make = `[data-things-add-thing="${project}"] [data-things-make="${SessionWorkspace.name}"]`;
		await b.settled(make);
		await b.click(make);
		await b.settled(start);
		await b.click(`[data-coding-row="${empty}"]`);
		await b.settled(`[data-ro-project="${empty}"]`);
		await b.wait(`document.querySelector('.ro-head h2')?.innerText==='Research'`);
		await b.settled("[data-ro-empty] [data-ro-new]");
		await b.click("[data-ro-add]");
		const doc = `[data-things-add-thing="${empty}"] [data-things-make="${DocumentKind.name}"]`;
		await b.settled(doc);
		await b.click(doc);
		await b.settled("[data-coding-hosted-view] [data-markdown-documents-view]");
		await b.settled(`[data-coding-level="${empty}"] [data-coding-thing]`);
		await b.click(session);
		await b.settled(`[data-coding-session="${room}"]`);
		await b.evaluate(
			`document.querySelector('${row}').dispatchEvent(new MouseEvent('contextmenu',{bubbles:true,clientX:80,clientY:180,button:2}))`,
		);
		await b.wait(`Array.from(document.querySelectorAll('[role=menuitem]')).some(e=>e.innerText.trim()==='Overview')`);
		await b.evaluate(
			`Array.from(document.querySelectorAll('[role=menuitem]')).find(e=>e.innerText.trim()==='Overview').click()`,
		);
		await b.settled("[data-coding-sidebar]");
		await b.settled("[data-ro-empty] [data-ro-new]");
		await checkHeader();
		assert.match(await b.text(".ro-sessions"), /Editing/);
		assert.doesNotMatch(await b.text(".ro-sessions"), /Outside/);
		assert.equal(await b.evaluate(`!!document.querySelector("[data-create-board], [data-ro-work]")`), false);
		await reveal(b, "[data-ro-new]");
		await b.click("[data-ro-new]");
		await b.settled("[data-new-task]");
		await b.settled(link);
		assert.equal(await b.evaluate(`!!document.querySelector('[data-ro-work]')`), false);
		await b.click("[data-new-task]");
		await b.settled("textarea[name=capture]");
		await b.type("textarea[name=capture]", "Proofread the introduction");
		await b.enter();
		await b.settled(".ro-task button");
		await b.wait(`document.querySelector('[data-coding-level="${project}"] [data-ro-board]')`);
		assert.equal(
			(await b.evaluate<string>(`document.querySelector('[data-coding-level="${project}"]').innerText`)).match(
				/Overview/g,
			)?.length,
			1,
		);
		await b.reload();
		await reveal(b, "[data-ro-view=board]");
		await b.click("[data-ro-view=board]");
		await b.settled(".ro-task button");
		assert.match(await b.text(".ro-task"), /Proofread/);
		const occupied = await b.box('[data-stage="To do"]');
		const emptyLane = await b.box('[data-stage="Done"]');
		assert(occupied.width > emptyLane.width * 2);
		assert(emptyLane.width > 50);

		await reveal(b, "[data-ro-view=home]");
		await b.click("[data-ro-view=home]");
		await b.settled(".ro-brief-heading");
		await b.click("[data-ro-update]");
		await b.settled(".ro-update");
		await b.settled("[data-ro-coverage]");
		await b.click(".ro-evidence summary");
		await b.click("[data-ro-board-only]");
		await b.wait(`document.querySelector('[data-ro-coverage]')?.innerText.includes('Board only')`);
		await b.settled("[data-ro-generate]");
		assert.equal(await b.evaluate(`!!document.querySelector('[data-ro-summary]')`), false);
		await reveal(b, "[data-ro-generate]");
		await b.click("[data-ro-generate]");
		await b.wait(`document.querySelector('.ro-update [role=alert], [data-ro-summary]')`);
		assert.match(await b.text(".ro-update"), /Private simulated summary/);
		await b.click("[data-ro-summary] button");
		await b.settled('[data-ro-citation="1"]');
		await b.click("[data-ro-back]");
		await reveal(b, ".ro-evidence summary");
		await b.click(".ro-evidence summary");
		await b.click("[data-ro-board-only]");
		await b.settled("[data-ro-coverage]");
		assert.match(await b.text("[data-ro-coverage]"), /0 sessions included/);
		await reveal(b, "[data-ro-view=home]");
		await b.click("[data-ro-view=home]");
		await b.settled(".ro-brief-heading");
		const checkLayouts = async () => {
			await b.settled("[data-ro-layout=kanban][aria-pressed=true]");
			const mine = await b.box("[data-ro-mine]"),
				layout = await b.box(".ro-layout");
			assert(mine.x + mine.width < layout.x && layout.x - mine.x - mine.width < 16);
			assert(Math.abs(mine.y + mine.height / 2 - layout.y - layout.height / 2) < 1);
			assert(Math.abs(mine.height - layout.height) <= 2, `Layout ${layout.height}, Mine ${mine.height}`);
			assert(
				await b.evaluate(
					`document.querySelector('.ro-overview').scrollWidth<=document.querySelector('.ro-overview').clientWidth`,
				),
			);
		};
		const checkActions = async (pinned: boolean) => {
			await b.settled("[data-ro-new-session]");
			assert.equal(await b.text("[data-ro-new-session]"), "");
			assert(
				await b.evaluate(
					`!!document.querySelector('[data-ro-new-session][data-icon-button][aria-label="New Session"] svg')`,
				),
			);
			assert.equal(
				await b.evaluate(
					`document.querySelectorAll('.ro-mode .ro-actions button[data-hierarchy=secondary][data-density=compact]').length`,
				),
				1,
			);
			const update = await b.box(".ro-tabs [data-ro-view=update]"),
				board = await b.box("[data-ro-view=board]"),
				add = await b.box("[data-ro-new]");
			assert.equal(update.y, board.y);
			assert(update.x >= board.x + board.width - 1);
			assert.equal(await b.text("[data-ro-view=update]"), "Update me");
			if (pinned) {
				const pins = await b.box(".ro-pins"),
					tabs = await b.box(".ro-tabs");
				assert(pins.y + pins.height <= Math.min(tabs.y, add.y));
			}
		};
		const pin = ".ro-head [data-ro-pin-item]",
			decisionAction = ".ro-choose [data-ro-pin]";
		const checkUnpinned = async () => {
			await b.settled(pin);
			await checkActions(false);
			assert.equal(await b.text(pin), "Add/Edit Pins");
			assert.equal(await b.evaluate(`!!document.querySelector('.ro-head [data-ro-pin],.ro-choose')`), false);
			assert.equal(await b.evaluate(`!!document.querySelector('section.ro-pin')`), false);
			const button = await b.box(pin);
			const sessionButton = await b.box("[data-ro-new-session]");
			assert(button.x + button.width <= sessionButton.x);
			assert(Math.abs(button.y + button.height / 2 - sessionButton.y - sessionButton.height / 2) < 1);
		};
		await checkUnpinned();
		if (process.env.OVERVIEW_SHOTS) await b.screenshot(join(process.env.OVERVIEW_SHOTS, "unpinned.png"));
		await b.size(PHONE);
		await b.settled("[data-pane-chip=overview]");
		await b.settled("[data-coding-rail-open]");
		await checkUnpinned();
		if (process.env.OVERVIEW_SHOTS) await b.screenshot(join(process.env.OVERVIEW_SHOTS, "unpinned-phone.png"));
		await b.click(pin);
		await b.settled(decisionAction);
		assert.equal(await b.text(decisionAction), "Pin a decision");
		await b.settled(".ro-browse");
		assert(
			await b.evaluate(
				`document.querySelector('.ro-overview').scrollWidth<=document.querySelector('.ro-overview').clientWidth`,
			),
		);
		if (process.env.OVERVIEW_SHOTS) await b.screenshot(join(process.env.OVERVIEW_SHOTS, "pin-menu-phone.png"));
		await b.click(pin);
		await b.size(DESKTOP);
		await b.settled(band);
		await b.settled(pin);
		await b.click(pin);
		await b.settled(decisionAction);
		assert.equal(await b.text(decisionAction), "Pin a decision");
		await b.click(decisionAction);
		await b.settled("textarea[name=text]");
		await b.type("textarea[name=text]", "Hold publication until the trail is verified.");
		await b.click(".ro-detail button[type=submit]");
		await b.wait('document.querySelector(".ro-pin")?.innerText.includes("trail")');
		assert.equal(await b.text(".ro-pin button"), "Edit");
		assert.equal(await b.evaluate(`!!document.querySelector('[data-ro-pin]')`), false);
		if (process.env.OVERVIEW_SHOTS) await b.screenshot(join(process.env.OVERVIEW_SHOTS, "desktop.png"));
		// Real project widget, session document and file. Only disposable examples appear in screenshots.
		const widget = await store.make(
			{
				workspace: project,
				kind: WidgetKind.name,
				name: "Hiking time",
				input: {
					html: `<!doctype html><meta name="viewport" content="width=device-width"><style>body{font:18px system-ui;margin:2em}input{display:block;width:100%;margin:1em 0}output{font-size:2em;color:#20687a}</style><h2>Hiking time</h2><label>Distance in kilometres<input type="range" min="1" max="20" value="6" oninput="this.nextElementSibling.value=this.value+' km · '+this.value*15+' min'"><output>6 km · 90 min</output></label><p>Walking pace: 4 km/h</p>`,
				},
				by,
			},
			ctx,
		);
		const checklist = await store.make(
			{
				workspace: room,
				kind: WidgetKind.name,
				name: "Pack list",
				input: {
					html: `<!doctype html><meta name="viewport" content="width=device-width"><style>body{font:18px system-ui;margin:2em}label{display:block;margin:1em 0}</style><h2>Day hike</h2><label><input type="checkbox"> Water</label><label><input type="checkbox"> Trail map</label><label><input type="checkbox"> First aid kit</label>`,
				},
				by,
			},
			ctx,
		);
		const notes = await store.make(
			{
				workspace: room,
				kind: DocumentKind.name,
				name: "Trail notes",
				input: { markdown: "# Trail notes\n\nCheck the river crossing before publication." },
				by,
			},
			ctx,
		);
		await writeFile(join(dir, "waypoints.csv"), "Point,Distance (km)\nNorth pier,0\nLookout,3.5\n");
		const editPins = pin;
		await b.settled(editPins);
		await reveal(b, editPins);
		await b.click(editPins);
		await b.settled(`[data-ro-choice="${widget}"]`);
		if (process.env.OVERVIEW_SHOTS) await b.screenshot(join(process.env.OVERVIEW_SHOTS, "chooser.png"));
		assert.equal(await b.evaluate(`!!document.querySelector('[data-ro-choice="${notes}"]')`), false);
		await b.click(`[data-ro-choice="${widget}"]`);
		await b.wait(`document.querySelector('.ro-pins')?.innerText.includes('Hiking time')`);
		const chooseSession = async () => {
			await reveal(b, editPins);
			await b.click(editPins);
			await b.settled(".ro-choose select");
			await b.evaluate(
				`(()=>{const s=document.querySelector('.ro-choose select');s.value='${room}';s.dispatchEvent(new Event('change',{bubbles:true}))})()`,
			);
		};
		await chooseSession();
		await b.settled(`[data-ro-choice="${checklist}"]`);
		await b.click(`[data-ro-choice="${checklist}"]`);
		await b.wait(`document.querySelector('.ro-pins')?.innerText.includes('Pack list')`);
		await chooseSession();
		await b.settled(`[data-ro-choice="${notes}"]`);
		await b.click(`[data-ro-choice="${notes}"]`);
		await b.wait(`document.querySelector('.ro-pins')?.innerText.includes('Trail notes')`);
		await reveal(b, editPins);
		await b.click(editPins);
		await b.settled(".ro-browse");
		await b.click(".ro-browse");
		const csv = '[data-files-entry="waypoints.csv"]';
		await b.settled(csv);
		await b.click(csv);
		await b.settled("[data-ro-pin-file]");
		await b.click("[data-ro-pin-file]");
		await b.wait(`document.querySelector('.ro-pins')?.innerText.includes('waypoints.csv')`);
		await b.reload();
		await b.wait(`document.querySelectorAll('.ro-pins a').length===4`);
		await reveal(b, ".ro-pins a");
		assert(
			await b.evaluate(
				`Array.from(document.querySelectorAll('.ro-pins a .ro-pin-cover'),x=>getComputedStyle(x.closest('.ro-shortcut')).backgroundColor==='rgb(255, 255, 255)'&&x.dataset.cover).join(',')==='clock,list,page,table'`,
			),
		);
		if (process.env.OVERVIEW_SHOTS) await b.screenshot(join(process.env.OVERVIEW_SHOTS, "pinned.png"));
		const returnToBoard = async () => {
			await page.open(`/w/${store.pi}/${project}?app=pi.coding.app`);
			await b.wait(`document.querySelectorAll('.ro-pins a').length===4`);
		};
		const pinnedId = await b.evaluate<BoardId>(`document.querySelector('[data-ro-work]').dataset.roWork`);
		const outsider = await store.make(
			{ workspace: empty, kind: DocumentKind.name, name: "Other project", input: {}, by },
			ctx,
		);
		await server.host.root(
			async (c) => {
				const ref = withTicks(await c.get(Board.contract, { workspace: project, thing: pinnedId }), "write");
				assert(ref);
				const { pins, revision } = JSON.parse(ref.snapshot.value) as Snapshot;
				assert.equal(pins?.length, 4);
				assert.deepEqual(pins?.at(-1), { kind: "file", path: "waypoints.csv" });
				assert(!ref.snapshot.value.includes(dir));
				assert(!ref.snapshot.value.includes("Pack list"));
				for (const path of ["../other.txt", "/etc/passwd", "sub/../../example", "no-such-file.csv"])
					await assert.rejects(
						ref.change({ revision, command: { op: "pinItem", pin: { kind: "file", path } } }, c),
					);
				await assert.rejects(
					ref.change({ revision, command: { op: "pinItem", pin: { kind: "thing", thing: outsider } } }, c),
				);
				await assert.rejects(
					ref.change(
						{
							revision,
							command: { op: "pinItem", pin: { kind: "thing", thing: outsider, session: sessionOf(empty) } },
						},
						c,
					),
				);
				await assert.rejects(
					ref.change({ revision, command: { op: "pinItem", pin: { kind: "thing", thing: widget } } }, c),
				);
			},
			ctx,
			{ principal: page.as },
		);
		const participant = await person(server, { name: "Writer", role: "participant", in: [store.pi] }, ctx);
		await server.host.root(
			async (c) => {
				const ref = withTicks(await c.get(Board.contract, { workspace: project, thing: pinnedId }), "write");
				assert(ref);
				const { revision } = JSON.parse(ref.snapshot.value) as Snapshot;
				for (const op of ["pinItem", "unpinItem"] as const)
					await assert.rejects(
						ref.change({ revision, command: { op, pin: { kind: "thing", thing: widget } } }, c),
					);
			},
			ctx,
			{ principal: participant },
		);
		await server.host.root(
			async (c) => {
				const ref = withTicks(await c.get(WidgetKind.contract, { workspace: project, thing: widget }), "write");
				assert(ref);
				await ref.writeVersion({ html: "<main>Updated hiking estimate</main>" }, c);
			},
			ctx,
			{ principal: page.as },
		);
		await reveal(b, ".ro-pins");
		await b.click('.ro-pins [title="Hiking time"]');
		await b.settled("[data-html-widgets-frame]");
		const mini = `[data-pane-tab="mini-${widget}"]`;
		await b.settled(`${mini}[data-active]`);
		assert.match(await b.text(mini), /Hiking time/);
		await b.settled(`${band} [data-pane-tab=overview]`);
		await b.settled('[data-html-widgets-version="2"]');
		await b.click("[data-html-widgets-older]");
		await b.settled('[data-html-widgets-version="1"]');
		await b.settled("[data-html-widgets-frame]");
		if (process.env.OVERVIEW_SHOTS) await b.screenshot(join(process.env.OVERVIEW_SHOTS, "mini.png"));
		await b.click("[data-pane-tab=overview]");
		await reveal(b, '.ro-pins [title="Hiking time"]');
		await b.click('.ro-pins [title="Hiking time"]');
		await b.settled(`${mini}[data-active]`);
		assert.equal(await b.evaluate(`document.querySelectorAll('[data-html-widgets-frame]').length`), 1);
		await b.settled('[data-html-widgets-version="1"]');
		await b.click("[data-html-widgets-newer]");
		await b.settled('[data-html-widgets-version="2"]');
		await b.click(`[data-pane-close="mini-${widget}"]`);
		await b.settled("[data-pane-tab=overview][data-active]");
		await b.wait(`!document.querySelector('[data-html-widgets-frame]')`);
		await b.size(PHONE);
		await b.settled("[data-pane-chip=overview]");
		await reveal(b, '.ro-pins [title="Pack list"]');
		await b.click('.ro-pins [title="Pack list"]');
		await b.settled("[data-html-widgets-frame]");
		await b.settled(`[data-pane-chip="mini-${checklist}"]`);
		if (process.env.OVERVIEW_SHOTS) await b.screenshot(join(process.env.OVERVIEW_SHOTS, "mini-phone.png"));
		await b.click(`[data-pane-close="mini-${checklist}"]`);
		await b.settled(".ro-brief-heading");
		await b.wait(`!document.querySelector('[data-html-widgets-frame]')`);
		await b.size(DESKTOP);
		await b.settled("[data-pane-tab=overview]");

		await reveal(b, ".ro-pins");
		await b.click('.ro-pins [title="Trail notes"]');
		await b.settled("[data-markdown-documents-view]");
		await returnToBoard();
		await reveal(b, ".ro-pins [data-pin=file] a");
		await b.click(".ro-pins [data-pin=file] a");
		await b.wait(
			`document.querySelector('[data-files-file]')?.dataset.filesFile.endsWith('/waypoints.csv')&&document.querySelector('[data-files-status=shown]')`,
		);
		await returnToBoard();
		await b.size(PHONE);
		await b.settled("[data-pane-chip=overview]");
		await reveal(b, ".ro-pin");
		await b.click("[data-coding-rail-open]");
		await b.settled(`[data-coding-drawer] ${link}`);
		await b.click(`[data-coding-drawer] ${session}`);
		await b.settled(`[data-coding-session="${room}"]`);
		await b.click("[data-coding-rail-open]");
		await b.settled(`[data-coding-drawer] ${link}`);
		await b.click(`[data-coding-drawer] ${link}`);
		await reveal(b, ".ro-pin");
		await b.wait(
			`!document.querySelector('[data-coding-drawer]') && !document.querySelector('[data-coding-drawer-kept]')?.getAnimations().length`,
		);
		assert(
			await b.evaluate(
				'document.querySelector(".ro-overview").scrollWidth <= document.querySelector(".ro-overview").clientWidth',
			),
		);
		await b.settled("[data-pane-chip=overview]");
		await b.settled("[data-pane-group-end] [data-ro-add]");
		if (process.env.OVERVIEW_SHOTS) await b.screenshot(join(process.env.OVERVIEW_SHOTS, "phone.png"));
		assert.equal(await b.evaluate(`!!document.querySelector('.ro-needs,.ro-fold[open]')`), false);
		await reveal(b, "[data-ro-view=board]");
		await b.click("[data-ro-view=board]");
		await b.click('[data-column="Done"]');
		await b.wait(`!!document.querySelector('[data-stage="Done"][data-current]')`);
		await b.evaluate(
			`(()=>{const el=document.querySelector('.ro-board');for(const [type,clientX] of [['touchstart',70],['touchend',220]]){const touch=new Touch({identifier:1,target:el,clientX,clientY:120});el.dispatchEvent(new TouchEvent(type,{bubbles:true,touches:type==='touchstart'?[touch]:[],changedTouches:[touch]}))}})()`,
		);
		await b.wait(`!!document.querySelector('[data-column="In progress"][aria-pressed=true]')`);
		assert.equal(
			await b.evaluate(`Array.from(document.querySelectorAll('.ro-board section')).filter(e=>e.offsetWidth).length`),
			1,
		);
		await b.click('[data-column="To do"]');
		assert.equal(await b.evaluate(`document.querySelectorAll('.ro-mode [data-ro-view]').length`), 3);
		await checkLayouts();
		await b.click("[data-ro-mine][data-hierarchy=secondary]");
		await b.click("[data-ro-layout=list]");
		await b.settled(".ro-list input[type=checkbox]");
		await b.settled("[data-ro-layout=list][aria-pressed=true]");
		await b.settled("[data-ro-view=board][aria-pressed=true]");
		await b.settled("[data-ro-mine][aria-pressed=true]");
		await b.click("[data-ro-layout=list]");
		await b.settled("[data-ro-layout=list][aria-pressed=true]");
		await b.click("[data-ro-view=home]");
		await b.settled(".ro-brief-heading");
		assert(!(await b.evaluate(`!!document.querySelector('[data-ro-layout]')`)));
		await b.click("[data-ro-view=board]");
		await b.settled(".ro-list");
		await b.click("[data-ro-layout=kanban]");
		await b.settled("[data-ro-layout=kanban][aria-pressed=true]");
		await b.click("[data-ro-mine][aria-pressed=true]");
		await b.settled(".ro-board .ro-task button");
		await b.click(".ro-task button");
		const board = await b.evaluate<BoardId>(`document.querySelector('[data-ro-work]').dataset.roWork`);
		await b.settled(".ro-detail select[name=assignee]");
		await b.evaluate(
			`(()=>{const s=document.querySelector('.ro-detail select[name=assignee]');s.value='agent:${room}';s.dispatchEvent(new Event('change',{bubbles:true}))})()`,
		);
		await reveal(b, ".ro-thread [data-ro-send]");
		await b.wait(`!document.querySelector('.ro-thread textarea').matches(':disabled')`);
		await reveal(b, ".ro-thread textarea");
		await b.type(".ro-thread textarea", "Draft one sentence.");
		await b.wait(`document.querySelector('.ro-thread [data-ro-send]')?.innerText.includes('Send to')`);
		await reveal(b, ".ro-thread [data-ro-send]");
		await b.click(".ro-thread [data-ro-send]");
		await b.wait(`document.querySelector('.ro-thread [data-entry=instruction]')?.innerText.includes('Sent to')`);
		const target = await server.host.root(
			async (c) => {
				const ref = withTicks(await c.get(Board.contract, { workspace: project, thing: board }), "read");
				assert(ref);
				const data: Snapshot = JSON.parse(ref.snapshot.value);
				const task = data.tasks[0];
				assert(task?.brief?.sent);
				assert.match(task.brief.instruction, /Draft one sentence/);
				return { board, reply: { id: task.id, request: task.brief.request, kind: "draft" as const } };
			},
			ctx,
			{ principal: page.as },
		);
		await b.size({ ...DESKTOP, height: 1080 });
		await b.reload();
		await reveal(b, "[data-ro-view=board]");
		await b.click("[data-ro-view=board]");
		await b.wait('document.querySelector(".ro-task")?.innerText.includes("Awaiting reply")');
		for (const [title, stage] of [
			["Check trail distances", 2],
			["Collect route notes", 3],
		] as const) {
			await reveal(b, "[data-ro-new]");
			await b.click("[data-ro-new]");
			await b.click("[data-new-task]");
			await b.settled("textarea[name=capture]");
			await b.type("textarea[name=capture]", title);
			await b.click("[data-ro-task-form] .ro-primary");
			await b.wait(`document.querySelector('.ro-task button')?.innerText.includes('${title}')`);
			await b.click(".ro-task button");
			const button = `.ro-task-state > button:nth-child(${stage})`;
			await b.settled(button);
			await b.click(button);
			await b.wait(`document.querySelector('${button}')?.getAttribute('aria-pressed')==='true'`);
			await reveal(b, ".ro-detail > button");
			await b.click(".ro-detail > button");
			await reveal(b, "[data-ro-new]");
		}

		await reveal(b, "[data-ro-new]");
		await b.click("[data-ro-new]");
		await b.type("[data-new-task]", "Confirm the meeting point");
		await b.enter();
		await b.settled(".ro-start");
		// Exercise delivery to the real page; the separate harness test covers the tool call.
		await server.host.root(
			async (context) => {
				const ref = withTicks(
					await context.get(Board.contract, { workspace: room, thing: target.board }),
					"respond",
				);
				assert(ref);
				await ref.reply({ ...target.reply, text: "The trail follows the river for two kilometres." }, context);
			},
			ctx,
			{ principal: { kind: "worker", session: sessionOf(room) } },
		);
		assert.equal(await b.evaluate(`!!document.querySelector(".ro-log")`), false);
		await b.wait(`document.querySelector('.ro-needs')?.innerText.includes('Needs review')`);
		assert.match(await b.text('[data-stage="In progress"]'), /Proofread/);
		assert.equal(await b.evaluate(`!!document.querySelector('.ro-fold[open]')`), false);
		await reveal(b, ".ro-session-fold summary");
		await b.click(".ro-session-fold summary");
		await reveal(b, ".ro-session-fold a");
		await reveal(b, ".ro-session-fold summary");
		await b.click(".ro-session-fold summary");
		await reveal(b, "[data-ro-view=home]");
		await b.click("[data-ro-view=home]");
		await b.settled(".ro-team button");
		await b.click(".ro-team button");
		await b.type("[name=update]", "The route is mapped. Can someone confirm the river crossing?");
		await b.click(".ro-team button[type=submit]");
		await b.settled(".ro-team article");
		await b.click(".ro-call");
		await b.settled(".ro-answer");
		await b.settled(".ro-thread [data-ro-send]");
		if (process.env.OVERVIEW_SHOTS) await b.screenshot(join(process.env.OVERVIEW_SHOTS, "focus.png"));
		await b.click(".ro-focus-heading button");
		await b.wait(`!document.querySelector('.ro-answer')`);
		await b.click(".ro-detail > button");
		await b.settled(".ro-call");
		await b.click("[data-ro-update]");
		await b.settled(".ro-update");

		await b.settled("[data-ro-coverage]");
		await b.settled("[data-ro-view=update][aria-pressed=true]");
		assert.match(await b.text(".ro-log"), /Project activity/);
		assert.equal(
			await b.evaluate(`!!document.querySelector('.ro-session-fold,.ro-brief-heading,.ro-board,[data-ro-new]')`),
			false,
		);
		await b.settled("[data-ro-generate]:enabled");
		if (process.env.OVERVIEW_SHOTS) await b.screenshot(join(process.env.OVERVIEW_SHOTS, "report-tab.png"));
		assert((await b.box(".ro-log")).x > (await b.box(".ro-update")).x);
		await b.size(PHONE);
		await b.settled("[data-pane-chip=overview]");
		await b.settled(".ro-brief-heading");
		await b.click("[data-ro-view=update]");
		await b.settled("[data-ro-generate]:enabled");
		const form = await b.box(".ro-update");
		assert((await b.box(".ro-log")).y >= form.y + form.height);
		assert(
			await b.evaluate(
				`document.querySelector('.ro-overview').scrollWidth<=document.querySelector('.ro-overview').clientWidth`,
			),
		);
		if (process.env.OVERVIEW_SHOTS) await b.screenshot(join(process.env.OVERVIEW_SHOTS, "report-tab-phone.png"));
		await b.size({ ...DESKTOP, height: 1080 });
		await b.settled(".ro-brief-heading");
		await b.click("[data-ro-view=update]");
		await b.settled("[data-ro-generate]:enabled");
		await b.wait(`document.querySelector('[aria-label="Model"] option:nth-child(2)')?.text.includes('faux-1')`);
		await b.evaluate(
			`(()=>{const s=document.querySelector('[aria-label="Model"]');s.selectedIndex=1;s.dispatchEvent(new Event('change',{bubbles:true}))})()`,
		);
		assert.doesNotMatch(await b.text(".ro-update"), /Up next|marker|Choose a session/i);
		assert.match(await b.text("[data-ro-coverage]"), /1 session included/);
		await b.click(".ro-evidence summary");
		await reveal(b, ".ro-evidence input[type=checkbox]");
		assert.equal(await b.evaluate(`document.querySelector('.ro-evidence input[type=checkbox]').checked`), true);
		await b.click(".ro-evidence input[type=checkbox]");
		await b.wait(`document.querySelector('[data-ro-coverage]')?.innerText.includes("0 sessions included")`);
		await b.click(".ro-evidence input[type=checkbox]");
		await b.click(".ro-evidence summary");
		await reveal(b, "[data-ro-generate]");
		await b.click("[data-ro-generate]");
		await reveal(b, "[data-ro-summary]");
		assert.match(await b.text("[data-ro-summary]"), /only cited board events/);
		assert.equal(await b.evaluate(`!!document.querySelector('[data-ro-draft]').getClientRects().length`), false);
		await reveal(b, "[data-ro-back]");
		await b.click("[data-ro-back]");
		await reveal(b, "[data-ro-draft]");
		await b.click("[data-ro-draft]");
		await reveal(b, "[name=boardDigest]");
		const draft = await b.evaluate<string>(`document.querySelector('[name=boardDigest]').value`);
		assert.doesNotMatch(draft, /Private simulated summary/);
		assert.match(draft, /Posted a check-in/);

		await reveal(b, "[data-ro-view=home]");
		await b.click("[data-ro-view=home]");
		// An actual second attention item, a teammate asking for review without a handover.
		const reviewId = await server.host.root(
			async (c) => {
				const ref = withTicks(await c.get(Board.contract, { workspace: project, thing: board }), "write");
				assert(ref);
				const revision = JSON.parse(ref.snapshot.value).revision;
				await ref.change(
					{ revision, command: { op: "add", title: "Check the walking time", due: "", note: "" } },
					c,
				);
				const snap: Snapshot = JSON.parse(await until(ref.snapshot, (s) => JSON.parse(s).revision > revision, c));
				const task = snap.tasks[0];
				assert(task);
				await ref.change(
					{
						revision: revision + 1,
						command: {
							op: "requestReview",
							id: task.id,
							recipient: page.as.person,
							text: "Does the estimate include a break at the lookout?",
						},
					},
					c,
				);
				return task.id;
			},
			ctx,
			{ principal: participant },
		);
		await b.wait(`document.querySelectorAll('.ro-call').length===2`);
		await b.evaluate(`document.querySelector('.ro-overview').scrollTop=0`);
		await checkActions(true);
		if (process.env.OVERVIEW_SHOTS) {
			await b.call("Input.dispatchMouseEvent", { type: "mouseMoved", x: 3, y: 3 });
			await b.screenshot(join(process.env.OVERVIEW_SHOTS, "briefing.png"));
			await b.size(PHONE);
			await b.settled(".ro-brief-heading");
			await b.wait(`document.querySelectorAll('.ro-call').length===2`);
			await b.settled(".ro-call[data-topic=draft]");
			await checkActions(true);
			await b.screenshot(join(process.env.OVERVIEW_SHOTS, "briefing-phone.png"));
			await b.click(".ro-call[data-topic=draft]");
			await b.settled(".ro-answer");
			await b.settled(".ro-focus-heading button");
			assert.equal(await b.evaluate(`!!document.querySelector(".ro-focus-heading svg")`), false);
			await b.screenshot(join(process.env.OVERVIEW_SHOTS, "focus-phone.png"));
			await b.click(".ro-focus-heading button");
			await b.settled(".ro-review");
			await b.click(".ro-detail > button");
			await b.settled(".ro-brief-heading");
			await b.size({ ...DESKTOP, height: 1080 });
		}
		await reveal(b, "[data-ro-view=board]");
		await b.click("[data-ro-view=board]");
		await b.settled(".ro-board");
		await checkLayouts();
		assert.equal(await b.evaluate(`!!document.querySelector(".ro-task .ro-cover, [data-ro-art]")`), false);
		await checkActions(true);
		if (process.env.OVERVIEW_SHOTS) {
			await b.screenshot(join(process.env.OVERVIEW_SHOTS, "board.png"));
			await b.size(PHONE);
			await b.settled("[data-pane-chip=overview]");
			await reveal(b, "[data-ro-view=board]");
			await b.click("[data-ro-view=board]");
			await b.settled(".ro-board");
			await b.click('[data-column="In progress"]');
			await b.screenshot(join(process.env.OVERVIEW_SHOTS, "board-phone.png"));
			await b.click("[data-ro-layout=list]");
			await b.settled(".ro-list");
			await b.screenshot(join(process.env.OVERVIEW_SHOTS, "list-phone.png"));
			await b.click("[data-ro-layout=kanban]");
			await b.settled('[data-column="In progress"][aria-pressed=true]');
			await b.size({ ...DESKTOP, height: 1080 });
			await b.settled("[data-pane-tab=overview]");
		}
		if (process.env.REFRAME_COMPANION) {
			const path = `/w/${store.pi}/${project}?app=pi.coding.app`;
			await page.open(`${path}&modal=pi.chrome.me/preferences`);
			await b.settled("[data-reframe-switch]");
			await b.click("[data-reframe-switch]");
			await b.settled('[data-rf-option="smeidu"]');
			await b.click('[data-rf-option="smeidu"]');
			await b.wait('document.documentElement.dataset.rfTheme === "smeidu"');
			// The themed rail has its own margin. Compare with the real Chat band in the same theme.
			await page.open(`/w/${store.pi}/${outside}?app=pi.coding.app`);
			await b.settled(`${band} [data-coding-add]`);
			chatBand = await b.box(band);
			chatTab = await b.box(`${band} [data-pane-tab][data-active]`);
			chatAdd = await b.box(`${band} [data-coding-add]`);
			await page.open(path);
			await b.settled(".ro-brief-heading");
			await b.call("Input.dispatchMouseEvent", { type: "mouseMoved", x: 3, y: 3 });
			await b.wait(`document.querySelectorAll('.ro-pins a').length===4`);
			assert(
				await b.evaluate(
					`Array.from(document.querySelectorAll('.ro-pins a .ro-pin-cover'),x=>getComputedStyle(x.closest('.ro-shortcut')).backgroundColor==='rgb(255, 255, 255)'&&x.dataset.cover).join(',')==='clock,list,page,table'`,
				),
			);
			if (process.env.OVERVIEW_SHOTS) await b.screenshot(join(process.env.OVERVIEW_SHOTS, "briefing-ember.png"));
			await b.click("[data-ro-view=update]");
			await b.settled("[data-ro-generate]:enabled");
			if (process.env.OVERVIEW_SHOTS) await b.screenshot(join(process.env.OVERVIEW_SHOTS, "report-ember.png"));
			await reveal(b, "[data-ro-view=board]");
			await b.click("[data-ro-view=board]");
			await b.settled(".ro-board .ro-task button");
			await reveal(b, "[data-ro-new]");
			await b.click("[data-ro-new]");
			await b.wait(`document.querySelectorAll(".ro-pins a").length===4`);
			const palette = await b.evaluate(`(() => {
				const bg = sel => getComputedStyle(document.querySelector(sel)).backgroundColor;
				// Newer Ember paints the rail on ::before, with --ember-rail still the card surface.
 const rail=document.querySelector('[data-coding-sidebar]');const gradient=getComputedStyle(rail,'::before').backgroundImage;
 const surface=document.createElement('span');rail.append(surface);surface.style.backgroundColor='var(--ember-rail)';const paper=getComputedStyle(surface).backgroundColor;surface.remove();
 return [gradient.includes('linear-gradient')?paper:bg("[data-coding-sidebar]"), bg(".ro-capture"), bg(".ro-capture textarea"), bg(".ro-board .ro-task button")];
			})()`);
			assert.deepEqual(palette, Array(4).fill("rgb(251, 243, 233)"));
			if (process.env.OVERVIEW_SHOTS) await b.screenshot(join(process.env.OVERVIEW_SHOTS, "board-ember.png"));
		}
		if (process.env.REFRAME_COMPANION) {
			await reveal(b, "[data-ro-new]");
			await b.click("[data-ro-new]");
		}
		await reveal(b, "[data-ro-view=board]");
		await b.click("[data-ro-view=board]");
		await reveal(b, "[data-ro-view=home]");
		await b.click("[data-ro-view=home]");
		await reveal(b, ".ro-call[data-topic=person]");
		await b.click(".ro-call[data-topic=person]");
		await b.settled(".ro-review .ro-primary");
		await b.click(".ro-review .ro-primary");
		await b.settled("[name=feedback]");
		await b.type("[name=feedback]", "Yes, including ten minutes at the lookout.");
		await b.click(".ro-review button[type=submit]");
		await b.wait(`!document.querySelector('.ro-review')`);
		await b.click(".ro-detail > button");
		await server.host.root(
			async (c) => {
				const ref = withTicks(await c.get(Board.contract, { workspace: project, thing: board }), "read");
				assert(ref);
				const snap: Snapshot = JSON.parse(ref.snapshot.value);
				const task = snap.tasks.find((t) => t.id === reviewId);
				assert.equal(task?.owner.person, participant.person);
				assert.equal(task.stage, "To do");
				assert(!task.review);
				assert(!ref.snapshot.value.includes("Private simulated summary"));
			},
			ctx,
			{ principal: participant },
		);
		await b.click("[data-ro-view=board]");
		await reveal(b, ".ro-start");
		await b.click(".ro-start");
		await b.wait(
			`document.querySelector('[data-stage="In progress"]')?.innerText.includes('Confirm the meeting point')`,
		);
		assert.equal(await b.evaluate(`document.querySelectorAll('[data-stage="In progress"] .ro-task').length`), 3);
		await reveal(b, "[data-ro-view=update]");
		await b.click("[data-ro-view=update]");
		await b.settled(".ro-log .ro-end");
		assert.match(await b.text(".ro-log"), /Since you left/);
		// Even a second project without a board has its own link, alongside the project with a board.
		const foldEmpty = `[data-coding-fold="${empty}"]`;
		if (await b.evaluate(`document.querySelector('${foldEmpty}')?.getAttribute('aria-expanded')==='false'`))
			await b.evaluate(`document.querySelector('${foldEmpty}').click()`);
		await b.settled(`[data-ro-project="${empty}"]`);
		await b.settled(`${link}[aria-current=page]`);
		if (process.env.OVERVIEW_SHOTS) await b.screenshot(join(process.env.OVERVIEW_SHOTS, "review.png"));
		await b.click(".ro-log .ro-end");
		await b.wait('!document.querySelector(".ro-log .ro-end")');
		await reveal(b, "[data-ro-view=board]");
		await b.click("[data-ro-view=board]");
		await reveal(b, "[data-ro-new]");
		await b.click("[data-ro-new]");
		await b.type("[data-new-task]", "Unfinished title");
		await b.click(".ro-needs summary");
		await b.settled(".ro-attention");
		await b.click(".ro-attention");
		await reveal(b, "[data-entry=draft]");
		assert.match(await b.text("[data-entry=draft]"), /two kilometres/);
		await b.type(".ro-thread textarea", "Looks good.");
		await reveal(b, ".ro-detail h2 + button");
		await b.click(".ro-detail h2 + button");
		await b.settled(".ro-detail form [name=title]");
		await b.type(".ro-detail form [name=instruction]", "Check spelling.");
		await b.click(".ro-detail form [type=submit]");
		await reveal(b, ".ro-thread textarea");
		assert.equal(await b.evaluate(`document.querySelector('.ro-thread textarea').value`), "Looks good.");
		await reveal(b, ".ro-thread .ro-row button");
		await b.click(".ro-thread .ro-row button");
		await reveal(b, "[data-entry=comment]");
		await reveal(b, ".ro-thread [data-ro-send]");
		await b.wait(`document.querySelector('[data-entry=comment]').innerText.includes('Looks good.')`);
		if (process.env.OVERVIEW_SHOTS) await b.screenshot(join(process.env.OVERVIEW_SHOTS, "conversation.png"));
		await reveal(b, ".ro-task-state > button:nth-child(3)");
		await b.click(".ro-task-state > button:nth-child(3)");
		await b.wait(`document.querySelector('.ro-task-state > button:nth-child(3)').disabled`);
		await reveal(b, ".ro-detail > button");
		await b.click(".ro-detail > button");
		await b.wait(`document.querySelector('[data-stage="Done"]').innerText.includes('Proofread')`);
		assert.equal(await b.evaluate(`document.querySelector('[data-new-task]').value`), "Unfinished title");
		assert.match(await b.text(".ro-pin"), /Hold publication/);
		await reveal(b, editPins);
		await b.click(editPins);
		await b.settled(".ro-unpin");
		await b.click(".ro-unpin");
		await b.wait(`document.querySelectorAll('.ro-pins a').length===3`);
		await b.settled(`[data-ro-choice="${widget}"]`);
		assert.equal(await b.evaluate(`document.querySelector('[data-ro-choice="${widget}"]').disabled`), false);
		await reveal(b, editPins);
		await b.click(editPins);
		assert.equal(await b.evaluate(`document.querySelector('[data-new-task]').value`), "Unfinished title");
		await reveal(b, pin);
		await b.click(pin);
		await reveal(b, decisionAction);
		assert.equal(await b.text(decisionAction), "Edit decision");
		await b.click(decisionAction);
		await b.settled("textarea[name=text]");
		await b.evaluate(`document.querySelector('textarea[name=text]').value=''`);
		await b.click(".ro-detail button[type=submit]");
		await checkUnpinned();
		assert.match(await b.text(".ro-history summary"), /Past decisions/);
		await reveal(b, ".ro-history summary");
		await b.click(".ro-history summary");
		assert.match(await b.text(".ro-history"), /Hold publication/);
		assert.equal(await b.evaluate(`!!document.querySelector('[data-ro-art], .ro-cover')`), false);
		await b.reload();
		await b.settled(".ro-brief-heading");
		assert.equal(await b.evaluate(`!!document.querySelector('[data-ro-art], .ro-brief-heading svg')`), false);
		const other = await store.make(
			{ workspace: project, kind: Board.name, name: "Research tasks", input: {}, by },
			ctx,
		);
		await b.settled(`[data-coding-thing="${other}"]`);
		await b.click(`[data-coding-thing="${other}"]`);
		await b.wait(`document.querySelector('.ro-head h2')?.innerText==='Overview board'`);
		await reveal(b, "[data-ro-settings]");
		await checkHeader();
		await checkUnpinned();
		if (process.env.OVERVIEW_SHOTS) await b.screenshot(join(process.env.OVERVIEW_SHOTS, "direct.png"));
		await b.click("[data-ro-add]");
		await b.settled(make);
		await b.escape();
		await b.wait(`!document.querySelector('[data-things-add-thing]')`);
		await b.click("[data-ro-settings]");
		await b.settled("[data-things-settings=thing]");
		// A board beside Chat must use its host tab instead of nesting a second layout.
		await page.open(`/w/${store.pi}/${project}/${room}/-/~thing/${other}?app=pi.coding.app`);
		await b.settled("[data-coding-session] [data-pane-body] [data-reframe-overview]");
		assert.equal(await b.evaluate(`document.querySelectorAll('[data-pane-layout]').length`), 1);
		assert.equal(await b.evaluate(`document.querySelectorAll('[data-ro-add]').length`), 0);
		await b.click(link);
		// The outgoing session board also has a New Session button. Wait for
		// the project pane, not a button that is about to be unmounted.
		await b.settled(`${band} [data-pane-tab=overview][data-active]`);
		await b.settled("[data-coding-hosted-view] [data-ro-new-session]");
		await b.click("[data-coding-hosted-view] [data-ro-new-session]");
		await b.settled(`${start} [contenteditable=true]`);
		await b.type(`${start} [contenteditable=true]`, "Check the field guide.");
		await b.enter();
		await b.wait(
			`document.querySelector('[data-coding-session]') && document.querySelector('[data-coding-session]').dataset.codingSession!=='${room}' && location.pathname.includes('${project}/')`,
		);
		assert.deepEqual(b.errors, []);
	} finally {
		await page.close(ctx);
	}
});

it("shows an empty project to a viewer without offering creation", async (t) => {
	const { source, dir } = await fixture(t);
	const page = await openPage(
		{
			plugins: [source, ...(process.env.REFRAME_COMPANION ? [process.env.REFRAME_COMPANION] : [])],
			viewport: DESKTOP,
			colorScheme: "dark",
			as: async (server, c) =>
				person(server, { name: "Reviewer", role: "viewer", in: [(await thingsStore(server.host, c)).pi] }, c),
		},
		ctx,
	);
	const { browser: b, server } = page;
	try {
		const store = await thingsStore(server.host, ctx);
		const by = { kind: "plugin" as const, plugin: ids.plugin("test.maker") };
		const project = await store.makeWorkspace(
			{ workspace: store.pi, kind: Project.name, name: "Archive research", input: { folder: dir }, by },
			ctx,
		);
		await page.open(`/w/${store.pi}/${project}?app=pi.coding.app`);
		await b.settled(`[data-ro-project="${project}"]`);
		await b.settled("[data-ro-empty] .ro-brief-heading");
		assert.equal(
			await b.evaluate(
				`!!document.querySelector('[data-ro-new-session],[data-ro-add],[data-create-board],[data-ro-new],[data-ro-pin-item]')`,
			),
			false,
		);
		const thing = await store.make({ workspace: project, kind: Board.name, name: "Overview", input: {}, by }, ctx);
		await reveal(b, "[data-ro-view=board]");
		await b.click("[data-ro-view=board]");
		await b.settled(".ro-work");
		assert.equal(await b.evaluate(`!!document.querySelector('[data-ro-pin-item]')`), false);
		const editor = await person(server, { name: "Author", in: [store.pi] }, ctx);
		const doc = await store.make(
			{ workspace: project, kind: DocumentKind.name, name: "Public manual", input: {}, by },
			ctx,
		);
		await server.host.root(
			async (c) => {
				const ref = withTicks(await c.get(Board.contract, { workspace: project, thing }), "write");
				assert(ref);
				await ref.change({ revision: 0, command: { op: "add", title: "Review", note: "", due: "" } }, c);
				await ref.change({ revision: 1, command: { op: "pinItem", pin: { kind: "thing", thing: doc } } }, c);
			},
			ctx,
			{ principal: editor },
		);
		await b.settled('.ro-pins a[title="Public manual"]');
		await store.rename({ thing: doc, name: "Updated manual" }, ctx);
		await b.settled('.ro-pins a[title="Updated manual"]');
		assert(page.as.kind === "person");
		await store.setRole(
			{
				workspace: project,
				thing: doc,
				party: { kind: "person", person: page.as.person },
				role: "none",
				source: by,
				by,
			},
			ctx,
		);
		await b.wait(
			`document.querySelector('.ro-pins')?.innerText.includes('Item unavailable')&&!document.querySelector('.ro-pins a')`,
		);
		assert.doesNotMatch(await b.text(".ro-pins"), /manual/);
		assert.equal(await b.evaluate(`!!document.querySelector('.ro-unpin,[data-ro-pin-item]')`), false);
		await b.settled(".ro-task > button");
		assert.equal(await b.evaluate(`!!document.querySelector('.ro-card-foot select')`), false);
		await b.click(".ro-task > button");
		await b.settled(".ro-thread");
		assert.equal(
			await b.evaluate(`!!document.querySelector('.ro-detail fieldset :is(button,input,textarea,select)')`),
			false,
		);
		await b.click(".ro-detail>button");
		assert.equal(await b.evaluate(`!!document.querySelector('.ro-pin,[data-ro-pin],[data-new-task]')`), false);
		assert.deepEqual(b.errors, []);
	} finally {
		await page.close(ctx);
	}
});

it("distinguishes assignment from explicit start, human acceptance and new sessions", async (t) => {
	const { source, dir } = await fixture(t);
	const page = await openPage(
		{
			plugins: [
				source,
				TEST_MODEL_PROVIDER,
				...(process.env.REFRAME_COMPANION ? [process.env.REFRAME_COMPANION] : []),
			],
			viewport: DESKTOP,
			colorScheme: "light",
			as: async (server, c) => person(server, { name: "Editor", in: [(await thingsStore(server.host, c)).pi] }, c),
		},
		ctx,
	);
	const { browser: b, server } = page;
	try {
		const store = await thingsStore(server.host, ctx);
		const provider = await testModelProvider(
			server,
			{ workspace: store.pi, by: page.as, script: ["Message received.", "Follow-up received."] },
			ctx,
		);
		const by = { kind: "plugin" as const, plugin: ids.plugin("test.maker") };
		const project = await store.makeWorkspace(
			{ workspace: store.pi, kind: Project.name, name: "Field guide", input: { folder: dir }, by },
			ctx,
		);
		const input = { model: { provider, model: ids.model("faux-1"), thinking: "off" } };
		const room = await store.makeWorkspace(
			{ workspace: project, kind: SessionWorkspace.name, name: "Research", input, by },
			ctx,
		);
		await store.makeWorkspace(
			{ workspace: store.pi, kind: SessionWorkspace.name, name: "Outside the project", input, by },
			ctx,
		);
		const thing = await store.make({ workspace: project, kind: Board.name, name: "Overview", input: {}, by }, ctx);
		const other = await person(server, { name: "Reviewer", role: "participant", in: [store.pi] }, ctx);
		const reader = await person(server, { name: "Observer", role: "viewer", in: [store.pi] }, ctx);
		const snapshot = () =>
			server.host.root(
				async (c) => {
					const ref = withTicks(await c.get(Board.contract, { workspace: project, thing }), "read");
					assert(ref);
					return JSON.parse(ref.snapshot.value) as Snapshot;
				},
				ctx,
				{ principal: other },
			);
		const count = async (n: number) =>
			server.host.root(
				async (c) => {
					const ref = withTicks(await c.get(Board.contract, { workspace: project, thing }), "read");
					assert(ref);
					assert.equal(JSON.parse(ref.snapshot.value).tasks.length, n);
				},
				ctx,
				{ principal: other },
			);
		await page.open(`/w/${store.pi}/${project}?app=pi.coding.app`);
		const choose = async (title: string, label: string) => {
			await reveal(b, "[data-ro-new]");
			await b.click("[data-ro-new]");
			await b.settled("[data-new-task]");
			await b.click("[data-new-task]");
			await b.settled("select[name=assignee]");
			const opts = await b.evaluate<string[]>(
				`Array.from(document.querySelector('form [name=assignee]').options,o=>o.textContent)`,
			);
			assert(
				opts.includes("Me") &&
					opts.includes("Unassigned") &&
					opts.includes("Research") &&
					opts.includes("Reviewer") &&
					!opts.includes("Observer") &&
					!opts.includes("Outside the project"),
				JSON.stringify(opts),
			);
			await b.type("textarea[name=capture]", title);
			await b.evaluate(
				`(()=>{const s=document.querySelector('[name=assignee]');s.value=Array.from(s.options).find(o=>o.textContent==='${label}').value;s.dispatchEvent(new Event('change',{bubbles:true}))})()`,
			);
		};
		const checkChevron = async () => {
			const select = await b.box(".ro-tools .ro-assignee select");
			const icon = await b.box(".ro-tools .ro-assignee svg");
			const gap = select.x + select.width - icon.x - icon.width;
			assert(gap >= 5 && gap <= 8, `chevron inset: ${gap}`);
			assert(Math.abs(select.y + select.height / 2 - icon.y - icon.height / 2) < 1);
			assert(
				await b.evaluate(
					`(()=>{const s=document.querySelector('.ro-tools .ro-assignee select');const css=getComputedStyle(s);return css.appearance==='none'&&parseFloat(css.paddingInlineEnd)>${gap + icon.width}&&document.elementFromPoint(${icon.x + icon.width / 2},${icon.y + icon.height / 2})===s})()`,
				),
			);
		};
		const submit = "[data-ro-task-form] button[type=submit]";
		await choose("Compare two routes", "Research");
		await b.settled("[data-ro-send]");
		await checkChevron();
		await b.click(".ro-tools .ro-link");
		await b.settled(".ro-options [name=due]");
		assert.deepEqual(await b.evaluate(`Array.from(document.querySelectorAll('.ro-options [name]'),el=>el.name)`), [
			"due",
			"link",
		]);
		await b.type("[name=link]", "https://example.org/route");
		await b.evaluate(
			`(()=>{const e=document.querySelector('[data-new-task]');Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype,'value').set.call(e,'Compare two routes\\nSummarize the trade-offs and flag missing information.');e.dispatchEvent(new Event('input',{bubbles:true}))})()`,
		);
		if (process.env.OVERVIEW_SHOTS) await b.screenshot(join(process.env.OVERVIEW_SHOTS, "assignment.png"));
		await count(0);
		await b.click("[data-new-task]");
		await b.enter(); // Enter saves, never starts a session
		await b.wait(`document.querySelector('.ro-task')?.innerText.includes('Not started')`);
		const initial = (await snapshot()).tasks[0];
		assert(initial?.agent);
		assert.equal(initial.note, "");
		assert.equal(initial.brief, undefined);
		assert.equal(initial.thread?.length, 0);
		assert.equal(initial.instruction, "Compare two routes\nSummarize the trade-offs and flag missing information.");
		await b.reload();
		await reveal(b, "[data-ro-view=board]");
		await b.click("[data-ro-view=board]");
		await b.settled(".ro-task button");
		assert.match(await b.text(".ro-task"), /Not started/);
		await count(1);
		await b.click(".ro-task button");
		await b.settled('.ro-detail a[href="https://example.org/route"]');
		await b.click(".ro-detail>button");
		await b.settled(".ro-card-foot select");
		// Reassign in place; the existing ticket and its notes remain, no run starts.
		const pick = async (sel: string, value: string) =>
			b.evaluate(
				`(()=>{const s=document.querySelector('${sel}');s.value='${value}';s.dispatchEvent(new Event('change',{bubbles:true}))})()`,
			);
		await pick(".ro-card-foot select", "unassigned");
		await b.wait(
			`document.querySelector('.ro-card-foot select').value==='unassigned' && !document.querySelector('.ro-card-foot select').disabled`,
		);
		await b.wait(`!document.querySelector('.ro-task').innerText.includes('Not started')`);
		assert.equal((await snapshot()).tasks[0]?.unassigned, true);
		await pick(".ro-card-foot select", `agent:${room}`);
		await b.wait(`document.querySelector('.ro-task').innerText.includes('Not started')`);
		assert.equal((await snapshot()).tasks[0]?.brief, undefined);

		await b.size(PHONE);
		await b.settled("[data-pane-chip=overview]");
		await choose("Check the trail length", "Research");
		await b.settled("[data-ro-send]");

		assert(
			await b.evaluate(
				`document.querySelector('.ro-overview').scrollWidth<=document.querySelector('.ro-overview').clientWidth`,
			),
		);
		await checkChevron();
		assert(await b.evaluate(`document.querySelector('.ro-tools select').clientWidth>=90`));
		if (process.env.OVERVIEW_SHOTS) await b.screenshot(join(process.env.OVERVIEW_SHOTS, "assignment-phone.png"));
		await b.size({ ...PHONE, width: 320 });
		await b.wait(`document.querySelector('.ro-overview').clientWidth<=320`);
		assert(
			await b.evaluate(
				`document.querySelector('.ro-overview').scrollWidth<=document.querySelector('.ro-overview').clientWidth`,
			),
		);
		await b.click("[data-ro-send]");
		const progress = '[data-stage="In progress"] .ro-task';
		await b.wait(`document.querySelector('${progress}')?.innerText.includes('Awaiting reply')`);
		await count(2);
		const sent = (await snapshot()).tasks[0];
		assert(sent?.brief?.sent);
		assert.equal(sent.brief.session, room);
		assert.equal(sent.brief.instruction, "Check the trail length");
		const target = { reply: { id: sent.id, request: sent.brief.request } };
		await server.host.root(
			async (c) => {
				const ref = withTicks(await c.get(Board.contract, { workspace: room, thing }), "respond");
				assert(ref);
				await ref.reply({ ...target.reply, kind: "question", text: "Include walking time?" }, c);
			},
			ctx,
			{ principal: { kind: "worker", session: sessionOf(room) } },
		);
		await b.wait(`document.querySelector('${progress}')?.innerText.includes('Needs input')`);
		await b.click(`${progress} > button`);
		await reveal(b, "[data-entry=question]");
		await b.wait(`!!document.querySelector('.ro-thread [data-ro-send]')`);
		await b.evaluate(`document.querySelector('.ro-thread textarea').scrollIntoView({block:'center'})`);
		await b.type(".ro-thread textarea", "Yes, please.");
		await b.wait(`document.querySelector('.ro-thread [data-ro-send]').innerText.includes('Send to')`);
		await reveal(b, ".ro-thread [data-ro-send]");
		await b.click(".ro-thread [data-ro-send]");
		await b.wait(
			`Array.from(document.querySelectorAll('[data-entry=instruction]')).filter(e=>e.innerText.includes('Sent to')).length===2`,
		);
		assert.deepEqual(
			(await snapshot()).tasks[0]?.thread?.map((e) => e.text),
			["Check the trail length", "Include walking time?", "Yes, please."],
		);
		await b.evaluate(`document.querySelector('.ro-detail > button').scrollIntoView()`);
		await reveal(b, ".ro-detail > button");
		assert(
			await b.evaluate(
				`document.querySelector('.ro-overview').scrollWidth<=document.querySelector('.ro-overview').clientWidth`,
			),
		);
		await reveal(b, ".ro-detail > button");
		await b.click(".ro-detail > button");
		await b.size(DESKTOP);
		await b.settled("[data-pane-tab=overview]");
		await choose("Review distances", "Reviewer");
		assert.equal(await b.text(submit), "Offer task");
		await b.click(submit);
		await b.wait(`document.querySelector('.ro-task')?.innerText.includes('Offered to Reviewer')`);
		await count(3);
		const offer = (await snapshot()).tasks[0];
		assert(offer?.offer?.person === other.person);
		await server.host.root(
			async (c) => {
				const ref = withTicks(await c.get(Board.contract, { workspace: project, thing }), "write");
				assert(ref);
				await ref.change(
					{ revision: JSON.parse(ref.snapshot.value).revision, command: { op: "accept", id: offer.id } },
					c,
				);
			},
			ctx,
			{ principal: other },
		);
		assert.equal((await snapshot()).tasks[0]?.owner.person, other.person);
		await b.wait(`!document.querySelector('.ro-task').innerText.includes('Offered to Reviewer')`);
		if (process.env.OVERVIEW_SHOTS) await b.screenshot(join(process.env.OVERVIEW_SHOTS, "assignment-board.png"));
		// A project with more than one selection page can reach older sessions
		// from the form without losing work or falling back to a different target.
		for (let i = 0; i < 51; i++)
			await store.makeWorkspace(
				{ workspace: project, kind: SessionWorkspace.name, name: `Session ${i}`, input, by },
				ctx,
			);
		await b.reload();
		await reveal(b, "[data-ro-new]");
		await b.click("[data-ro-new]");
		await b.settled("form [data-ro-load-sessions]");
		await b.click("[data-new-task]");
		await b.settled("select[name=assignee]");
		await b.type("textarea[name=capture]", "Still editing");
		await b.settled("form [data-ro-load-sessions]");
		await b.click("form [data-ro-load-sessions]");
		await b.wait(`document.querySelectorAll('form select[name=assignee] option[value^="agent:"]').length===52`);
		assert.equal(await b.evaluate(`document.querySelector('[name=capture]').value`), "Still editing");
		assert.equal(await b.evaluate(`document.querySelector('[name=assignee]').value`), "me");
		await pick("form [name=assignee]", "new");
		await b.settled(".ro-new-agent input");
		await b.type(".ro-new-agent input", "Fresh research");
		await b.wait(`!document.querySelector('.ro-new-agent button').disabled`);
		await b.click(".ro-new-agent button");
		await b.wait(`document.querySelector('form [name=assignee]').selectedOptions[0].textContent==='Fresh research'`);
		assert.equal(await b.evaluate(`document.querySelector('[name=capture]').value`), "Still editing");
		await count(3);
		// A participant can offer their own work, but not to a viewer even with a forged command.
		await server.host.root(
			async (c) => {
				const ref = withTicks(await c.get(Board.contract, { workspace: project, thing }), "write");
				assert(ref);
				const revision = JSON.parse(ref.snapshot.value).revision;
				const command = { op: "offer" as const, id: offer.id, recipient: reader.person };
				await assert.rejects(ref.change({ revision, command }, c));
				await assert.rejects(
					ref.change({ revision, command: { ...command, op: "requestReview", text: "Proofread" } }, c),
				);
				await assert.rejects(
					ref.change({ revision, command: { op: "checkin", recipient: reader.person, text: "Help" } }, c),
				);
				await ref.change({ revision, command: { ...command, recipient: offer.owner.person } }, c);
			},
			ctx,
			{ principal: other },
		);
		assert.equal((await snapshot()).tasks[0]?.offer?.person, offer.owner.person);
		assert.deepEqual(b.errors, []);
	} finally {
		await page.close(ctx);
	}
});
it("accepts a long paragraph on a phone, Return adds a line, and the card label never enters the instruction", async (t) => {
	const { source, dir } = await fixture(t);
	const page = await openPage(
		{
			plugins: [
				source,
				TEST_MODEL_PROVIDER,
				...(process.env.REFRAME_COMPANION ? [process.env.REFRAME_COMPANION] : []),
			],
			viewport: PHONE,
			colorScheme: "light",
			as: async (server, c) => person(server, { name: "Editor", in: [(await thingsStore(server.host, c)).pi] }, c),
		},
		ctx,
	);
	const { server, browser: b } = page;
	try {
		const store = await thingsStore(server.host, ctx);
		const provider = await testModelProvider(
			server,
			{ workspace: store.pi, by: page.as, script: ["Received.", "Received."] },
			ctx,
		);
		const by = { kind: "plugin" as const, plugin: ids.plugin("test.maker") };
		const project = await store.makeWorkspace(
			{ workspace: store.pi, kind: Project.name, name: "Field guide", input: { folder: dir }, by },
			ctx,
		);
		const room = await store.makeWorkspace(
			{
				workspace: project,
				kind: SessionWorkspace.name,
				name: "Research",
				input: { model: { provider, model: ids.model("faux-1"), thinking: "off" } },
				by,
			},
			ctx,
		);
		const thing = await store.make({ workspace: project, kind: Board.name, name: "Overview", input: {}, by }, ctx);
		const snapshot = () =>
			server.host.root(
				async (c) => {
					const ref = withTicks(await c.get(Board.contract, { workspace: project, thing }), "read");
					assert(ref);
					return JSON.parse(ref.snapshot.value) as Snapshot;
				},
				ctx,
				{ principal: page.as },
			);
		await page.open(`/w/${store.pi}/${project}?app=pi.coding.app`);
		const box = "[data-new-task]";
		const add = "[data-ro-task-form] [type=submit]";
		await reveal(b, "[data-ro-new]");
		await b.click("[data-ro-new]");
		await b.settled(box);
		const opening = "Compare the two routes to the lake.";
		const paragraph = `${opening} Check how much shade each one offers, whether the bridges are accessible with a stroller and where families can refill water bottles. Note any seasonal closures and cite the source for each one.`;
		assert(paragraph.length > 160);
		await b.type(box, paragraph);
		await b.wait(`!document.querySelector('${add}').disabled`);
		assert.equal(await b.evaluate(`!!document.querySelector('.ro-capture [role=alert]')`), false);
		if (process.env.OVERVIEW_SHOTS) await b.screenshot(join(process.env.OVERVIEW_SHOTS, "freeform-phone.png"));
		await b.enter();
		assert.equal(await b.evaluate(`document.querySelector('${box}').value`), `${paragraph}\n`);
		assert.equal((await snapshot()).tasks.length, 0);
		await b.click(add);
		await b.settled(".ro-task > button");
		assert.equal(await b.text(".ro-task strong"), opening);
		// Simulate a saved note from an older client. Editing the label must not clear it.
		const before = await snapshot();
		const saved = before.tasks[0];
		assert(saved);
		await server.host.root(
			async (c) => {
				const ref = withTicks(await c.get(Board.contract, { workspace: project, thing }), "write");
				assert(ref);
				await ref.change(
					{
						revision: before.revision,
						command: {
							op: "edit",
							id: saved.id,
							title: saved.title,
							instruction: saved.instruction,
							note: "For board readers only",
							due: "",
						},
					},
					c,
				);
			},
			ctx,
			{ principal: page.as },
		);
		await b.click(".ro-task > button");
		await reveal(b, ".ro-detail h2 + button");
		await b.click(".ro-detail h2 + button");
		await b.settled("[name=title]");
		assert.equal(await b.evaluate(`!!document.querySelector('.ro-detail [name=note]')`), false);
		await b.evaluate(`document.querySelector('[name=title]').value='Lake routes'`);
		await b.evaluate(`document.querySelector('.ro-detail [type=submit]').scrollIntoView({block:'center'})`);
		await b.settled(".ro-detail [type=submit]");
		await b.click(".ro-detail [type=submit]");
		await b.wait(`document.querySelector('.ro-detail h2')?.innerText==='Lake routes'`);
		await b.reload();
		await reveal(b, "[data-ro-view=board]");
		await b.click("[data-ro-view=board]");
		await b.settled(".ro-task > button");
		await b.click(".ro-task > button");
		await b.wait(
			`document.querySelector('[data-ro-instruction]')?.textContent===${JSON.stringify(`${paragraph}\n`)}`,
		);
		assert.match(await b.text(".ro-detail .ro-note"), /For board readers only/);
		const select = async (sel: string) =>
			b.evaluate(
				`(()=>{const s=document.querySelector('${sel}');s.value='agent:${room}';s.dispatchEvent(new Event('change',{bubbles:true}))})()`,
			);
		await select(".ro-detail select");
		await b.wait(`!!document.querySelector('.ro-thread [data-ro-send]')`);
		await b.evaluate(`document.querySelector('.ro-thread [data-ro-send]').scrollIntoView({block:'center'})`);
		await reveal(b, ".ro-thread [data-ro-send]");
		await b.click(".ro-thread [data-ro-send]");
		await b.wait(`document.querySelector('[data-entry=instruction]')?.innerText.includes('Sent to')`);
		assert.equal((await snapshot()).tasks[0]?.brief?.instruction, `${paragraph}\n`);
		await b.evaluate(`document.querySelector('.ro-detail > button').scrollIntoView()`);
		await reveal(b, ".ro-detail > button");
		await b.click(".ro-detail > button");
		await reveal(b, "[data-ro-new]");
		await b.click("[data-ro-new]");
		await b.settled(box);
		await b.type(box, paragraph);
		await select("form select");
		await b.settled("form [data-ro-send]");
		await b.click("form [data-ro-send]");
		await b.wait(
			`document.querySelectorAll('.ro-task').length===2 && document.querySelectorAll('.ro-task span').length===2 && !document.querySelector('[data-new-task]').value`,
		);
		const latest = (await snapshot()).tasks[0];
		assert(latest?.brief?.sent);
		assert.equal(latest.brief.instruction, paragraph);
		assert.equal(latest.title, opening);
		assert.deepEqual(b.errors, []);
	} finally {
		await page.close(ctx);
	}
});

it("pins a canvas and offers an explicit file download without creating a session", async (t) => {
	const { source, dir } = await fixture(t);
	const page = await openPage(
		{
			plugins: [source, ...(process.env.REFRAME_COMPANION ? [process.env.REFRAME_COMPANION] : [])],
			viewport: { ...PHONE, width: 320 },
			as: async (server, c) => person(server, { name: "Editor", in: [(await thingsStore(server.host, c)).pi] }, c),
		},
		ctx,
	);
	const { server, browser: b } = page;
	try {
		const store = await thingsStore(server.host, ctx);
		const by = { kind: "plugin" as const, plugin: ids.plugin("test.maker") };
		const project = await store.makeWorkspace(
			{ workspace: store.pi, kind: Project.name, name: "Trail reference", input: { folder: dir }, by },
			ctx,
		);
		const thing = await store.make({ workspace: project, kind: Board.name, name: "Overview", input: {}, by }, ctx);
		const map = await store.make(
			{ workspace: project, kind: BoardKind.name, name: "Route sketch", input: {}, by },
			ctx,
		);
		await writeFile(join(dir, "read me.txt"), "Stay on the trail.");
		await server.host.root(
			async (c) => {
				const ref = withTicks(await c.get(Board.contract, { workspace: project, thing }), "write");
				assert(ref);
				await assert.rejects(
					ref.change({ revision: 0, command: { op: "pinItem", pin: { kind: "thing", thing } } }, c),
				);
				await ref.change({ revision: 0, command: { op: "pinItem", pin: { kind: "thing", thing: map } } }, c);
				const command = { op: "pinItem", pin: { kind: "file", path: "read me.txt" } } as const;
				await assert.rejects(ref.change({ revision: 0, command }, c));
				await ref.change({ revision: 1, command }, c);
			},
			ctx,
			{ principal: page.as },
		);
		await page.open(`/w/${store.pi}/${project}?app=pi.coding.app`);
		await b.settled('.ro-pins a[title="Route sketch"]');
		assert.match(await b.text(".ro-pins"), /Canvas/);
		const download = '.ro-pins button[title="read me.txt"]:enabled';
		await reveal(b, download);
		assert.match(await b.text(download), /Download file/);
		await b.evaluate(
			`(()=>{const click=HTMLAnchorElement.prototype.click;HTMLAnchorElement.prototype.click=function(){if(!this.hasAttribute('download'))return click.call(this);document.body.dataset.download=String(!!this.getAttribute('href'))}})()`,
		);
		await b.click(download);
		await b.wait(`document.body.dataset.download==='true'`);
		await reveal(b, "[data-ro-pin-item]");
		await b.click("[data-ro-pin-item]");
		await b.settled(".ro-choose");
		assert.equal(
			await b.evaluate(
				`document.querySelector('.ro-overview').scrollWidth<=document.querySelector('.ro-overview').clientWidth`,
			),
			true,
		);
		await store.remove({ workspace: project, thing: map }, ctx);
		await b.wait(`document.querySelector('.ro-pins')?.innerText.includes('Item unavailable')`);
		await b.click(".ro-unpin");
		await b.wait(`document.querySelectorAll('.ro-shortcut').length===1`);
		assert.deepEqual(b.errors, []);
	} finally {
		await page.close(ctx);
	}
});

it("pins a personal Overview in the sidebar with and without session pins", async (t) => {
	const { source, dir } = await fixture(t);
	const sidebar = process.env.REFRAME_SIDEBAR;
	if (sidebar)
		await cp(sidebar, join(dir, "sidebar"), {
			recursive: true,
			filter: (f) => !["node_modules", ".git"].includes(basename(f)),
		});
	const page = await openPage(
		{
			plugins: [
				source,
				...(sidebar ? [join(dir, "sidebar")] : []),
				...(process.env.REFRAME_COMPANION ? [process.env.REFRAME_COMPANION] : []),
			],
			viewport: DESKTOP,
			colorScheme: "light",
			as: async (server, c) => person(server, { name: "Editor", in: [(await thingsStore(server.host, c)).pi] }, c),
		},
		ctx,
	);
	const { server, browser: b } = page;
	const shot = async (name: string) => {
		if (!process.env.OVERVIEW_SHOTS) return;
		// Wait for the host to paint the menu and finish its entrance transition.
		await b.evaluate(`new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(()=>resolve(true))))`);
		await b.wait(
			`!document.getAnimations().some(a=>a.playState==='running'&&a.effect?.getTiming().iterations!==Infinity)`,
		);
		await b.screenshot(join(process.env.OVERVIEW_SHOTS, `${name}.png`));
	};
	try {
		const store = await thingsStore(server.host, ctx);
		const by = { kind: "plugin" as const, plugin: ids.plugin("test.maker") };
		const project = await store.makeWorkspace(
			{ workspace: store.pi, kind: Project.name, name: "Field guide", input: { folder: dir }, by },
			ctx,
		);
		const room = await store.makeWorkspace(
			{ workspace: project, kind: SessionWorkspace.name, name: "Trail research", input: {}, by },
			ctx,
		);
		const path = `/w/${store.pi}/${project}/${room}?app=pi.coding.app`;
		const link = `[data-ro-project="${project}"]`,
			more = `[data-ro-slot="${project}"] [data-ro-more]`,
			action = `[data-ro-toggle-pin="${project}"]`,
			shortcut = `[data-ro-shortcut="${project}"]`,
			session = `[data-coding-row="${room}"]`,
			fold = `[data-coding-fold="${project}"]`;
		if (process.env.REFRAME_COMPANION) {
			await page.open(`/w/${store.pi}/${project}?app=pi.coding.app&modal=pi.chrome.me/preferences`);
			await b.settled("[data-reframe-switch]");
			await b.click("[data-reframe-switch]");
			await b.settled('[data-rf-option="smeidu"]');
			await b.click('[data-rf-option="smeidu"]');
			await b.wait('document.documentElement.dataset.rfTheme === "smeidu"');
		}
		await page.open(path);
		await b.settled(link);
		await b.click(link);
		await b.settled("[data-ro-empty] [data-ro-new]");
		await b.evaluate(`document.querySelector('${more}').focus()`);
		await b.enter();
		await b.settled(action);
		assert.match(await b.text(action), /^Pin to sidebar/);
		await b.escape();
		await b.wait(`!document.querySelector('${action}')`);
		await b.click(more);
		await b.settled(action);
		await b.settled("[data-ro-sidebar-menu]");
		await shot("sidebar-menu");
		await b.click(action);
		await b.settled(`${shortcut} a`);
		await b.wait(`!document.querySelector('${action}')`);
		const heading = sidebar ? "[data-ia-group=pinned]" : ".ro-pinned-label";
		await b.settled(heading);
		const checkIcon = async (target: string, minHeight: number) => {
			const slot = await b.box(`${target} svg`),
				glyph = await b.box(`${target} svg path`);
			assert.equal(slot.width, 20);
			assert.equal(glyph.width, 12);
			assert.equal(glyph.x + glyph.width / 2, slot.x + slot.width / 2);
			assert((await b.box(target)).height >= minHeight);
		};
		await checkIcon(link, 32);
		await checkIcon(`${shortcut} a`, 32);
		await shot("sidebar-alone");
		assert.match(await b.text(shortcut), /Field guide/);
		const other = await person(server, { name: "Another reader", in: [store.pi] }, ctx);
		const personalPins = (principal: typeof page.as) =>
			server.host.root(
				async (c) => {
					const selection = await c.get(SelectionList, {
						workspace: store.pi,
						screen: "pins",
						selection: PinnedProjects.name,
					});
					const held = await selection.list.watch(c);
					try {
						return held.value.rows.map((r) => r.row);
					} finally {
						await held.stop();
					}
				},
				ctx,
				{ principal },
			);
		assert.deepEqual(await personalPins(page.as), [project]);
		assert.deepEqual(await personalPins(other), []);
		await b.evaluate(
			`document.querySelector('${link}').dispatchEvent(new MouseEvent('contextmenu',{bubbles:true,cancelable:true,button:2}))`,
		);
		await b.settled(action);
		assert.match(await b.text(action), /Unpin/);
		await b.escape();
		await b.wait(`!document.querySelector('${action}')`);
		await b.click(session);
		await b.settled(`[data-coding-session="${room}"]`);
		await b.click(fold);
		await b.wait(`!document.querySelector('${link}')`);
		await b.reload();
		await b.settled(`${shortcut} a`);
		await b.click(`${shortcut} a`);
		await b.settled("[data-ro-empty] [data-ro-new]");
		await b.settled(`${shortcut} a[aria-current=page]`);
		if (!(await b.evaluate(`!!document.querySelector('${session}')`))) await b.click(fold);
		await b.settled(session);
		await b.click(`[data-coding-item]:has(> div > ${session}) [data-coding-more]`);
		await b.settled('[data-coding-action="pi.coding.pin"]');
		await b.click('[data-coding-action="pi.coding.pin"]');
		await b.settled("[data-coding-pinned-item]");
		await b.wait(`!document.querySelector('[data-coding-action="pi.coding.pin"]')`);
		await b.wait(`!document.querySelector('[data-coding-menu]')`);
		await shot("sidebar-both");
		await b.click(`${shortcut} [data-ro-more]`);
		await b.settled(action);
		await b.click(action);
		await b.wait(`!document.querySelector('${shortcut}')`);
		await b.settled("[data-coding-pinned-item]");
		await b.click(more);
		await b.settled(action);
		await b.click(action);
		await b.settled(`${shortcut} a`);
		await b.wait(`!document.querySelector('${action}')`);
		if (sidebar) {
			await b.click(heading);
			await b.wait(
				`!document.querySelector('${shortcut}').getClientRects().length&&!document.querySelector('[data-coding-pinned-item]').getClientRects().length`,
			);
			await b.click(heading);
			await b.settled(`${shortcut} a`);
		}
		await store.renameWorkspace({ workspace: project, name: "Walking guide" }, ctx);
		await b.wait(`document.querySelector('${shortcut}')?.innerText.includes('Walking guide')`);
		await b.size(PHONE);
		await b.settled("[data-coding-rail-open]");
		await b.click("[data-coding-rail-open]");
		await b.settled(`[data-coding-drawer] ${shortcut} a`);
		await b.settled(`[data-coding-drawer] ${shortcut} [data-ro-more]`);
		await b.wait(`!document.querySelector("[data-coding-drawer-kept]")?.getAnimations().length`);
		await checkIcon(`[data-coding-drawer] ${shortcut} a`, 40);
		await shot("drawer");
		await b.click(`${shortcut} [data-ro-more]`);
		await b.settled(action);
		assert.match(await b.text(action), /Unpin/);
		await shot("sidebar-phone");
		await b.click(action);
		await b.wait(`!document.querySelector('${shortcut}')`);
		await b.settled("[data-coding-pinned-item]");
		await b.settled(more);
		await b.click(more);
		await b.settled(action);
		await b.click(action);
		await b.settled(`${shortcut} a`);
		await b.wait(`!document.querySelector('${action}')`);
		await b.click(`[data-coding-pinned-item] ${session}`);
		await b.settled(`[data-coding-session="${room}"]`);
		await b.click("[data-coding-rail-open]");
		await b.settled(`[data-coding-drawer] ${shortcut} a`);
		await b.settled(`[data-coding-drawer] ${shortcut} [data-ro-more]`);
		await b.wait(`!document.querySelector("[data-coding-drawer-kept]")?.getAnimations().length`);
		await b.click(`${shortcut} a`);
		await b.settled("[data-ro-empty] [data-ro-new]");
		await b.wait(`!document.querySelector('[data-coding-drawer]')`);
		await b.size(DESKTOP);
		await b.settled(`${shortcut} a`);
		assert(page.as.kind === "person");
		await store.setRole(
			{ workspace: project, party: { kind: "person", person: page.as.person }, role: "none", source: by, by },
			ctx,
		);
		await b.wait(`!document.querySelector('${shortcut}')`);
		assert.deepEqual(b.errors, []);
	} finally {
		await page.close(ctx);
	}
});

it("briefs across project sessions with no board, checks coverage and opens the cited evidence", async (t) => {
	const { source, dir } = await fixture(t);
	const page = await openPage(
		{
			plugins: [source, TEST_MODEL_PROVIDER],
			viewport: PHONE,
			as: async (server, c) => person(server, { name: "Editor", in: [(await thingsStore(server.host, c)).pi] }, c),
			colorScheme: "light",
		},
		ctx,
	);
	const { browser: b, server } = page;
	try {
		const store = await thingsStore(server.host, ctx);
		const by = { kind: "plugin" as const, plugin: ids.plugin("test.maker") };
		const summary = JSON.stringify([
			{
				section: "outcomes",
				source: 1,
				also: [2],
				text: "The riverside route is mapped. The field guide now includes distances for all six sections.",
			},
			{
				section: "progress",
				source: 3,
				text: "The walking estimate is being checked against the new elevation profile.",
			},
			{
				section: "attention",
				source: 4,
				text: "The bridge is closed. Choose a detour before publishing the route.",
			},
		]);
		const sharedProvider = await testModelProvider(
			server,
			{ workspace: store.pi, by: page.as, name: "Demo Briefings", script: [summary] },
			ctx,
		);
		const project = await store.makeWorkspace(
			{
				workspace: store.pi,
				kind: Project.name,
				name: "Field guide",
				input: { folder: dir, model: { provider: sharedProvider, model: ids.model("faux-1"), thinking: "off" } },
				by,
			},
			ctx,
		);
		for (const [name, answer] of [
			["Briefings", summary],
			["Mapping", "The riverside route is mapped."],
			["Editing", "Added distances for all six sections to the field guide."],
			["Timing", "Checking the walking estimate against the new elevation profile."],
			["Access", "The bridge is closed. Which detour should we publish?"],
			["Outside", "NOT PART OF THIS PROJECT"],
		] as const) {
			const provider =
				name === "Briefings"
					? sharedProvider
					: await testModelProvider(
							server,
							{ workspace: store.pi, by: page.as, name: `Demo ${name}`, script: [answer] },
							ctx,
						);

			const workspace = await store.makeWorkspace(
				{
					workspace: name === "Outside" ? store.pi : project,
					kind: SessionWorkspace.name,
					name,
					input: { model: { provider, model: ids.model("faux-1"), thinking: "off" } },
					by,
				},
				ctx,
			);
			if (name === "Briefings" || name === "Outside") continue;
			await server.host.root(
				async (c) => {
					const ref = withTicks(
						await c.get(AgentConversation, { session: sessionOf(workspace), conversation: ROOT_MAIN }),
						"send",
						"read",
					);
					assert(ref);
					await ref.submit(
						{ parts: ["Do not include this private input"], requestId: `sample-${name}`, whenBusy: "followUp" },
						c,
					);
					await until(ref.view, (v) => JSON.stringify(v)?.includes(answer) ?? false, c);
				},
				ctx,
				{ principal: page.as },
			);
		}
		await page.open(`/w/${store.pi}/${project}?app=pi.coding.app`);
		await reveal(b, "[data-ro-update]");
		await b.click("[data-ro-update]");
		await b.settled("[data-ro-generate]:enabled");
		await b.settled("[data-ro-view=update][aria-pressed=true]");
		await b.wait(`document.querySelectorAll('[aria-label="Model"] option').length===6`);
		assert.equal(await b.evaluate(`document.querySelector('[aria-label="Time range"]').value`), "day");
		assert.equal(
			await b.evaluate(`document.querySelector('[aria-label="Model"]').selectedOptions[0].text`),
			"Demo Briefings · faux-1 (default)",
		);
		assert.equal(await b.text("[data-ro-generate]"), "Create report");
		assert.equal(await b.evaluate(`document.querySelector('.ro-evidence').open`), false);
		assert.match(await b.text("[data-ro-coverage]"), /4 sessions included/);
		assert.match(
			await b.evaluate<string>(`document.querySelector('.ro-evidence').textContent`),
			/5 of 5 sessions checked/,
		);
		if (process.env.OVERVIEW_SHOTS) await b.screenshot(join(process.env.OVERVIEW_SHOTS, "update-phone.png"));
		assert(!(await b.evaluate(`!!document.querySelector('[data-ro-summary]')`)));
		assert.equal(
			await b.evaluate(
				`document.querySelector('.ro-evidence').textContent.includes('private input')||document.querySelector('.ro-ai').textContent.includes('Outside')`,
			),
			false,
		);
		if (process.env.OVERVIEW_SHOTS) {
			await b.evaluate(`document.querySelector('.ro-evidence').open=true`);
			await b.screenshot(join(process.env.OVERVIEW_SHOTS, "sources-phone.png"));
			await b.evaluate(`document.querySelector('.ro-evidence').open=false`);
		}
		await reveal(b, "[data-ro-generate]");
		await b.click("[data-ro-generate]");
		await b.settled("[data-ro-summary]");
		assert.match(await b.text("[data-ro-summary]"), /bridge is closed/);
		assert.equal(
			await b.evaluate(
				`Array.from(document.querySelectorAll('.ro-update select,[data-ro-generate],.ro-terms,.ro-evidence,.ro-usage')).some(e=>e.getClientRects().length>0)`,
			),
			false,
		);
		assert.equal(await b.evaluate(`document.querySelectorAll('[data-ro-summary] button').length`), 4);
		assert(
			await b.evaluate(
				`document.querySelector('.ro-overview').scrollWidth<=document.querySelector('.ro-overview').clientWidth`,
			),
		);
		if (process.env.OVERVIEW_SHOTS) {
			await b.screenshot(join(process.env.OVERVIEW_SHOTS, "summary-phone.png"));
		}
		await b.click("[data-ro-summary] button");
		await b.settled('[data-ro-citation="1"] a');
		assert.match(await b.text('[data-ro-citation="1"]'), /riverside/);
		await b.click("[data-ro-back]");
		await b.settled("[data-ro-generate]:enabled");
		assert.equal(
			await b.evaluate(`document.querySelector('[aria-label="Model"]').selectedOptions[0].text`),
			"Demo Briefings · faux-1 (default)",
		);
		assert.equal(await b.evaluate(`document.querySelector('[aria-label="Time range"]').value`), "day");
		await b.click(".ro-evidence summary");
		await reveal(b, ".ro-evidence input");
		await b.click(".ro-evidence input");
		await b.wait(`!document.querySelector('[data-ro-summary]')`);
		assert.match(await b.text(".ro-ai"), /1 excluded/);
		await b.evaluate(
			`(()=>{const s=document.querySelector('[aria-label="Time range"]');s.value='month';s.dispatchEvent(new Event('change',{bubbles:true}))})()`,
		);
		await b.settled("[data-ro-coverage]");
		assert.match(await b.text("[data-ro-coverage]"), /3 sessions included/);
		await b.click(".ro-evidence summary");
		await reveal(b, ".ro-evidence input:not(:checked)");
		await b.click(".ro-evidence input:not(:checked)");
		await b.wait(`document.querySelector('[data-ro-coverage]')?.innerText.includes('4 sessions included')`);
		// A second session using the same model adds a usage destination, not another model.
		assert(sharedProvider);

		await store.makeWorkspace(
			{
				workspace: project,
				kind: SessionWorkspace.name,
				name: "Reporting",
				input: { model: { provider: sharedProvider, model: ids.model("faux-1"), thinking: "off" } },
				by,
			},
			ctx,
		);
		await b.wait(`document.querySelector('.ro-evidence')?.textContent.includes('6 of 6 sessions checked')`);
		await reveal(b, ".ro-usage summary");
		await b.click(".ro-usage summary");
		await b.wait(`document.querySelectorAll('[aria-label="Usage session"] option').length===2`);
		await b.evaluate(
			`(()=>{const s=document.querySelector('[aria-label="Usage session"]');s.selectedIndex=1;s.dispatchEvent(new Event('change',{bubbles:true}))})()`,
		);
		await b.wait(`document.querySelector('.ro-terms')?.innerText.includes('Usage recorded in Reporting')`);
		assert.match(await b.text("[data-ro-coverage]"), /4 sessions included/);
		assert.equal(await b.evaluate(`document.querySelectorAll('[aria-label="Model"] option').length`), 6);
		assert(!(await b.evaluate(`!!document.querySelector('[data-ro-summary]')`)));
		assert.deepEqual(b.errors, []);
	} finally {
		await page.close(ctx);
	}
});

it("creates shared work only at first save, including pins and decisions, and serializes two editors", async (t) => {
	const { source, dir } = await fixture(t);
	const page = await openPage(
		{
			plugins: [source, TEST_MODEL_PROVIDER],
			viewport: DESKTOP,
			colorScheme: "light",
			as: async (server, c) => person(server, { name: "Editor", in: [(await thingsStore(server.host, c)).pi] }, c),
		},
		ctx,
	);
	const { browser: b, server } = page;
	try {
		const store = await thingsStore(server.host, ctx);
		const by = { kind: "plugin" as const, plugin: ids.plugin("test.maker") };
		const project = (name: string) =>
			store.makeWorkspace({ workspace: store.pi, kind: Project.name, name, input: { folder: dir }, by }, ctx);
		const a = await project("Field guide"),
			d = await project("Review"),
			race = await project("Shared work");
		const boards = (workspace: typeof a) =>
			server.host.root(
				async (c) => {
					const ref = await c.get(ThingsList, { workspace, kind: Board.name, from: "here" });
					const list = await ref.list.watch(c);
					try {
						return list.value.rows.map((r) => r.thing);
					} finally {
						await list.stop();
					}
				},
				ctx,
				{ principal: page.as },
			);
		const widget = await store.make(
			{ workspace: a, kind: WidgetKind.name, name: "Field notebook", input: { html: "<main>Notes</main>" }, by },
			ctx,
		);
		await page.open(`/w/${store.pi}/${a}?app=pi.coding.app`);
		await b.settled("[data-ro-empty] [data-ro-new]");
		await b.click("[data-ro-view=board]");
		await b.settled(".ro-board");
		await b.click("[data-ro-view=update]");
		await b.settled(".ro-update");
		await b.click("[data-ro-view=home]");
		await b.click("[data-ro-pin-item]");
		await b.settled(`[data-ro-choice="${widget}"]`);
		assert.deepEqual(await boards(a), []);
		if (process.env.OVERVIEW_SHOTS) await b.screenshot(join(process.env.OVERVIEW_SHOTS, "first-pin.png"));
		await b.click(`[data-ro-choice="${widget}"]`);
		await b.settled(".ro-pins a");
		assert.equal((await boards(a)).length, 1);
		await b.reload();
		await b.settled(".ro-pins a");
		assert.match(await b.text(".ro-pins"), /Field notebook/);
		await page.open(`/w/${store.pi}/${d}?app=pi.coding.app`);
		await b.settled("[data-ro-empty] [data-ro-new]");
		await b.click("[data-ro-pin-item]");
		await b.settled("[data-ro-pin]");
		await b.click("[data-ro-pin]");
		await b.settled("textarea[name=text]");
		await b.type("textarea[name=text]", "Keep the route private.");
		assert.deepEqual(await boards(d), []);
		await b.click(".ro-detail button[type=submit]");
		await b.settled(".ro-pin");
		assert.match(await b.text(".ro-pin"), /Keep the route/);
		assert.equal((await boards(d)).length, 1);
		const editor = await person(server, { name: "Second editor", role: "editor", in: [store.pi] }, ctx);
		const viewer = await person(server, { name: "Reader", role: "viewer", in: [store.pi] }, ctx);
		const attempt = (principal: typeof page.as, text: string) =>
			server.host.root(
				async (c) => {
					const first = await c.get(FirstSave, { workspace: race });
					return first.save({ op: "pin", decision: { text } }, c);
				},
				ctx,
				{ principal },
			);
		await assert.rejects(attempt(viewer, "Forbidden"));
		await assert.rejects(attempt(editor, "  "));
		await assert.rejects(
			server.host.root(
				async (c) =>
					(await c.get(FirstSave, { workspace: race })).save(
						{ op: "pinItem", pin: { kind: "thing", thing: widget } },
						c,
					),
				ctx,
				{ principal: page.as },
			),
		);
		assert.deepEqual(await boards(race), []);
		const results = await Promise.allSettled([attempt(editor, "Version A"), attempt(page.as, "Version B")]);
		const wins = results.flatMap((r) => (r.status === "fulfilled" ? [r.value] : []));
		assert.equal(wins.length, 1, JSON.stringify(results));
		assert.deepEqual(await boards(race), wins);
		const state = await server.host.root(
			async (c) => {
				const ref = withTicks(await c.get(Board.contract, { workspace: race, thing: wins[0]! }), "read");
				assert(ref);
				return JSON.parse(ref.snapshot.value) as Snapshot;
			},
			ctx,
			{ principal: page.as },
		);
		assert.equal(state.revision, 1);
		assert.equal(state.decision?.text, results[0]?.status === "fulfilled" ? "Version A" : "Version B");
		const fresh = await project("First dispatch");
		const provider = await testModelProvider(
			server,
			{ workspace: store.pi, by: page.as, script: ["Simulated receipt."] },
			ctx,
		);
		const agent = await store.makeWorkspace(
			{
				workspace: fresh,
				kind: SessionWorkspace.name,
				name: "Research",
				input: { model: { provider, model: ids.model("faux-1"), thinking: "off" } },
				by,
			},
			ctx,
		);
		await page.open(`/w/${store.pi}/${fresh}?app=pi.coding.app`);
		await b.settled("[data-ro-empty] [data-ro-new]");
		await b.click("[data-ro-new]");
		await b.settled("[data-new-task]");
		await b.type("[data-new-task]", "Check distances");
		await b.wait(`Array.from(document.querySelector('[name=assignee]').options).some(o=>o.textContent==='Research')`);
		await b.evaluate(
			`(()=>{const s=document.querySelector('[name=assignee]');s.value=Array.from(s.options).find(o=>o.textContent==='Research').value;s.dispatchEvent(new Event('change',{bubbles:true}))})()`,
		);
		await b.settled("[data-ro-send]:enabled");
		assert.deepEqual(await boards(fresh), []);
		await b.click("[data-ro-send]");
		await b.wait(
			`document.querySelector('.ro-task')?.innerText.includes('Awaiting reply')||!!document.querySelector('.ro-overview [role=alert]')`,
		);
		assert.match(await b.text(".ro-overview"), /Awaiting reply/);
		const committed = await boards(fresh);
		assert.equal(committed.length, 1);
		await server.host.root(
			async (c) => {
				const ref = withTicks(await c.get(Board.contract, { workspace: fresh, thing: committed[0]! }), "read");
				assert(ref);
				const snap = JSON.parse(ref.snapshot.value) as Snapshot;
				assert.equal(snap.tasks.length, 1);
				assert.equal(snap.tasks[0]?.brief?.sent, true);
				assert.equal(snap.tasks[0]?.brief?.session, agent);
			},
			ctx,
			{ principal: page.as },
		);
		assert.deepEqual(b.errors, []);
	} finally {
		await page.close(ctx);
	}
});
