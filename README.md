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

**Updating an existing stack?** Check for updates in **Plugins**, review the changes and apply them to the existing source. [What’s new in v0.12.0](https://github.com/smeidu/pi-roam-ux-reframe-stack/releases/tag/v0.12.0)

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

[IA + Sidebar Usability 0.3.6 · Standalone install guide](https://github.com/smeidu/pi-roam-ux-reframe-sidebar#install)

**Desktop · Radius** — Look for the small Kanban icon beside **Overview**. Pin it alongside a session. Here, **Island field guide** and **East coast walks** stay visible when you fold **Projects** and **More**. Collapse the sidebar to an icon strip for more room.

[![Expanded, folded and compact Radius sidebars. The folded view keeps both the project Overview and the session pinned. Settings and the expand button sit at the bottom of the compact strip.](docs/screenshots/sidebar-desktop.webp?v=0110)](docs/screenshots/sidebar-desktop.webp?raw=true&v=0110)

**Mobile · Radius** — Open the drawer from the top left. Home stays in the header, while New, Search, Inbox and Settings stay at the bottom as you scroll. The notification count stays in the phone menu.

[![The same chat with the drawer closed and open. The Radius header stays in place above the pinned project, pinned session, folders and quick actions.](docs/screenshots/sidebar-mobile.webp?v=0110)](docs/screenshots/sidebar-mobile.webp?raw=true&v=0110)

**Mac app** — The circular Home button sits after the device selector, separate from the native Pi logo. It matches the title bar in light and dark modes, including Pineapple’s dark teal controls. On narrow windows, look in **⋯**. In a standalone desktop browser, Home sits in the sidebar footer instead.

### UI Themes

[0.1.34 · Standalone install guide](https://github.com/smeidu/pi-roam-ux-reframe-themes#install)

Compare **opinionated Elanor**’s teal Send button, **Straight Edge**’s Allo type and monochrome controls, the warm paper background in **Roundacotta**, and **Pineapple**’s pixel-art coast. All four themes share a compact composer, short model names and a **More** menu for answer actions. Elanor follows Pi’s appearance setting.

If you used **E-ink style** or **smeidu’s choice**, you’ll find them under **Straight Edge** and **Roundacotta**. Your selection carries over and follows your sign-in on this Pi.

<a href="docs/screenshots/ui-themes-motion.webp?raw=true&v=0110"><picture><source media="(prefers-reduced-motion: no-preference)" srcset="https://raw.githubusercontent.com/smeidu/pi-roam-ux-reframe-stack/v0.12.0/docs/screenshots/ui-themes-motion.webp"><img src="docs/screenshots/ui-themes.webp?v=0110" alt="The same coastal walk conversation and sample Usage meters in all four themes. A miniature pineapple beside the fourth label previews Pi’s working indicator."></picture></a>

**Pineapple** — [Hide the conversation](docs/screenshots/pineapple-hidden.webp?raw=true) with the eye button beside **Chat**. The composer stays visible, and sending a message brings the conversation back. The waterfall and swimming crab respect Reduce Motion.

**Straight Edge on Radius** — The charcoal machine header extends to the sidebar divider. A white active tab stands out against the graphite bar above the conversation.

[![Straight Edge in a hosted browser, with a charcoal Studio Mac header, a graphite tab bar and a white Chat tab.](docs/screenshots/eink-header.webp?v=0110)](docs/screenshots/eink-header.webp?raw=true&v=0110)

[Desktop and phone previews](plugins/pi-roam-ux-reframe-themes/README.md) · [New Chat in Roundacotta](plugins/pi-roam-ux-reframe-themes/docs/smeidu-new-chat.webp?raw=true)

### Overview

[0.13.0 · Standalone install guide](https://github.com/smeidu/pi-roam-ux-reframe-overview#install)

Open a project in Coding to explore **Briefing**, **Board** and **Update me**. Browsing and drafting don’t create a board. **The first time a project editor saves a task, pin, decision or check-in, Overview creates a shared board.** Board readers can see that work. If two editors save at once, the second is asked to review the board and retry.

Choose **[Add/Edit Pins](plugins/pi-roam-ux-reframe-overview/docs/pin-item.png?raw=true)** to manage the launcher above the tabs. Editors can pin up to 12 mini apps, documents, canvases or project files. **Pin a decision** and **Edit decision** are in the same menu. A decision doesn’t count toward the limit.

Tile icons are drawn locally from the name, item type and file extension. They don’t run apps or read file contents. Pins don’t grant access, but board readers can see the relative paths of pinned files.

**Briefing** shows review requests, agent drafts and team check-ins without calling a model. Switch to **Board** for Kanban or List View, or open a ticket in **Focus** to review it. Marking a draft reviewed doesn’t complete the ticket.

[![Field guide on desktop and phone. The launcher shows tiles for Hiking time, Pack list, Trail notes and waypoints.csv above Briefing, where a teammate’s review request and an agent draft need attention.](docs/screenshots/overview.webp?v=0110)](docs/screenshots/overview.webp?raw=true&v=0110)

**Pinned mini apps** open in tabs beside Overview on desktop and phone. Select the same tile to return to its open tab. Use **×** to close the tab without removing the pin.

[![Hiking time opens next to Overview on desktop, and the Pack list mini app opens in its own tab on a phone.](docs/screenshots/mini-tabs.webp?v=0120)](docs/screenshots/mini-tabs.webp?raw=true&v=0120)

[Kanban board](plugins/pi-roam-ux-reframe-overview/docs/board.png?raw=true) · [List on phone](plugins/pi-roam-ux-reframe-overview/docs/list-phone.png?raw=true) · [Focus](plugins/pi-roam-ux-reframe-overview/docs/focus.png?raw=true) · [Tasks, assignments and reviews](plugins/pi-roam-ux-reframe-overview/README.md#use-it)

Open the **Update me** tab for a private report, even without a shared board. If you have a board, **Project activity** shows its last 40 changes beside the report form on desktop and below it on phones. Open a linked ticket or choose **Mark all seen** to clear your own unread count.

[![Update me on desktop and phone, with the time range and model controls for a private report alongside the project activity list and linked tickets.](docs/screenshots/update-me.webp?v=0110)](docs/screenshots/update-me.webp?raw=true&v=0110)

The report defaults to the last 24 hours and your project’s default model when available. The time range doesn’t filter the activity list. Expand **Sources** to review excerpts from sessions you can read, exclude sessions or choose board activity only. Opening the form can start session workers but doesn’t call a model.

Only **Create report** sends the selected session names, reply excerpts, timestamps and board events to the model provider. Charges may apply. The private report replaces the form and isn’t posted to chat or the board. Expand citations to check the evidence. **← Update me** returns to the same settings without another model call.

[Report without a board](plugins/pi-roam-ux-reframe-overview/docs/update-phone.png?raw=true) · [Review sources](plugins/pi-roam-ux-reframe-overview/docs/sources-phone.png?raw=true) · [Example briefing](plugins/pi-roam-ux-reframe-overview/docs/summary-phone.png?raw=true) · [Permissions, sampling and costs](plugins/pi-roam-ux-reframe-overview/README.md#update-me)

**Personal shortcut:** Choose **⋯ → Pin to sidebar** on a project’s Overview row.

### Usage

[0.4.1 · Standalone install guide](https://github.com/smeidu/pi-roam-ux-reframe-usage#install)

Thin bars in the thread footer show how much of your Claude Pro/Max, OpenAI Codex, xAI Grok or Radius allowance you’ve **used**. Hover, focus or tap a meter for exact percentages and local reset times. OpenRouter shows your spending limit and available balance when authorized. With UI Themes enabled, open **⋯** beside the model controls to see the thread cost.

[![Sample readings: Codex has used 36% of its five-hour allowance and 68% for the week. OpenRouter has used 30% of its spending limit and has $43 left. Radius shows 42% used on Home.](docs/screenshots/usage.webp?v=0110)](docs/screenshots/usage.webp?raw=true&v=0110)

Threads share a reading per account. If refreshes fail, the last reading can stay visible for up to three hours, but never past its reset. Older readings show a timestamp in the details. Without a usable reading, the meter stays blank rather than showing zero.

**Usage is optional and owner-only.** Enabling it allows read-only quota checks against the accounts connected to this Pi. Claude, Codex and Grok use unofficial endpoints. Read the [provider and privacy notes](plugins/pi-roam-ux-reframe-usage/README.md#privacy-and-access) before enabling.

## Updates and removal

- Tested with **Pi Roam 1.12.0** and its standard built-in plugins. Other plugins replacing the same UI components can conflict.
- Follow `@main` for updates you can review in **Plugins**. For a fixed snapshot use `git:github.com/smeidu/pi-roam-ux-reframe-stack@v0.12.0` instead. The stack updates as one source, not automatically with each standalone repository.
- Turn individual plugins off in **Plugins** and apply. To remove all four, remove the stack source.

## How the stack is built

The root [package.json](package.json) declares `chord.plugins: ["plugins/*"]`. Each folder is a complete snapshot of its standalone repository, not a submodule. No separate clone or npm install is needed. The standalone READMEs describe **alternative** installations, not additional steps.

[sources.lock](sources.lock) records the exact public commits. Run `sh tools/verify.sh` from a clean checkout with Git and Pi Roam on your PATH to compare each tree to its published commit and check the plugin package. The original licenses and notices, including the bundled font licenses, remain with each plugin.

## Feedback

Which part of Pi Roam would you change next? Send me feedback on [X (@smeidu)](https://x.com/smeidu) or by email at [markus@smeidu.com](mailto:markus@smeidu.com).

— Markus Schmeiduch

## License

UX work: [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) · Plugin code: [MIT](LICENSE)

CC BY 4.0 covers my UX research and design work on [Pi Roam Reframed](https://roam-reframed.smeidu.com/). The artwork shipped with the plugins is also available under MIT. [Allo](plugins/pi-roam-ux-reframe-themes/fonts/Allo-OFL.txt), [Roboto](plugins/pi-roam-ux-reframe-themes/fonts/Roboto-OFL.txt), [Roboto Mono](plugins/pi-roam-ux-reframe-themes/fonts/RobotoMono-OFL.txt) and [Space Grotesk](plugins/pi-roam-ux-reframe-themes/fonts/SpaceGrotesk-OFL.txt) remain under the SIL Open Font License 1.1.
