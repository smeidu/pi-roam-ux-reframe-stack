import { Sidebar } from "@earendil-works/elanor-react";
import { bool, contribute, defineFacet, Translations } from "@earendil-works/pi-roam/v1";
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
	useLinkHref,
	useMessages,
	usePageSlot,
	useRegistry,
} from "@earendil-works/pi-roam/v1/web";
import {
	HostKeepsSignIn,
	HostNeedsSeparateBar,
	TitleBarItem,
	useSharedPhoneBar,
	useTitleRow,
} from "@earendil-works/pi-roam/v1/web/chrome";
import {
	CodingRailSections,
	type RailFootModel,
	RailFootView,
	type RailModel,
} from "@earendil-works/pi-roam/v1/web/coding";
import { useLayoutEffect, useRef, useState } from "react";
import { messages } from "./messages.ts";
import { PhoneInbox, PhoneNavigation } from "./phone.tsx";
import { sidebar } from "./plugin.ts";
import "./sidebar.css";

const web = plugin("smeidu.reframe.sidebar");
const nativeHome = web.registry<boolean, boolean>("native-home", { version: 1 });
const openSlot = web.pageSlot<boolean>("open", {
	initial: true,
	stored: { version: 1, schema: bool() },
});
const groups = [
	{ name: "pinned", order: 9 },
	{ name: "projects", order: 49 },
	{ name: "more", order: 60 },
] as const;
export default defineFacet((host, self) => {
	self.contribute(Translations, messages.translations);
	pageHold(self, PhoneNavigation);
	// The native bridge publishes rectangles, not actions. Observe only its
	// v1 layout reports so a host that supplies Home never needs a second link.
	// Start before page mount to catch the initial hello; send nothing to the host.
	host.serve(nativeHome, { compose: (table) => table[0]?.value ?? false });
	contribute(host, sidebar.id("window-layout"), (bridge) => {
		const hasHome = bridge.writable(false);
		bridge.contribute(nativeHome, hasHome);
		bridge.open(
			async () => {
				let last = 0;
				function layout(event: Event) {
					if (!(event instanceof CustomEvent)) return;
					const msg = event.detail;
					if (
						msg?.version !== 1 ||
						(msg.kind !== "hello" && msg.kind !== "values") ||
						!Number.isSafeInteger(msg.sequence) ||
						msg.sequence <= last
					)
						return;
					const regions = msg.values?.regions;
					const bar = msg.values?.titlebarArea;
					if (!Array.isArray(regions) || regions.length > 16 || !bar) return;
					last = msg.sequence;
					// A region name does not guarantee a visible control. Only defer to
					// a real box in the reserved part of this row, not a placeholder
					// or old coordinates inside Pi's usable title-bar span.
					hasHome.set(
						regions.some((r) => {
							if (r?.id !== "home" && r?.id !== "pi-home") return false;
							const { x, y, width, height } = r;
							if (![x, y, width, height].every(Number.isFinite) || width <= 0 || height <= 0) return false;
							const right = x + width;
							return (
								x >= 0 &&
								right <= window.innerWidth + 1 &&
								y < bar.y + bar.height &&
								y + height > bar.y &&
								(right <= bar.x + 1 || x >= bar.x + bar.width - 1)
							);
						}),
					);
				}
				window.addEventListener("pi-host", layout);
				return layout;
			},
			(layout) => window.removeEventListener("pi-host", layout),
		);
	});
	pageHold(self, MacHome);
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

// Let Pi position the link inside the usable title bar, after the window
// controls. In a narrow window it can fold into the native overflow menu.
function MacHome() {
	const supplied = useRegistry(nativeHome);
	const separate = useRegistry(HostNeedsSeparateBar);
	const hosted = useRegistry(HostKeepsSignIn);
	const href = useLinkHref();
	const { t } = useMessages(messages);
	if (supplied || !separate || !hosted || !navigator.platform.startsWith("Mac")) return null;
	return (
		<TitleBarItem id={sidebar.id("mac-home")}>
			<a className="ia-chip" data-ia-mac-home="" title={t("home")} aria-label={t("home")} href={href(homePath([]))}>
				<HomeIcon />
			</a>
		</TitleBarItem>
	);
}

const next = { none: "content", content: "all", all: "none" } as const;
function Footer({ model }: { model: RailFootModel }) {
	const { frame, inbox, settings } = model;
	// Hosted desktops keep Home in the title bar, not in the footer.
	const hostHome = useRegistry(HostKeepsSignIn) === true && frame.kind === "sidebar";
	const hostRow = useTitleRow() !== null && hostHome;
	const phone = frame.kind === "drawer";
	const shared = useSharedPhoneBar() && phone;
	const compact = frame.kind === "sidebar" && frame.collapsed;
	const { t } = useMessages(messages);
	const href = useLinkHref();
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
	const toggle = t(compact ? "expand" : "collapse");
	const gear = settings && (
		<button
			type="button"
			className="ia-chip"
			data-coding-pi-settings={settings.pressed ? "on" : "off"}
			title={t("settings")}
			aria-label={t("settings")}
			aria-pressed={settings.pressed}
			onClick={settings.toggle}
		>
			<SettingsIcon />
		</button>
	);
	const endActions = (
		<>
			{mail ?? (shared && frame.kind === "drawer" && <PhoneInbox close={frame.close} />)}
			{gear}
			{frame.kind === "sidebar" && (
				<Sidebar.Trigger
					className="ia-chip"
					aria-expanded={!compact}
					aria-label={toggle}
					title={toggle}
					data-coding-rail-collapse=""
				>
					<DockToRightIcon />
				</Sidebar.Trigger>
			)}
		</>
	);
	return (
		<div
			ref={foot}
			data-ia-shared={shared ? "" : undefined}
			data-ia-inline={!phone && slots ? "" : undefined}
			className="ia-footer"
			data-ia-host-row={hostRow ? "" : undefined}
			data-coding-rail-foot=""
		>
			{slots ? createPortal(home, slots.start) : home}
			{slots ? createPortal(endActions, slots.end) : endActions}
			{phone && <div className="ia-tools">{homeLink}</div>}
		</div>
	);
}
