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

**Updating an existing Stack?** Check for updates in **Plugins**, review the changes and apply to the existing source. In Overview, previous Review cards now appear in Doing. Existing tickets and drafts are retained.

**Already installed one of these separately?** Don’t add a second copy of the same plugin. Keep your individual sources, or remove those sources in Plugins before installing the stack. Pi retains plugin data when a source is removed. The stack uses the same plugin IDs. On a shared Pi, check with teammates before switching.

### Terminal alternative

With Pi Roam running, use this **instead of** the steps to add a source above:

```sh
pi-roam plugin install git:github.com/smeidu/pi-roam-ux-reframe-stack@main
```

## What’s included

[Sidebar](#sidebar) · [UI Themes](#ui-themes) · [Overview](#overview) · [Usage](#usage)

*Select a screenshot to enlarge it. Sidebar and Usage use the opinionated Elanor theme. The projects and usage figures are examples from a test Pi.*

### Sidebar

[IA + Sidebar Usability 0.3.1 · Standalone install guide](https://github.com/smeidu/pi-roam-ux-reframe-sidebar#install)

**Desktop · Radius** — Keep **East coast walks** pinned while you fold **Projects** and **More**, or collapse the sidebar to an icon strip. Settings and the sidebar toggle are separate footer buttons on desktop browsers and Mac. On Mac, look for the circular Home button after the device selector in the title bar. Owners can open Plugins from Settings → This Pi.

[![Three sidebars under the Radius header: expanded, folded with only Pinned open, and compact with New, Search, Inbox, Settings and the sidebar toggle visible.](docs/screenshots/sidebar-desktop.webp?v=9)](docs/screenshots/sidebar-desktop.webp?raw=true&v=9)

**Mobile · Radius** — Tap the sidebar button at the top left to open the drawer. Home stays in the header. Inbox and Settings stay beside Search at the bottom of the drawer, with 44×44px touch targets. The phone menu keeps the notification count.

[![The same phone with the sidebar closed and open. The Radius header stays in place above the chat and the drawer with pinned sessions, projects and quick actions.](docs/screenshots/sidebar-mobile.webp?v=9)](docs/screenshots/sidebar-mobile.webp?raw=true&v=9)

### UI Themes

[0.1.14 · Standalone install guide](https://github.com/smeidu/pi-roam-ux-reframe-themes#install)

Compare the same conversation in **opinionated Elanor**, **E-ink**, **smeidu’s choice** and **Pineapple**. Your choice follows your sign-in on this Pi without changing anyone else’s view.

<a href="docs/screenshots/ui-themes-motion.webp?raw=true"><picture><source media="(prefers-reduced-motion: no-preference)" srcset="https://raw.githubusercontent.com/smeidu/pi-roam-ux-reframe-stack/main/docs/screenshots/ui-themes-motion.webp"><img src="docs/screenshots/ui-themes.webp" alt="The same coastal walk chat in Elanor, E-ink, smeidu’s choice and Pineapple. A miniature pineapple beside the fourth label previews Pi’s working indicator."></picture></a>

### Overview

[0.5.3 · Standalone install guide](https://github.com/smeidu/pi-roam-ux-reframe-overview#install)

Open a Coding project, pin a decision and assign a ticket to a person or a project session. Assigning a session does not send anything until you start it. **Needs you** brings questions and drafts back to the board. A reply does not move the ticket to Done. [Workflow, permissions and costs](plugins/pi-roam-ux-reframe-overview/README.md#use-it)

[![A desktop board with a pinned decision and a draft needing review, alongside a phone view with a ticket ready to assign.](plugins/pi-roam-ux-reframe-overview/docs/board-and-phone.webp)](plugins/pi-roam-ux-reframe-overview/docs/board-and-phone.webp?raw=true)

### Usage

[0.3.0 · Standalone install guide](https://github.com/smeidu/pi-roam-ux-reframe-usage#install)

Check the percentage **used** for Claude Pro/Max, OpenAI Codex, xAI Grok or Radius. OpenRouter shows spending limits and available balance when authorized. Hover, focus or tap the meter for available reset times. These sample readings show the Codex thread footer and the monthly Radius allowance on Home.

[![Sample Codex meters show 36% used over five hours and 68% for the week, with reset times. Radius shows 42% of the monthly allowance used.](docs/screenshots/usage.webp?v=2)](docs/screenshots/usage.webp?raw=true&v=2)

**Usage is optional and owner-only.** Enabling it allows read-only quota checks against the accounts connected to this Pi. Claude, Codex and Grok use unofficial endpoints. Read the [provider and privacy notes](plugins/pi-roam-ux-reframe-usage/README.md) before enabling.

## Updates and removal

- Tested with **Pi Roam 1.12.0** and its standard built-in plugins. Other plugins replacing the same UI components can conflict.
- Follow `@main` for updates you can review in **Plugins**. For a fixed snapshot use `git:github.com/smeidu/pi-roam-ux-reframe-stack@v0.6.1` instead. The stack updates as one source, not automatically with each standalone repository.
- Turn individual plugins off in **Plugins** and apply. To remove all four, remove the stack source.

## How the stack is built

The root [package.json](package.json) declares `chord.plugins: ["plugins/*"]`. Each folder is a complete snapshot of its standalone repository, not a submodule. No separate clone or npm install is needed. The standalone READMEs describe **alternative** installations, not additional steps.

[sources.lock](sources.lock) records the exact public commits. Run `sh tools/verify.sh` from a clean checkout with Git and Pi Roam on your PATH to compare each tree to its published commit and check the plugin package. The original licenses and notices, including the bundled font licenses, remain with each plugin.

## Feedback

Which part of Pi Roam would you change next? Send me feedback on [X (@smeidu)](https://x.com/smeidu) or by email at [markus@smeidu.com](mailto:markus@smeidu.com).

— Markus Schmeiduch

## License

UX work: [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) · Plugin code: [MIT](LICENSE)

CC BY 4.0 covers my UX research and design work on [Pi Roam Reframed](https://roam-reframed.smeidu.com/). The artwork shipped with the plugins is also available under MIT. [Roboto](plugins/pi-roam-ux-reframe-themes/fonts/Roboto-OFL.txt) and [Roboto Mono](plugins/pi-roam-ux-reframe-themes/fonts/RobotoMono-OFL.txt) remain under the SIL Open Font License 1.1.
