import assert from "node:assert/strict";
import { cp, mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { basename, join } from "node:path";
import { it, type TestContext } from "node:test";
import { BACKGROUND_CONTEXT as context } from "@earendil-works/pi-roam/v1";
import { MyPreferences } from "@earendil-works/pi-roam/v1/preferences";
import { SessionWorkspace } from "@earendil-works/pi-roam/v1/sessions";
import { DESKTOP, ids, openPage, owner, PHONE, thingsStore } from "@earendil-works/pi-roam/v1/testing";

async function copyFixture(t: TestContext) {
	const fixture = await mkdtemp(join(tmpdir(), "ia-test-"));
	t.after(() => rm(fixture, { recursive: true, force: true }));
	const source = join(fixture, "sidebar");
	await cp(new URL("../", import.meta.url), source, {
		recursive: true,
		filter: (path) => !["node_modules", ".git"].includes(basename(path)),
	});
	return source;
}
it("groups native rows, keeps actions available when collapsed and supports the drawer", async (t) => {
	const source = await copyFixture(t);
	const page = await openPage(
		{
			plugins: process.env.IA_THEMES ? [source, process.env.IA_THEMES] : [source],
			viewport: DESKTOP,
			as: owner,
			colorScheme: "light",
		},
		context,
	);
	const { server, browser } = page;
	try {
		const store = await thingsStore(server.host, context);
		let session: string | undefined;
		for (const name of ["Research notes", "Website refresh", "Design review"]) {
			session = await store.makeWorkspace(
				{
					workspace: store.pi,
					kind: SessionWorkspace.name,
					name,
					input: {},
					by: { kind: "plugin", plugin: ids.plugin("test.maker") },
				},
				context,
			);
		}
		await page.open(`/w/${store.pi}/${session}?app=pi.coding.app`);
		await browser.settled("[data-coding-places]");
		await browser.click("[data-coding-places] [data-coding-more]");
		await browser.click('[data-coding-action="pi.coding.pin"]');
		await browser.settled("[data-coding-pinned-item]");
		const shot = async (name: string) => {
			if (process.env.IA_SHOTS) await browser.screenshot(join(process.env.IA_SHOTS, `ia-${name}.png`));
		};
		await browser.settled("[data-coding-rail-actions] [data-coding-rail-collapse]");
		assert.equal(await browser.evaluate(`!!document.querySelector('[data-ia-plugins]')`), false);
		await shot("expanded");
		// The standalone browser also has a Home button in the same row.
		for (const width of ["0px", "298px", "299px", ""]) {
			await browser.evaluate(
				`document.querySelector('[data-coding-sidebar]').style.setProperty('--rail-width','${width}')`,
			);
			await browser.settled("[data-coding-rail-actions] [data-coding-rail-collapse]");
			assert.equal(
				await browser.evaluate(`(()=>{
 const bar=document.querySelector('[data-coding-rail-actions]');
 const rect=bar.getBoundingClientRect();
 const buttons=[...bar.querySelectorAll('button,a')].map(b=>b.getBoundingClientRect());
 const y=buttons[0].top+buttons[0].height/2;
 return buttons.length===7&&buttons.every(b=>b.left>=rect.left&&b.right<=rect.right&&Math.abs(b.top+b.height/2-y)<1);
 })()`),
				true,
				width,
			);
		}

		const gaps = await browser.evaluate(`Array.from(document.querySelectorAll('[data-ia-group]'), button => {
 const label=document.createRange(); label.selectNodeContents(button.firstChild);
 return Math.round(button.querySelector('svg').getBoundingClientRect().left-label.getBoundingClientRect().right);
 })`);
		assert.deepEqual(gaps, [4, 4, 4]);
		const layers = ".ia-heading [data-coding-things-switch]";
		await browser.settled("[data-coding-rail-actions] .ia-start a");
		for (const state of ["all", "none", "content"]) {
			await browser.click(layers);
			await browser.wait(`document.querySelector('${layers}')?.dataset.codingThingsSwitch==='${state}'`);
			assert.equal(
				await browser.evaluate(`document.querySelector('[data-ia-group=projects]').getAttribute('aria-expanded')`),
				"true",
			);
		}

		const shown = (selector: string) =>
			browser.evaluate<boolean>(`document.querySelector('${selector}').getClientRects().length>0`);
		for (const [group, content] of [
			["pinned", "[data-coding-pinned]"],
			["more", "[data-coding-archive]"],
		] as const) {
			const button = `[data-ia-group=${group}]`;
			assert.equal(await shown(content), true);
			await browser.click(button);
			assert.equal(await shown(content), false);
			await browser.click(button);
		}

		const heading = "[data-ia-group=projects]";
		await browser.click(heading);
		assert.equal(await browser.evaluate('document.querySelector("[data-coding-places]").getClientRects().length'), 0);
		await browser.click(heading);
		await browser.click("[data-coding-rail-collapse]");
		await browser.settled("[data-coding-compact-top] [data-coding-inbox-entry]");
		await shot("compact");
		const inbox = "[data-coding-compact-top] [data-coding-inbox-entry]";
		await browser.click(inbox);
		await browser.wait(`document.querySelector('${inbox}')?.getAttribute('aria-pressed')==='true'`);
		await browser.click(inbox);
		await browser.wait(`document.querySelector('${inbox}')?.getAttribute('aria-pressed')==='false'`);

		await browser.click("[data-coding-rail-collapse]");
		await browser.settled("[data-coding-rail-actions] [data-coding-inbox-entry]");
		await browser.click("[data-coding-pi-settings]");
		await browser.settled("[data-coding-pi-settings=on]");
		await browser.click("[data-coding-pi-settings=on]");
		await browser.settled("[data-coding-pi-settings=off]");
		await browser.click("[data-coding-new-more]");
		await browser.settled("[data-coding-new-menu]");
		await page.open(`/w/${store.pi}/${session}?app=pi.coding.app`);
		await browser.settled("[data-coding-places]");
		if (process.env.IA_THEMES) {
			await page.open("/?modal=pi.chrome.me/preferences");
			await browser.settled("[data-reframe-switch]");
			await browser.click("[data-reframe-switch]");
			await browser.click("[data-rf-option=smeidu]");
			await browser.wait('document.documentElement.dataset.rfTheme==="smeidu"');
			await page.open(`/w/${store.pi}/${session}?app=pi.coding.app`);
			await browser.settled("[data-coding-pinned-item]");
			await browser.wait('document.documentElement.dataset.rfTheme==="smeidu"');
			assert.equal(
				await browser.evaluate(`(() => {
 const rail=document.querySelector('[data-coding-sidebar]');
 return getComputedStyle(rail).backgroundColor==='rgb(251, 243, 233)' ||
   getComputedStyle(rail,'::before').backgroundImage.startsWith('linear-gradient(rgb(255, 250, 246)');
 })()`),
				true,
			);
			await shot("ember");
		}
		await browser.size(PHONE);
		await browser.click("[data-coding-rail-open]");
		await browser.settled("[data-coding-drawer] .ia-tools a");
		await browser.settled("[data-coding-drawer]");
		if (process.env.IA_THEMES) {
			assert.equal(
				await browser.evaluate(
					'getComputedStyle(document.querySelector("[data-coding-drawer-kept]")).backgroundColor',
				),
				"rgb(251, 243, 233)",
			);
		}
		await shot("phone");
		await browser.settled("[data-coding-drawer] [data-coding-rail-actions] [data-coding-pi-settings]");
		assert.equal(await browser.evaluate(`!!document.querySelector('[data-coding-drawer] [data-ia-plugins]')`), false);
		assert.equal(
			await browser.evaluate(`(()=>{
 const drawer=document.querySelector('[data-coding-drawer]');
 const actions=drawer.querySelector('[data-coding-rail-actions]');
 const bounds=actions.getBoundingClientRect();
 return Math.abs(bounds.bottom-drawer.getBoundingClientRect().bottom)<=1 && drawer.querySelector('[data-coding-rail-scroll]').getBoundingClientRect().bottom<=bounds.top;
 })()`),
			true,
		);
	} finally {
		await page.close(context);
	}
});

async function hostFixture(t: TestContext, mac = false) {
	// Simulate the bridge's registry contribution only in this isolated test copy.
	const policy = await mkdtemp(join(tmpdir(), "ia-policy-"));
	t.after(() => rm(policy, { recursive: true, force: true }));
	await writeFile(
		join(policy, "plugin.json"),
		JSON.stringify({
			name: "fixture.host",
			version: "0.1.0",
			title: "Host policy",
			description: "Simulate a desktop host.",
			requires: ["pi.chrome"],
		}),
	);
	await writeFile(
		join(policy, "plugin.ts"),
		`import {plugin} from '@earendil-works/pi-roam/v1'; export const host=plugin('fixture.host');`,
	);
	await writeFile(
		join(policy, "web.ts"),
		`import {defineFacet} from '@earendil-works/pi-roam/v1';
 import {HostKeepsSignIn,HostPhoneRail,HostNeedsSeparateBar} from '@earendil-works/pi-roam/v1/web/chrome';
 export default defineFacet((_host,self)=>{self.contribute(HostKeepsSignIn,true);${mac ? `Object.defineProperty(navigator,"platform",{value:"MacIntel"});self.contribute(HostNeedsSeparateBar,true)` : `self.contribute(HostPhoneRail,6)`}});`,
	);

	return policy;
}

it("keeps Mac Home beside the selector and the footer on one line at default and minimum widths", async (t) => {
	const source = await copyFixture(t);
	const policy = await hostFixture(t, true);
	const page = await openPage(
		{
			plugins: process.env.IA_THEMES ? [source, policy, process.env.IA_THEMES] : [source, policy],
			viewport: DESKTOP,
			as: owner,
			colorScheme: "light",
		},
		context,
	);
	try {
		const { browser } = page;
		if (process.env.IA_THEMES) {
			await page.open("/?modal=pi.chrome.me/preferences");
			await browser.settled("[data-reframe-switch]");
			await browser.click("[data-reframe-switch]");
			await browser.click("[data-rf-option=smeidu]");
			await browser.wait('document.documentElement.dataset.rfTheme==="smeidu"');
		}
		await page.open("/?app=pi.coding.app");
		if (process.env.IA_THEMES) await browser.wait('document.documentElement.dataset.rfTheme==="smeidu"');
		const bar = "[data-coding-rail-actions]";
		await browser.settled(`${bar} [data-coding-rail-collapse]`);
		await browser.settled(`${bar} [data-coding-inbox-entry]`);
		await browser.evaluate(`(()=>{const root=document.documentElement.style;
 for(const [key,value] of Object.entries({'titlebar-area-x':'338px','titlebar-area-y':'0px','titlebar-area-height':'52px','titlebar-area-width':'calc(100vw - 338px)','safe-area-inset-top':'52px'}))root.setProperty('--'+key,value);})()`);
		await browser.settled("[data-ia-mac-home]");
		assert.deepEqual(
			await browser.evaluate(`(()=>{
 const links=document.querySelectorAll('[data-ia-mac-home]');
 const a=links[0],r=a.getBoundingClientRect();
 return [links.length,!!a.closest('[data-title-bar-slot="items"]'),r.left,r.width,r.height,a.contains(document.elementFromPoint(r.left+18,r.top+18))];})()`),
			[1, true, 338, 36, 36, true],
		);
		assert.deepEqual(
			await browser.evaluate(`(()=>{
 const home=document.querySelector('[data-ia-mac-home]');
 const face=getComputedStyle(home,'::before');
 const r=home.getBoundingClientRect();
 return [face.borderRadius,face.pointerEvents,face.backgroundColor.startsWith('rgba(255, 255, 255'),
 getComputedStyle(home.querySelector('svg')).color,
 [r.left+1,r.right-1].every(x=>[r.top+1,r.bottom-1].every(y=>home.contains(document.elementFromPoint(x,y))))];})()`),
			["50%", "none", true, "rgb(75, 74, 73)", true],
		);
		// The native controls follow the title-bar scheme, which can differ from the main pane.
		assert.deepEqual(
			await browser.evaluate(`(() => {
 const home = document.querySelector('[data-ia-mac-home]');
 const face = () => getComputedStyle(home, '::before').backgroundColor;
 const light = face();
 home.style.colorScheme = 'dark';
 const dark = face();
 const icon = getComputedStyle(home.querySelector('svg')).color;
 home.style.removeProperty('color-scheme');
 return [light.includes('rgba(255, 255, 255'), dark !== light, icon];
})()`),
			[true, true, "rgb(245, 245, 245)"],
		);
		if (process.env.IA_THEMES) {
			for (const value of ["pineapple", "smeidu"]) {
				await page.server.host.root(
					async (ctx) => {
						const pref = await ctx.get(MyPreferences, { key: "smeidu.reframe.ui-theme" });
						await pref.set({ version: 1, value }, ctx);
					},
					context,
					{ principal: page.as },
				);
				await browser.wait(`document.documentElement.dataset.rfTheme === "${value}"`);
				const paint = await browser.evaluate(`(() => {
 const home = document.querySelector('[data-ia-mac-home]');
 const face = getComputedStyle(home, '::before');
 return [face.backgroundColor, face.borderTopColor, face.backgroundImage, getComputedStyle(home.querySelector('svg')).color];
})()`);
				if (value === "pineapple")
					assert.deepEqual(paint, ["rgb(17, 27, 30)", "rgb(32, 59, 65)", "none", "rgb(245, 245, 245)"]);
				else assert.equal((paint as string[])[3], "rgb(75, 74, 73)");
				if (process.env.IA_SHOTS) await browser.screenshot(join(process.env.IA_SHOTS, `mac-${value}.png`));
			}
		}
		for (const width of ["", "299px", "298px", "280px", "245px", "0px"]) {
			await browser.evaluate(
				`document.querySelector('[data-coding-sidebar]').style.setProperty('--rail-width','${width}')`,
			);
			await browser.settled(`${bar} [data-coding-pi-settings]`);
			if (process.env.IA_SHOTS) await browser.screenshot(join(process.env.IA_SHOTS, `ia-mac-${width}.png`));
			const metrics = await browser.evaluate(`(()=>{
 const rail=document.querySelector('[data-coding-sidebar]');
 const bounds=rail.getBoundingClientRect();
 const bar=rail.querySelector('${bar}');
 const controls=[...bar.querySelectorAll('button,[data-coding-pi-mark]')];
 const boxes=controls.map(el=>el.getBoundingClientRect());
 const centers=boxes.map(r=>r.top+r.height/2);
 const fits=boxes[0].left-bounds.left===16&&boxes.every(r=>r.left>=bounds.left&&r.right<=bounds.right&&r.width>0);
 const clickable=controls.every((el,i)=>{const r=boxes[i];return !el.matches('button')||el.contains(document.elementFromPoint(r.left+r.width/2,centers[i]));});
 const gear=bar.querySelector('[data-coding-pi-settings]');
 const toggle=bar.querySelector('[data-coding-rail-collapse]');
 const separate=toggle.getBoundingClientRect().left-gear.getBoundingClientRect().right>=2&&[toggle,gear].every(b=>parseFloat(getComputedStyle(b).borderRadius)>0);
 return [!!rail.querySelector('[data-ia-plugins]'),separate,controls.length,Math.max(...centers)-Math.min(...centers)<=1,fits,clickable];
 })()`);
			assert.deepEqual(metrics, [false, true, 7, true, true, true], width);
		}
		await browser.click(`${bar} [data-coding-pi-settings]`);
		await browser.settled(`${bar} [data-coding-pi-settings=on]`);
		await browser.click(`${bar} [data-coding-rail-collapse]`);
		await browser.settled("[data-coding-compact-top] [data-coding-inbox-entry]");
		assert.equal(await browser.evaluate(`!!document.querySelector('[data-ia-plugins]')`), false);
		await browser.click("[data-coding-compact-top] [data-coding-rail-collapse]");
		await browser.settled(`${bar} [data-coding-rail-collapse]`);
		// On macOS `home` is the Pi logo BEFORE the switcher. Reporting it must
		// not unmount the dedicated house AFTER the switcher, even during resize.
		for (const [sequence, x, logoWidth] of [
			[1, 323, 36],
			[2, 338, 0],
			[3, 338, 36],
		] as const) {
			assert.deepEqual(
				await browser.evaluate(`(async()=>{
 const home=document.querySelector('[data-ia-mac-home]');
 const x=${x};
 const style=document.documentElement.style;
 style.setProperty('--titlebar-area-x',x+'px');
 style.setProperty('--titlebar-area-width','calc(100vw - '+x+'px)');
 const values={titlebarArea:{x,y:0,width:innerWidth-x,height:52},regions:[
   {id:'back-forward',x:95,y:8,width:75,height:36},
   {id:'home',x:176,y:8,width:${logoWidth},height:36},
   {id:'pi-switcher',x:212,y:8,width:x-220,height:36}]};
 window.dispatchEvent(new CustomEvent('pi-host',{detail:{kind:'${sequence === 1 ? "hello" : "values"}',version:1,sequence:${sequence},values}}));
 await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)));
 return [document.querySelectorAll('[data-ia-mac-home]').length,home.isConnected,home.getBoundingClientRect().left,
 home.contains(document.elementFromPoint(x+18,26))];})()`),
				[1, true, x, true],
			);
		}
		await browser.click("[data-ia-mac-home]");
		await browser.wait(`location.pathname==="/"&&new URL(location.href).searchParams.get("app")==="pi.home.app"`);
	} finally {
		await page.close(context);
	}
});

it("keeps the collapsed sidebar below the shared header on New Session", async (t) => {
	const source = await copyFixture(t);
	const policy = await hostFixture(t);
	const page = await openPage(
		{
			plugins: process.env.IA_THEMES ? [source, policy, process.env.IA_THEMES] : [source, policy],
			viewport: DESKTOP,
			as: owner,
			colorScheme: "light",
		},
		context,
	);
	try {
		const { browser } = page;
		if (process.env.IA_THEMES) {
			await page.open("/?modal=pi.chrome.me/preferences");
			await browser.settled("[data-reframe-switch]");
			await browser.click("[data-reframe-switch]");
			await browser.click("[data-rf-option=pineapple]");
			await browser.wait('document.documentElement.dataset.rfTheme==="pineapple"');
		}
		await page.open("/?app=pi.coding.app");
		await browser.settled("[data-coding-start]");
		await browser.evaluate(`(()=>{const root=document.documentElement.style;
 root.setProperty('--titlebar-area-x','240px');root.setProperty('--titlebar-area-y','0px');
 root.setProperty('--titlebar-area-height','44px');root.setProperty('--titlebar-area-width','calc(100vw - 240px)');})()`);
		await browser.settled("[data-coding-rail-actions] [data-coding-rail-collapse]");
		await browser.click("[data-coding-rail-collapse]");
		await browser.settled("[data-coding-compact-top] [data-coding-pi-mark]");
		if (process.env.IA_THEMES) await browser.wait('document.documentElement.dataset.rfTheme==="pineapple"');
		for (const height of [44, 52]) {
			await browser.evaluate(`document.documentElement.style.setProperty('--titlebar-area-height','${height}px')`);
			await browser.settled("[data-coding-compact-top] [data-coding-rail-collapse]");
			if (process.env.IA_SHOTS && height === 44)
				await browser.screenshot(join(process.env.IA_SHOTS, "ia-collapsed-start.png"));
			const geometry = await browser.evaluate(`(()=>{
 const rail=document.querySelector('[data-coding-sidebar]');
 const rect=rail.getBoundingClientRect();
 const start=document.querySelector('[data-coding-start]').getBoundingClientRect();
 const toggle=rail.querySelector('[data-coding-compact-top] [data-coding-rail-collapse]').getBoundingClientRect();
 const spacer=rail.querySelector('[data-coding-title-row]').getBoundingClientRect();
 return [rect.top,start.top,rect.bottom===start.bottom,spacer.height,toggle.bottom>rect.bottom-50&&toggle.bottom<=rect.bottom];
 })()`);
			assert.deepEqual(geometry, [height, height, true, 0, true]);
		}
		await browser.click("[data-coding-rail-collapse]");
		await browser.settled("[data-coding-rail-actions] [data-coding-pi-mark]");
		assert.equal((await browser.box("[data-coding-sidebar]")).y, 0);
	} finally {
		await page.close(context);
	}
});

it("positions desktop and mobile host controls, keeps the phone footer clear of the list", async (t) => {
	const source = await copyFixture(t);
	const policy = await hostFixture(t);
	const page = await openPage(
		{
			plugins: process.env.IA_THEMES ? [source, policy, process.env.IA_THEMES] : [source, policy],
			viewport: DESKTOP,
			as: owner,
		},
		context,
	);
	try {
		const { browser } = page;
		const store = await thingsStore(page.server.host, context);
		for (let index = 0; index < 35; index++) {
			await store.makeWorkspace(
				{
					workspace: store.pi,
					kind: SessionWorkspace.name,
					name: `Research ${index}`,
					input: {},
					by: { kind: "plugin", plugin: ids.plugin("test.maker") },
				},
				context,
			);
		}
		const session = await store.makeWorkspace(
			{
				workspace: store.pi,
				kind: SessionWorkspace.name,
				name: "Hosted desktop",
				input: {},
				by: { kind: "plugin", plugin: ids.plugin("test.maker") },
			},
			context,
		);
		const selectTheme = async (choice: "eink" | "smeidu") => {
			await page.server.host.root(
				async (ctx) => {
					for (const [key, value] of [
						["smeidu.reframe.enabled", true],
						["smeidu.reframe.ui-theme", choice],
					] as const) {
						const setting = await ctx.get(MyPreferences, { key });
						await setting.set({ version: 1, value }, ctx);
					}
				},
				context,
				{ principal: page.as },
			);
		};
		if (process.env.IA_THEMES) await selectTheme("eink");
		await page.open(`/w/${store.pi}/${session}?app=pi.coding.app`);
		await browser.settled("[data-coding-places]");
		await browser.click("[data-coding-places] [data-coding-more]");
		await browser.click('[data-coding-action="pi.coding.pin"]');
		await browser.settled("[data-coding-pinned-item]");
		// Model the 44px Radius bar: its controls occupy the first 236 CSS pixels.
		await browser.settled("[data-coding-rail-actions] [data-coding-pi-mark]");
		await browser.evaluate(`(()=>{const root=document.documentElement.style;
 root.setProperty('--titlebar-area-x','236px');root.setProperty('--titlebar-area-y','0px');
 root.setProperty('--titlebar-area-height','44px');root.setProperty('--titlebar-area-width','calc(100vw - 236px)');})()`);
		for (const row of ["[data-coding-rail-actions]", "[data-coding-compact-top]"]) {
			await browser.settled(`${row} [data-coding-pi-mark]`);
			assert.equal(await browser.evaluate(`document.querySelector('${row} .ia-start a')===null`), true);
			await browser.settled(`${row} [data-coding-rail-collapse]`);
			await browser.settled(`${row} [data-coding-pi-settings]`);
			const metrics = await browser.evaluate(`(()=>{
 const bar=document.querySelector('${row}');
 const colors=new Set([...bar.querySelectorAll('button svg, a svg')].map(icon=>getComputedStyle(icon).color));
 const gear=bar.querySelector('[data-coding-pi-settings]').getBoundingClientRect();
 const toggle=bar.querySelector('[data-coding-rail-collapse]').getBoundingClientRect();
 const separate=bar.matches('[data-coding-compact-top]')?toggle.top>gear.bottom:toggle.left>gear.right&&gear.top===toggle.top;
 const mark=bar.querySelector('[data-coding-pi-mark] svg').getBoundingClientRect();
 const alignment=bar.matches('[data-coding-compact-top]')
   ? [...bar.querySelectorAll('button,a')].every(button=>{
     const r=button.getBoundingClientRect();
     return !r.width || Math.abs(mark.left+mark.width/2-r.left-r.width/2)<0.5;
   }) : mark.left===16;
 const reachable=[...bar.querySelectorAll('button')].every(b=>{const r=b.getBoundingClientRect();return b.contains(document.elementFromPoint(r.left+r.width/2,r.top+r.height/2))});
 return [!!document.querySelector('[data-ia-plugins],[data-ia-docked]'),colors.size,separate,toggle.bottom>innerHeight-50,alignment,reachable]})()`);
			if (process.env.IA_SHOTS)
				await browser.screenshot(
					join(process.env.IA_SHOTS, row.includes("compact") ? "host-compact.png" : "host-wide.png"),
				);
			assert.deepEqual(metrics, [false, 1, true, true, true, true]);
			if (row === "[data-coding-rail-actions]") {
				await browser.wait(`document.querySelector('[data-coding-rail-scroll]').scrollHeight>innerHeight`);
				const overflowing = "[data-coding-sidebar] [data-ia-list-frame][data-overflow-y-end]";
				await browser.settled(overflowing);
				await browser.evaluate("document.activeElement?.blur()");
				if (process.env.IA_SHOTS) await browser.screenshot(join(process.env.IA_SHOTS, "desktop-long-list.png"));
				const fade = await browser.evaluate(`(() => {
 const frame=document.querySelector('${overflowing}');
 const list=frame.querySelector('[data-coding-rail-scroll]');
 const toolbar=frame.querySelector('[data-coding-rail-actions]');
 const style=getComputedStyle(frame,'::after');
 const fadeEnd=frame.getBoundingClientRect().bottom-parseFloat(style.insetBlockEnd);
 return [style.backgroundImage.startsWith('linear-gradient'),
   Math.abs(fadeEnd-list.getBoundingClientRect().bottom)<1,
   fadeEnd<=toolbar.getBoundingClientRect().top+0.5];
 })()`);
				assert.deepEqual(fade, [true, true, true], "overflow fade ends above the pinned toolbar");
				const result = await browser.evaluate(`(()=>{
 const scroll=document.querySelector('[data-coding-rail-scroll]');
 const actions=document.querySelector('[data-coding-rail-actions]');
 const before=actions.getBoundingClientRect();
 scroll.scrollTop=scroll.scrollHeight;
 const after=actions.getBoundingClientRect();
 const last=document.querySelector('[data-coding-archive]').getBoundingClientRect();
 const clickable=[...actions.querySelectorAll('button')].every(b=>{const r=b.getBoundingClientRect();return b.contains(document.elementFromPoint(r.left+r.width/2,r.top+r.height/2))});
 return [scroll.scrollTop>0,before.top===after.top,after.bottom>innerHeight-30,last.bottom<=after.top,clickable];
 })()`);
				assert.deepEqual(result, [true, true, true, true, true]);
				await browser.wait(`!document.querySelector('${overflowing}')`);
			}
			await browser.click("[data-coding-rail-collapse]");
		}
		await browser.click("[data-coding-rail-actions] [data-coding-pi-settings]");
		await browser.settled("[data-coding-rail-actions] [data-coding-pi-settings=on]");
		await browser.wait(`!!document.querySelector('[data-chrome-plugins-row]')`);
		await browser.evaluate(`document.documentElement.style.setProperty('--titlebar-area-width','52px')`);
		await browser.click("[data-coding-rail-actions] [data-coding-pi-settings=on]");
		await browser.settled("[data-coding-rail-actions] [data-coding-pi-settings=off]");
		if (process.env.IA_THEMES) await selectTheme("smeidu");
		await browser.size(PHONE);
		await page.open(`/w/${store.pi}/${session}?app=pi.coding.app`);
		await browser.evaluate(`(()=>{const root=document.documentElement.style;
 for(const [key,value] of Object.entries({'titlebar-area-x':'114px','titlebar-area-y':'38px','titlebar-area-height':'48px','titlebar-area-width':'calc(100vw - 164px)','safe-area-inset-top':'86px','safe-area-inset-bottom':'24px','safe-area-inset-left':'0px','safe-area-inset-right':'0px'}))root.setProperty('--'+key,value);})()`);
		await browser.settled("[data-shared-phone-bar] [data-coding-rail-open]");
		await browser.settled("[data-shared-phone-bar] .ia-phone-title a");
		if (process.env.IA_THEMES) await browser.wait('document.documentElement.dataset.rfTheme==="smeidu"');
		if (process.env.IA_SHOTS) await browser.screenshot(join(process.env.IA_SHOTS, "ia-toolbar.png"));
		// The host supplies the actual switcher; its decorative segment must
		// follow the host bounds without taking clicks or moving the rail button.
		const checkPhoneGroup = async (button: string, homeLeft: number) => {
			const result = await browser.evaluate(`(()=>{
 const header=document.querySelector('[data-shared-phone-bar]');
 const rail=header.querySelector('${button}');
 const face=header.querySelector('.ia-device-face');
 const tools=header.querySelector('.ia-phone-title .ia-tools');
 const r=rail.getBoundingClientRect(), f=face.getBoundingClientRect(), t=tools.getBoundingClientRect();
 const hit=(x,y)=>rail.contains(document.elementFromPoint(x,y));
 const edges=[r.left+0.5,r.right-0.5].every(x=>[r.top+0.5,r.bottom-0.5].every(y=>hit(x,y)))&&!hit(r.right+0.5,r.top+24);
 const button=getComputedStyle(rail,'::before');
 const left=r.left+parseFloat(button.left), right=left+parseFloat(button.width);
 const top=r.top+parseFloat(button.marginTop);
 const icon=rail.querySelector('svg').getBoundingClientRect();
 const centered=Math.abs(icon.left+icon.width/2-(left+right)/2)<=0.5;
 const matching=[rail,face].every(el=>{
 const style=el===rail?button:getComputedStyle(el),group=getComputedStyle(tools);
 return style.backgroundColor===group.backgroundColor&&style.borderTopColor===group.borderTopColor;
 });
 return [r.left,r.width,r.height,left,right-left,f.left-right,f.right,t.left,t.height,
 top===t.top&&parseFloat(button.height)===t.height&&f.top===t.top&&f.bottom===t.bottom,matching,edges,centered,getComputedStyle(face).pointerEvents];
 })()`);
			assert.deepEqual(result, [
				0,
				46,
				48,
				// UI Themes 0.1.29+ widens the visible face without changing the host hit region.
				...(process.env.IA_THEMES ? [3, 38, 3] : [6, 36, 6]),
				homeLeft - 8,
				homeLeft - 8,
				38,
				true,
				true,
				true,
				true,
				"none",
			]);
		};
		await checkPhoneGroup("[data-coding-rail-open]", 114);
		await browser.evaluate(`document.documentElement.style.setProperty('--titlebar-area-x','118px')`);
		await checkPhoneGroup("[data-coding-rail-open]", 118);
		await browser.evaluate(`document.documentElement.style.setProperty('--titlebar-area-x','114px')`);
		await browser.evaluate(`(()=>{
 const controls=document.querySelector('[data-shared-phone-bar] .ia-phone-title');
 const buttons=[...controls.querySelectorAll('a,button')];
 if(buttons.length!==1||!buttons[0].matches('a'))throw new Error('Expected Home only');
 const rects=buttons.map(b=>b.getBoundingClientRect());
 window.iaMoved=false;
 const check=()=>{
 const copy=document.querySelector('[data-coding-drawer-kept] [data-ia-shared]');
 if(copy?.checkVisibility({opacityProperty:true,visibilityProperty:true}))window.iaMoved=true;
 buttons.forEach((b,i)=>{
 const box=b.getBoundingClientRect();
 if(!b.isConnected||box.x!==rects[i].x||box.y!==rects[i].y||!box.width||!b.checkVisibility({opacityProperty:true,visibilityProperty:true}))window.iaMoved=true;
 });if(!window.iaStopped)requestAnimationFrame(check)};check();
 })()`);
		await browser.click("[data-coding-rail-open]");
		await browser.settled("[data-coding-drawer]");
		if (process.env.IA_SHOTS) await browser.screenshot(join(process.env.IA_SHOTS, "ia-shared.png"));
		await browser.wait(
			`document.querySelector('[data-coding-drawer] [data-coding-rail-scroll]').scrollHeight>innerHeight`,
		);
		const mobile = await browser.evaluate(`(()=>{
 const drawer=document.querySelector('[data-coding-drawer]');
 const tools=drawer.querySelector('.ia-tools');
 const rect=tools.getBoundingClientRect();
 const list=drawer.querySelector('[data-coding-rail-scroll]');
 const footer=drawer.querySelector('[data-coding-rail-actions]');
 const gear=drawer.querySelector('[data-coding-pi-settings]');
 if(!gear||!footer.contains(gear)||drawer.querySelector('[data-ia-plugins]')||document.querySelector('[data-shared-phone-bar] [data-coding-pi-settings]'))throw new Error('Expected Settings in footer only');
 const start=footer.getBoundingClientRect();
 list.scrollTop=list.scrollHeight;
 const end=footer.getBoundingClientRect();
 const last=drawer.querySelector('[data-coding-archive]').getBoundingClientRect();
 const reachable=[...drawer.querySelectorAll('.ia-tools a,.ia-tools button,[data-coding-rail-actions] button,[data-coding-rail-actions] a')].every(control=>{
 const r=control.getBoundingClientRect();return control.contains(document.elementFromPoint(r.left+r.width/2,r.top+r.height/2));
 });
 return [rect.left,rect.top+rect.height/2,reachable,list.scrollTop>0,start.top===end.top,
 list.getBoundingClientRect().bottom<=end.top,last.bottom<=end.top,Math.round(innerHeight-end.bottom),
 end.bottom-gear.getBoundingClientRect().bottom>=24];
 })()`);
		assert.deepEqual(mobile, [106, 62, true, true, true, true, true, 1, true]);
		for (const name of ["more", "projects", "pinned"]) {
			const button = `[data-coding-drawer] [data-ia-group="${name}"]`;
			await browser.click(button);
			await browser.wait(`document.querySelector('${button}').getAttribute('aria-expanded')==='false'`);
			await browser.click(button);
			await browser.wait(`document.querySelector('${button}').getAttribute('aria-expanded')==='true'`);
		}
		const drawerGear = "[data-coding-drawer] [data-coding-rail-actions] [data-coding-pi-settings]";
		await browser.settled("[data-coding-drawer]");
		await browser.click(drawerGear);
		await browser.wait(`!!document.querySelector('[data-chrome-plugins-row]')`);
		await browser.wait(`!document.querySelector('[data-coding-drawer-kept]:not([hidden])')`);
		await browser.click("[data-coding-rail-open]");
		await browser.settled(`${drawerGear}[aria-pressed=true]`);
		await browser.settled("[data-coding-drawer]");
		await browser.click(drawerGear);
		await browser.wait(
			`location.pathname.includes('${session}')&&!document.querySelector('[data-coding-drawer-kept]:not([hidden])')`,
		);
		await browser.click("[data-coding-rail-open]");
		await browser.settled(`${drawerGear}[aria-pressed=false]`);
		await browser.settled("[data-coding-drawer]");
		assert.equal(await browser.evaluate("(()=>{window.iaStopped=true;return window.iaMoved})()"), false);
		const drawerInbox = "[data-coding-drawer] [data-coding-rail-actions] [data-coding-inbox-entry]";
		await browser.settled(drawerInbox);
		const checkDrawer = async () => {
			await browser.settled("[data-coding-drawer]");
			assert.deepEqual(
				await browser.evaluate(`(()=>{
 const bar=document.querySelector('[data-coding-drawer] [data-coding-rail-actions]');
 const rects=[...bar.querySelectorAll('button')].map(b=>b.getBoundingClientRect());
 const inbox=bar.querySelector('[data-coding-inbox-entry]').getBoundingClientRect();
 return [bar.querySelector('[data-coding-pi-mark] svg').getBoundingClientRect().left,rects.length,
 rects.every(r=>r.width>=44&&r.height>=44&&r.top===rects[0].top&&r.right<=bar.getBoundingClientRect().right),
 rects[3].left===inbox.left,!!bar.querySelector('[data-coding-inbox-badge]'),!!document.querySelector('[data-ia-mac-home]')];})()`),
				[16, 5, true, true, false, false],
			);
		};
		await checkDrawer();
		await browser.click(drawerInbox);
		await browser.settled("[data-coding-inbox]");
		await browser.wait(
			`location.pathname.includes('${session}')&&!document.querySelector('[data-coding-drawer-kept]:not([hidden])')`,
		);
		await browser.click("[data-coding-rail-open]");
		await browser.settled(`${drawerInbox}[aria-pressed=true]`);
		await browser.settled("[data-coding-drawer]");
		await browser.click("[data-coding-drawer] .ia-tools a");
		await browser.wait(`location.pathname==="/"&&!document.querySelector('[data-coding-drawer-kept]:not([hidden])')`);
		await browser.settled("[data-shared-phone-bar] [data-ia-return-rail]");
		await browser.click("[data-ia-return-rail]");
		await browser.settled(drawerGear);
		await browser.settled("[data-coding-drawer]");
		await browser.click(drawerGear);
		await browser.wait(`!!document.querySelector('[data-chrome-plugins-row]')`);
		await browser.click("[data-chrome-plugins-row]");
		await browser.wait(`new URL(location.href).searchParams.get('app')==='pi.chrome.plugins'`);
		await browser.settled("[data-ia-return-rail]");
		await browser.settled("[data-shared-phone-bar] .ia-phone-title a");
		await checkPhoneGroup("[data-ia-return-rail]", 114);
		await browser.click("[data-ia-return-rail]");
		await browser.settled(drawerGear);
		await checkDrawer();
		await browser.click(drawerInbox);
		await browser.settled("[data-coding-inbox]");
		await browser.wait(`!document.querySelector('[data-coding-drawer-kept]:not([hidden])')`);
		await browser.size({ ...PHONE, width: 320 });
		await browser.click("[data-coding-rail-open]");
		await browser.settled(drawerInbox);
		await checkDrawer();
		await browser.click(drawerInbox);
		await browser.wait(`!document.querySelector('[data-coding-drawer-kept]:not([hidden])')`);
	} finally {
		await page.close(context);
	}
});
