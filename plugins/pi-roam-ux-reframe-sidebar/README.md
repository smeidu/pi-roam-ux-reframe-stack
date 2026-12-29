# UX-reframe · IA + Sidebar Usability

Keep New, Search and Inbox beside the Pi logo in a sticky footer while the project list scrolls above it. Home joins them in a standalone desktop browser; hosted desktops keep their existing Home button instead. Fold Pinned, Projects and More independently, or collapse the whole Pi Roam Coding sidebar to a strip of icons.

Part of the [UX-reframe plugin collection](https://github.com/search?q=user%3Asmeidu+topic%3Api-roam-ux-reframe&type=repositories). Works without a theme plugin.

| Default | smeidu’s choice | Compact |
| --- | --- | --- |
| ![Sidebar with one pinned session and two other sessions](docs/expanded.png) | ![Light paper sidebar with cream buttons](docs/ember.png) | ![Compact sidebar](docs/compact.png) |

## Install

In Pi Roam, open **Plugins → Add plugin** as the Pi owner, paste the Git source, review the plugin and apply:

```text
git:github.com/smeidu/pi-roam-ux-reframe-sidebar@main
```

To pin this release instead, use `git:github.com/smeidu/pi-roam-ux-reframe-sidebar@v0.1.9`. Install only one source. Open the **Coding** app. To restore the original sidebar, disable this plugin and apply.

## Using the sidebar

- **+** starts a session when available. The adjacent **⋯** opens Pi’s creation menu. Search and Inbox keep their original commands and permissions.
- **Plugins** (the shapes icon after Inbox) opens Pi’s plugin manager for owners. Like Pi’s own Plugins entry, it is not shown to other users.
- **Pinned** appears when you pin a session. **Projects** contains the native workspace tree, including loose sessions. **More** contains Archive and, when the optional Automation plugin contributes a nonempty list, Automations. Fold choices are saved per person and sidebar root on this device.
- The layers button beside **Projects** cycles through Pi’s Things visibility options. Click the sidebar button beside **Settings** to collapse or expand.
- On phones, the shared Radius header keeps **Sidebar**, **Home** and **Settings** available on Plugins and other views. Outside Coding, tapping Sidebar switches to Coding and opens its native drawer. Home and Settings stay in place as the drawer slides and sections fold. Without a shared header or enough space, they sit at the top of the open drawer. The footer reserves its own space at the bottom, including the phone’s safe area. Only the list scrolls.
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

MIT license.
