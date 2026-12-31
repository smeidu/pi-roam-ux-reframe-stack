# Pi Roam · UX-reframe Stack

Four plugins for [Pi Roam](https://docs.earendil.com/pi/latest/roam), installed from one Git source. Find your sessions in the sidebar, choose a theme, catch up on a project and check subscription usage without leaving a thread.

**[Pi Roam Reframed](https://roam-reframed.smeidu.com/)** · [Installation guide](https://roam-reframed.smeidu.com/#install) · [Screenshots & individual plugins](#whats-included)

## Install all four

1. As a **Pi owner**, open **Plugins → Add plugin**. Paste this source:

   ```text
   git:github.com/smeidu/pi-roam-ux-reframe-stack@main
   ```

2. Review **IA + Sidebar Usability**, **UI Themes**, **Overview** and **Usage**, then install and apply. Plugins can access your Pi’s data. Only install sources you trust.
3. Open **Coding** for the sidebar and click a project name for Overview. In **Your settings → Preferences → Appearance**, turn on **UX-reframe · UI Themes** and, if wanted, **UX-reframe · Usage**. Both switches start off. Usage is for Pi owners only.

**Updating an existing stack?** Check for updates in **Plugins**, review the changes and apply them to the existing source. [What’s new in v0.7.0](https://github.com/smeidu/pi-roam-ux-reframe-stack/releases/tag/v0.7.0)

**Already installed one of these separately?** Don’t add a second copy of the same plugin. Keep your individual sources, or remove those sources in Plugins before installing the stack. Pi retains plugin data when a source is removed. The stack uses the same plugin IDs. On a shared Pi, check with teammates before switching.

### Terminal alternative

With Pi Roam running, use this **instead of** the steps to add a source above:

```sh
pi-roam plugin install git:github.com/smeidu/pi-roam-ux-reframe-stack@main
```

## What’s included

[Sidebar](#sidebar) · [UI Themes](#ui-themes) · [Overview](#overview) · [Usage](#usage)

*Select a screenshot to enlarge it. Projects and account readings are fictional.*

### Sidebar

[IA + Sidebar Usability 0.3.4 · Standalone install guide](https://github.com/smeidu/pi-roam-ux-reframe-sidebar#install)

**Desktop · Radius** — Pin a project’s Overview alongside a session. Here, **Island field guide** and **East coast walks** stay visible when you fold **Projects** and **More**. Collapse the sidebar to an icon strip for more room.

[![Expanded, folded and compact Radius sidebars. The folded view keeps both the project Overview and the session pinned. Settings and the expand button sit at the bottom of the compact strip.](docs/screenshots/sidebar-desktop.webp?v=070)](docs/screenshots/sidebar-desktop.webp?raw=true&v=070)

**Mobile · Radius** — Open the drawer from the top left. Home stays in the header, while New, Search, Inbox and Settings stay at the bottom as you scroll. The notification count stays in the phone menu.

[![The same chat with the drawer closed and open. The Radius header stays in place above the pinned project, pinned session, folders and quick actions.](docs/screenshots/sidebar-mobile.webp?v=070)](docs/screenshots/sidebar-mobile.webp?raw=true&v=070)

**Mac app** — The circular Home button sits after the device selector, separate from the native Pi logo. On narrow windows, look in **⋯**. In a standalone desktop browser, Home sits in the sidebar footer instead.

### UI Themes

[0.1.24 · Standalone install guide](https://github.com/smeidu/pi-roam-ux-reframe-themes#install)

Compare **opinionated Elanor**’s teal Send button, **E-ink style**’s Allo type and grayscale meters, the warm paper background in **smeidu’s choice**, and **Pineapple**’s pixel-art coast. Your choice follows your sign-in on this Pi without changing anyone else’s view.

<a href="docs/screenshots/ui-themes-motion.webp?raw=true&v=070"><picture><source media="(prefers-reduced-motion: no-preference)" srcset="https://raw.githubusercontent.com/smeidu/pi-roam-ux-reframe-themes/f401f92f38a68e6a1cbe9a3ca303444ddda7a228/docs/ui-themes-motion.webp"><img src="docs/screenshots/ui-themes.webp?v=070" alt="The same coastal walk conversation and sample Usage meters in all four themes. A miniature pineapple beside the fourth label previews Pi’s working indicator."></picture></a>

[Desktop and phone previews](plugins/pi-roam-ux-reframe-themes/README.md) · [New Chat in smeidu’s choice](plugins/pi-roam-ux-reframe-themes/docs/smeidu-new-chat.webp?raw=true)

### Overview

[0.7.0 · Standalone install guide](https://github.com/smeidu/pi-roam-ux-reframe-overview#install)

**Personal shortcuts:** Open **⋯** on a project’s Overview row and choose **Pin to sidebar**. Your shortcut works even when the project is folded. It doesn’t create a board or change anyone else’s sidebar.

**Shared shortcuts:** On a board, use **Pin item** to keep up to 12 mini apps, Markdown documents, canvases or project files above the pinned decision. Pins don’t grant access. Board readers can see the relative paths of pinned files.

[![Field guide on desktop and phone, with Hiking time, Pack list, Trail notes and waypoints.csv pinned above a decision, the ticket composer and the board.](docs/screenshots/overview.webp?v=070)](docs/screenshots/overview.webp?raw=true&v=070)

Assign a ticket to a person or a project session. Assigning a session doesn’t send it a message until you start it. **Needs you** collects questions and drafts for review. A reply doesn’t move a ticket to Done. [Workflow, permissions and costs](plugins/pi-roam-ux-reframe-overview/README.md#use-it)

### Usage

[0.4.0 · Standalone install guide](https://github.com/smeidu/pi-roam-ux-reframe-usage#install)

Check the percentage **used** for Claude Pro/Max, OpenAI Codex, xAI Grok or Radius. OpenRouter keeps the thread cost visible alongside your spending limit and available balance when authorized. Hover, focus or tap a meter for details.

[![Sample readings: Codex has used 36% of its five-hour allowance and 68% for the week. OpenRouter has used 30% of its spending limit and has $43 left. Radius shows 42% used on Home.](docs/screenshots/usage.webp?v=070)](docs/screenshots/usage.webp?raw=true&v=070)

Threads share a reading per account. If refreshes fail, the last reading can stay visible for up to three hours, but never past its reset. Older readings show a timestamp in the details. Without a usable reading, the meter stays blank rather than showing zero.

**Usage is optional and owner-only.** Enabling it allows read-only quota checks against the accounts connected to this Pi. Claude, Codex and Grok use unofficial endpoints. Read the [provider and privacy notes](plugins/pi-roam-ux-reframe-usage/README.md#privacy-and-access) before enabling.

## Updates and removal

- Tested with **Pi Roam 1.12.0** and its standard built-in plugins. Other plugins replacing the same UI components can conflict.
- Follow `@main` for updates you can review in **Plugins**. For a fixed snapshot use `git:github.com/smeidu/pi-roam-ux-reframe-stack@v0.7.0` instead. The stack updates as one source, not automatically with each standalone repository.
- Turn individual plugins off in **Plugins** and apply. To remove all four, remove the stack source.

## How the stack is built

The root [package.json](package.json) declares `chord.plugins: ["plugins/*"]`. Each folder is a complete snapshot of its standalone repository, not a submodule. No separate clone or npm install is needed. The standalone READMEs describe **alternative** installations, not additional steps.

[sources.lock](sources.lock) records the exact public commits. Run `sh tools/verify.sh` from a clean checkout with Git and Pi Roam on your PATH to compare each tree to its published commit and check the plugin package. The original licenses and notices, including the bundled font licenses, remain with each plugin.

## Feedback

Which part of Pi Roam would you change next? Send me feedback on [X (@smeidu)](https://x.com/smeidu) or by email at [markus@smeidu.com](mailto:markus@smeidu.com).

— Markus Schmeiduch

## License

UX work: [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) · Plugin code: [MIT](LICENSE)

CC BY 4.0 covers my UX research and design work on [Pi Roam Reframed](https://roam-reframed.smeidu.com/). The artwork shipped with the plugins is also available under MIT. [Allo](plugins/pi-roam-ux-reframe-themes/fonts/Allo-OFL.txt), [Roboto](plugins/pi-roam-ux-reframe-themes/fonts/Roboto-OFL.txt) and [Roboto Mono](plugins/pi-roam-ux-reframe-themes/fonts/RobotoMono-OFL.txt) remain under the SIL Open Font License 1.1.
