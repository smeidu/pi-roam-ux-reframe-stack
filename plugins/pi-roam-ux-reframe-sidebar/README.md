# UX-reframe · IA + Sidebar Usability

Keep New, Search, Inbox and Settings beside the Pi logo in a sticky footer while the project list scrolls above it. Home joins them in a standalone desktop browser; hosted desktops keep their existing Home button instead. Fold Pinned, Projects and More independently, or collapse the whole Pi Roam Coding sidebar to a strip of icons.

**[Pi Roam Reframed](https://roam-reframed.smeidu.com/)** · [Try the desktop and phone layouts](https://roam-reframed.smeidu.com/#sidebar) · [Install](#install)

Part of the [UX-reframe plugin collection](https://github.com/search?q=user%3Asmeidu+topic%3Api-roam-ux-reframe&type=repositories). Works without a theme plugin.

**Desktop · Radius** — Keep *East coast walks* pinned while folding Projects and More, or collapse the sidebar to an icon strip.

[![Expanded, folded and compact sidebars under the Radius header. Only Pinned is open in the middle view.](https://raw.githubusercontent.com/smeidu/pi-roam-ux-reframe-stack/ae58f97eccded09af3a0b77497f4b68fda66769c/docs/screenshots/sidebar-desktop.webp)][sidebar-desktop]

[sidebar-desktop]: https://raw.githubusercontent.com/smeidu/pi-roam-ux-reframe-stack/ae58f97eccded09af3a0b77497f4b68fda66769c/docs/screenshots/sidebar-desktop.webp

**Mobile · Radius** — The header stays in place when you open the drawer. Settings stays with the quick actions at the bottom.

[![A sample chat on a phone, then the open sidebar showing a pinned session, projects and quick actions below the same Radius header.](https://raw.githubusercontent.com/smeidu/pi-roam-ux-reframe-stack/ae58f97eccded09af3a0b77497f4b68fda66769c/docs/screenshots/sidebar-mobile.webp)][sidebar-mobile]

[sidebar-mobile]: https://raw.githubusercontent.com/smeidu/pi-roam-ux-reframe-stack/ae58f97eccded09af3a0b77497f4b68fda66769c/docs/screenshots/sidebar-mobile.webp

## Install

In Pi Roam, open **Plugins → Add plugin** as the Pi owner, paste the Git source, review the plugin and apply:

```text
git:github.com/smeidu/pi-roam-ux-reframe-sidebar@main
```

To pin this release instead, use `git:github.com/smeidu/pi-roam-ux-reframe-sidebar@v0.2.0`. Install only one source. Open the **Coding** app. To restore the original sidebar, disable this plugin and apply.

## Using the sidebar

- **+** starts a session when available. The adjacent **⋯** opens Pi’s creation menu. Search and Inbox keep their original commands and permissions.
- **Settings** opens Pi’s native settings. Owners can manage plugins under **Settings → This Pi → Plugins**.
- **Pinned** appears when you pin a session. **Projects** contains the native workspace tree, including loose sessions. **More** contains Archive and, when the optional Automation plugin contributes a nonempty list, Automations. Fold choices are saved per person and sidebar root on this device.
- The layers button beside **Projects** cycles through Pi’s Things visibility options. Click the sidebar button beside **Settings** to collapse or expand.
- On phones, open the drawer to find **Settings** in the fixed bottom row, above the safe area. Only the list scrolls. In the shared Radius header, **Sidebar** and **Home** stay in place as the drawer slides and sections fold. The sidebar button has a 46×48px touch target in the standard 48px phone header. Outside Coding, it switches to Coding and opens the drawer. Without a shared header or enough space, Home sits at the top of the drawer.
- On Mac and in desktop browsers, **Settings** and **Collapse sidebar** are separate buttons at the end of the footer. In compact mode they sit at the bottom of the icon column. The Radius header keeps its own Home and device controls.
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
