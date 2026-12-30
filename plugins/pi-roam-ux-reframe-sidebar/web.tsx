import { Sidebar } from "@earendil-works/elanor-react";
import { bool, defineFacet, Translations } from "@earendil-works/pi-roam/v1";
import {
	Components,
	componentOf,
	createPortal,
	DockToRightIcon,
	HomeIcon,
	homePath,
	InboxIcon,
	KeyboardArrowDownIcon,
	LayersIcon,
	PiMark,
	pageHold,
	plugin,
	SettingsIcon,
	ShapesIcon,
	useLinkHref,
	useMe,
	useMessages,
	usePageSlot,
	useRegistry,
} from "@earendil-works/pi-roam/v1/web";
import {
	messages as chrome,
	HostKeepsSignIn,
	HostNeedsSeparateBar,
	PluginsApp,
	useSharedPhoneBar,
	useTitleRow,
	useTitleRowRegion,
} from "@earendil-works/pi-roam/v1/web/chrome";
import {
	CodingRailSections,
	type RailFootModel,
	RailFootView,
	type RailModel,
} from "@earendil-works/pi-roam/v1/web/coding";
import { useLayoutEffect, useRef, useState } from "react";
import { messages } from "./messages.ts";
import { PhoneNavigation, usePhoneSettings } from "./phone.tsx";
import { sidebar } from "./plugin.ts";
import "./sidebar.css";

const openSlot = plugin("smeidu.reframe.sidebar").pageSlot<boolean>("open", {
	initial: true,
	stored: { version: 1, schema: bool() },
});
const groups = [
	{ name: "pinned", order: 9 },
	{ name: "projects", order: 49 },
	{ name: "more", order: 60 },
] as const;
export default defineFacet((_host, self) => {
	self.contribute(Translations, messages.translations);
	pageHold(self, PhoneNavigation);
	self.contribute(
		CodingRailSections,
		groups.map(({ name, order }) => ({
			slot: "body" as const,
			part: sidebar.id(name),
			order,
			component: function Heading({ root, model }: { root: string; model: RailModel }) {
				const [open, setOpen] = usePageSlot(openSlot, `${root}:${name}`);
				const { t } = useMessages(messages);
				return (
					<div className="ia-heading">
						<h3>
							<button type="button" data-ia-group={name} aria-expanded={open} onClick={() => setOpen(!open)}>
								{t(name)}
								<KeyboardArrowDownIcon />
							</button>
						</h3>
						{name === "projects" && (
							<button
								type="button"
								data-coding-things-switch={model.thingsShown}
								title={t(model.thingsShown)}
								aria-label={t(model.thingsShown)}
								onClick={() => model.showThings(next[model.thingsShown])}
							>
								<LayersIcon />
							</button>
						)}
					</div>
				);
			},
		})),
	);
	self.contribute(Components, [componentOf(RailFootView, Footer, { replaces: true })]);
});

const next = { none: "content", content: "all", all: "none" } as const;
// The Radius shell reports the usable origin *after* its own Home button.
// Never reposition host controls. Reserve our box so the tabs start after it.
function useHostTools(hosted: boolean) {
	const row = useTitleRow();
	const [element, setElement] = useState<HTMLDivElement | null>(null);
	const [dock, setDock] = useState(false);
	useLayoutEffect(() => {
		if (!hosted || !row || !element) {
			setDock(false);
			return;
		}
		const frame = element.closest("[data-frame]");
		const measure = () => {
			const bar = frame?.querySelector('[data-top-bar="row"]');
			if (!bar) {
				setDock(false);
				return;
			}
			const { left, right, height } = bar.getBoundingClientRect();
			let edge = right;
			for (const slot of bar.querySelectorAll("[data-title-bar-slot]")) {
				const box = slot.getBoundingClientRect();
				if (box.width > 0) edge = Math.min(edge, box.left);
			}
			// Allow for two 28px buttons, their border and some room before the next item.
			setDock(left > 0 && height >= 32 && edge - left >= 66);
		};
		measure();
		return row.watch(measure);
	}, [hosted, row, element]);
	useTitleRowRegion(dock ? element : null);
	return { setElement, dock, hostRow: hosted && row !== null };
}
function Footer({ model }: { model: RailFootModel }) {
	const { frame, inbox, settings } = model;
	// Desktop hosts already supply Home beside their machine switcher.
	const hostHome = useRegistry(HostKeepsSignIn) === true && frame.kind === "sidebar";
	// Only native apps reserve a separate bar. A Radius or browser tab on
	// the same Mac keeps its existing Plugins shortcut and title-row layout.
	const separate = useRegistry(HostNeedsSeparateBar) === true;
	const macApp = hostHome && separate && navigator.platform.startsWith("Mac");
	const { setElement, dock, hostRow } = useHostTools(hostHome && !macApp);
	const phone = frame.kind === "drawer";
	const shared = useSharedPhoneBar() && phone;
	usePhoneSettings(shared ? settings : undefined);
	const compact = frame.kind === "sidebar" && frame.collapsed;
	const { t } = useMessages(messages);
	const href = useLinkHref();
	const me = useMe();
	const pluginsLabel = useMessages(chrome).t("plugins");
	const foot = useRef<HTMLDivElement>(null);
	const [slots, setSlots] = useState<{ start: HTMLElement; end: HTMLElement }>();
	const createLabel = t("create");
	// Pi owns New, Search, their menus and the compact toolbar. Mount only our own
	// portal targets around them, leaving React's nodes and event handlers in place.
	useLayoutEffect(() => {
		const area = foot.current?.closest<HTMLElement>("[data-coding-sidebar],[data-coding-drawer-kept]");
		const bar = area?.querySelector(compact ? "[data-coding-compact-top]" : "[data-coding-rail-actions]");
		if (!bar) {
			setSlots(undefined);
			return;
		}
		// Reserve the actual toolbar height, including any wrapped plugin actions.
		const listFrame = phone ? area : compact ? null : bar.closest("[data-coding-rail-scroll]")?.parentElement;
		const resize = new ResizeObserver(() => {
			if (listFrame) listFrame.style.setProperty("--ia-actions-height", `${bar.getBoundingClientRect().height}px`);
		});
		if (listFrame) {
			listFrame.setAttribute("data-ia-list-frame", "");
			resize.observe(bar);
		}
		const start = document.createElement("span"),
			end = document.createElement("span");
		start.className = "ia-start";
		end.className = "ia-end";
		bar.prepend(start);
		bar.append(end);
		let titled: HTMLElement | null = null;
		const sync = () => {
			if (bar.firstElementChild !== start) bar.prepend(start);
			if (bar.lastElementChild !== end) bar.append(end);
			const add = bar.querySelector<HTMLElement>("[data-coding-new]:not([title])");
			if (add && !compact) {
				titled = add;
				add.title = createLabel;
			}
		};
		sync();
		const observer = new MutationObserver(sync);
		observer.observe(bar, { childList: true, subtree: true });
		setSlots({ start, end });
		return () => {
			observer.disconnect();
			resize.disconnect();
			listFrame?.removeAttribute("data-ia-list-frame");
			listFrame?.style.removeProperty("--ia-actions-height");
			if (titled?.title === createLabel) titled.removeAttribute("title");
			start.remove();
			end.remove();
		};
	}, [compact, createLabel, phone]);
	const homeLink = (
		<a className="ia-chip" title={t("home")} aria-label={t("home")} href={href(homePath([]))}>
			<HomeIcon />
		</a>
	);
	const home = (
		<>
			<span data-coding-pi-mark="">
				<PiMark size={24} />
			</span>
			{!phone && !hostHome && homeLink}
		</>
	);
	const mail = inbox && (
		<button
			type="button"
			className="ia-chip"
			data-coding-inbox-entry=""
			title={inbox.tip}
			aria-label={inbox.label}
			aria-pressed={inbox.pressed}
			onClick={inbox.toggle}
		>
			<InboxIcon />
			{inbox.waiting && <span data-coding-inbox-badge="" />}
		</button>
	);
	const endActions = (
		<>
			{mail}
			{!macApp && me?.kind === "person" && me.owner && (
				<a
					className="ia-chip"
					data-ia-plugins=""
					title={pluginsLabel}
					aria-label={pluginsLabel}
					href={href(homePath([], PluginsApp))}
				>
					<ShapesIcon />
				</a>
			)}
		</>
	);
	const toggle = t(compact ? "expand" : "collapse");
	const gear = settings && (
		<button
			type="button"
			data-coding-pi-settings={settings.pressed ? "on" : "off"}
			title={t("settings")}
			aria-label={t("settings")}
			aria-pressed={settings.pressed}
			onClick={settings.toggle}
		>
			<SettingsIcon />
		</button>
	);
	const inline = macApp && !compact && slots !== undefined;
	const tools = (
		<div ref={setElement} className="ia-tools" data-ia-docked={dock ? "" : undefined}>
			{phone && homeLink}
			{gear}
			{frame.kind === "sidebar" && (
				<Sidebar.Trigger aria-expanded={!compact} aria-label={toggle} title={toggle} data-coding-rail-collapse="">
					<DockToRightIcon />
				</Sidebar.Trigger>
			)}
		</div>
	);
	return (
		<div
			ref={foot}
			data-ia-shared={shared ? "" : undefined}
			data-ia-inline={inline ? "" : undefined}
			className="ia-footer"
			data-ia-host-row={hostRow ? "" : undefined}
			data-coding-rail-foot=""
		>
			{slots ? createPortal(home, slots.start) : home}
			{slots ? createPortal(endActions, slots.end) : endActions}
			{inline ? createPortal(tools, slots.end) : tools}
		</div>
	);
}
