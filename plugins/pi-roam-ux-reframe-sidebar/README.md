# UX-reframe · IA + Sidebar Usability

Keep New, Search and Inbox beside the Pi logo in a sticky footer while the project list scrolls above it. Home joins them in a standalone desktop browser; hosted desktops keep their existing Home button instead. Fold Pinned, Projects and More independently, or collapse the whole Pi Roam Coding sidebar to a strip of icons.

**[Pi Roam Reframed](https://roam-reframed.smeidu.com/)** · [Try the desktop and phone layouts](https://roam-reframed.smeidu.com/#sidebar) · [Install](#install)

Part of the [UX-reframe plugin collection](https://github.com/search?q=user%3Asmeidu+topic%3Api-roam-ux-reframe&type=repositories). Works without a theme plugin.

**Desktop · Radius** — Keep *East coast walks* pinned while folding Projects and More, or collapse the sidebar to an icon strip.

[![Expanded, folded and compact sidebars under the Radius header. Only Pinned is open in the middle view.](https://raw.githubusercontent.com/smeidu/pi-roam-ux-reframe-stack/2fea9a2332c57e5af551eac1bec1e63c71861bdc/docs/screenshots/sidebar-desktop.webp)][sidebar-desktop]

[sidebar-desktop]: https://raw.githubusercontent.com/smeidu/pi-roam-ux-reframe-stack/2fea9a2332c57e5af551eac1bec1e63c71861bdc/docs/screenshots/sidebar-desktop.webp

**Mobile · Radius** — The header stays in place when you open the drawer. Quick actions stay at the bottom.

[![A sample chat on a phone, then the open sidebar showing a pinned session, projects and quick actions below the same Radius header.](https://raw.githubusercontent.com/smeidu/pi-roam-ux-reframe-stack/2fea9a2332c57e5af551eac1bec1e63c71861bdc/docs/screenshots/sidebar-mobile.webp)][sidebar-mobile]

[sidebar-mobile]: https://raw.githubusercontent.com/smeidu/pi-roam-ux-reframe-stack/2fea9a2332c57e5af551eac1bec1e63c71861bdc/docs/screenshots/sidebar-mobile.webp

## Install

In Pi Roam, open **Plugins → Add plugin** as the Pi owner, paste the Git source, review the plugin and apply:

```text
git:github.com/smeidu/pi-roam-ux-reframe-sidebar@main
```

To pin this release instead, use `git:github.com/smeidu/pi-roam-ux-reframe-sidebar@v0.1.17`. Install only one source. Open the **Coding** app. To restore the original sidebar, disable this plugin and apply.

## Using the sidebar

- **+** starts a session when available. The adjacent **⋯** opens Pi’s creation menu. Search and Inbox keep their original commands and permissions.
- **Plugins** (the shapes icon after Inbox) opens Pi’s plugin manager for owners. The native macOS sidebar omits this shortcut so New, Search, Inbox, Settings and the sidebar toggle fit on one line. Owners can still open **Settings → This Pi → Plugins**.
- **Pinned** appears when you pin a session. **Projects** contains the native workspace tree, including loose sessions. **More** contains Archive and, when the optional Automation plugin contributes a nonempty list, Automations. Fold choices are saved per person and sidebar root on this device.
- The layers button beside **Projects** cycles through Pi’s Things visibility options. Click the sidebar button beside **Settings** to collapse or expand.
- On phones, the shared Radius header keeps **Sidebar**, **Home** and **Settings** available on Plugins and other views. Sidebar has a separate rounded button with a 46×48px touch target in the standard 48px phone header. The device switcher shares a visual group with Home and Settings, while Radius still handles device selection. Outside Coding, tapping Sidebar switches to Coding and opens its native drawer. Home and Settings stay in place as the drawer slides and sections fold. Without a shared header or enough space, they sit at the top of the open drawer. The footer reserves its own space at the bottom, including the phone’s safe area. Only the list scrolls.
- In the Radius desktop shell, the expanded footer aligns Pi with Radius at the top. In compact mode, Pi is centered above the action buttons. **Settings** and the sidebar button use the shared title row immediately after Home. The group outline extends behind the host’s Home position without intercepting clicks. Settings and the toggle stay there when the sidebar collapses. If there is not enough room or no shared host row, they use the footer.
- With [UI Themes](https://github.com/smeidu/pi-roam-ux-reframe-themes) set to **smeidu’s choice**, the sidebar and phone drawer follow the theme’s warm ivory background (UI Themes 0.1.4 or later). Otherwise the sidebar follows Pi’s theme.

## Compatibility

Tested with Pi Roam 1.12.0. English and German labels. The host app owns the Radius logo, machine selector and its own Home button. The [host bridge](https://github.com/earendil-works/pi/blob/main/apps/roam/plugins/host-bridge/spec/README.md) reports where these controls are, but cannot move them into the sidebar. Some hosts also put Inbox in their phone menu.

This plugin contributes section headings to `CodingRailSections` and replaces `RailFootView`. A page hold provides the shared mobile header controls. The plugin uses Pi’s existing toolbar and section attributes for layout. Avoid enabling a second footer replacement. Changes to Pi’s markup may require an update. No extra server, analytics, credentials or external requests.

## Development

Use Node.js 26.15.1 or later and a Chromium browser supported by Pi Roam’s test harness.

```sh
npm ci
npm run check
npm test
```

Tests use an isolated Pi with sample sessions. Optionally point `IA_THEMES` at a local copy of UI Themes 0.1.4 to exercise the paper palette. Set `IA_SHOTS` to an existing directory to save browser screenshots.

## Feedback

What works well for you, and what gets in the way? Send me feedback on [X (@smeidu)](https://x.com/smeidu) or by email at [markus@smeidu.com](mailto:markus@smeidu.com).

— Markus Schmeiduch

## License

UX work: [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) · Plugin code: [MIT](LICENSE)

CC BY 4.0 covers my UX research and design work on [Pi Roam Reframed](https://roam-reframed.smeidu.com/).
