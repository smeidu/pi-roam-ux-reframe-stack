import { IconButton } from "@earendil-works/elanor-react";
import { CodingApp, messages as coding } from "@earendil-works/pi-roam/v1/coding";
import {
	DockToRightIcon,
	HomeIcon,
	homePath,
	InboxIcon,
	navigate,
	useLinkHref,
	useLinks,
	useMe,
	useMessages,
	usePageView,
	useRegistry,
} from "@earendil-works/pi-roam/v1/web";
import {
	HostPhoneRail,
	TitleBarItem,
	usePhoneNavigation,
	useSharedPhoneBar,
} from "@earendil-works/pi-roam/v1/web/chrome";
import { useDrawnPage, useRoute } from "@earendil-works/pi-roam/v1/web/kit";
import { useCallback, useLayoutEffect, useMemo, useState } from "react";
import { messages } from "./messages.ts";
import { sidebar } from "./plugin.ts";

// A page hold lives in the chrome across app changes, outside the drawer's
// animated subtree. This header is only for the shared phone bar.
export function PhoneNavigation() {
	return useSharedPhoneBar() ? <SharedHeader /> : null;
}
function SharedHeader() {
	// Radius reserves 32px for the rail and 8px before its device switcher.
	// Inset the decorative border only. The native switcher stays put.
	const deviceInset = 32 + 8 + 2;
	const railLeft = useRegistry(HostPhoneRail);
	// Wait for the resolved page. During a redirect the outgoing frame may
	// still own the shared rail slot and clear it when it unmounts.
	const page = useDrawnPage(usePageView());
	const inCoding = page.kind === "app" && page.app.id === CodingApp;
	const href = useLinkHref();
	const { t } = useMessages(messages);
	const [pending, setPending] = useState(false);
	const open = useCallback(() => {
		setPending(true);
		navigate(homePath([], CodingApp));
	}, []);
	// Other apps have no rail model. Switch to Coding and open its native rail
	// once its frame has mounted, without keeping a second project tree alive.
	useLayoutEffect(() => {
		if (!pending) return;
		const stop = () => setPending(false);
		const timer = window.setTimeout(stop, 5000);
		const header = document.querySelector("[data-shared-phone-bar]");
		let frame = 0;
		const ready = () => {
			const trigger = header?.querySelector<HTMLButtonElement>("[data-coding-rail-open]");
			if (!trigger || !inCoding) return;
			cancelAnimationFrame(frame);
			frame = requestAnimationFrame(() => {
				if (!trigger.isConnected) return;
				observer.disconnect();
				stop();
				trigger.click();
			});
		};
		// React can reuse our IconButton for Coding, changing just the attribute.
		const observer = new MutationObserver(ready);
		if (header)
			observer.observe(header, { childList: true, subtree: true, attributeFilter: ["data-coding-rail-open"] });
		ready();
		return () => {
			observer.disconnect();
			window.clearTimeout(timer);
			cancelAnimationFrame(frame);
		};
	}, [pending, inCoding]);
	return (
		<>
			{!inCoding && page.kind !== "loading" && <ReturnToRail open={open} />}
			<TitleBarItem id={sidebar.id("phone-tools")}>
				<div className="ia-phone-title">
					<div className="ia-tools">
						{railLeft != null && (
							<span
								aria-hidden="true"
								className="ia-device-face"
								style={{
									width: `calc(var(--titlebar-area-x) - ${railLeft + deviceInset}px - var(--ia-switcher-trim, 0px))`,
								}}
							/>
						)}
						<a className="ia-chip" title={t("home")} aria-label={t("home")} href={href(homePath([]))}>
							<HomeIcon />
						</a>
					</div>
				</div>
			</TitleBarItem>
		</>
	);
}
function ReturnToRail({ open }: { open: () => void }) {
	const label = useMessages(coding).t("openRail");
	const rail = useMemo(
		() => (
			<IconButton density="default" data-ia-return-rail="" aria-label={label} hierarchy="tertiary" onClick={open}>
				<DockToRightIcon />
			</IconButton>
		),
		[open, label],
	);
	usePhoneNavigation({ rail, row: null, notice: undefined });
	return null;
}

// Pi omits the rail model's Inbox when its shared phone menu owns the
// notification. Link to Coding's existing Inbox, without another data hold
// or badge. Preserve the current target (and therefore the session context).
export function PhoneInbox({ close }: { close: () => void }) {
	const me = useMe();
	const route = useRoute();
	const links = useLinks();
	const { t } = useMessages(coding);
	if (me?.kind !== "person" || (route.kind !== "target" && route.kind !== "home")) return null;
	const active = route.piece[0] === "~inbox";
	const open = () => {
		if (active) return close();
		if (route.kind === "home") navigate(homePath(["~inbox"], CodingApp));
		else links.open(route.target, { kind: "app", app: CodingApp, piece: ["~inbox"] });
	};
	return (
		<button
			type="button"
			className="ia-chip"
			data-coding-inbox-entry=""
			title={t("inbox")}
			aria-label={t("inbox")}
			aria-pressed={active}
			onClick={open}
		>
			<InboxIcon />
		</button>
	);
}
