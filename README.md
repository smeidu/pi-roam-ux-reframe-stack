# Pi Roam · UX-reframe Stack

Five plugins for [Pi Roam](https://docs.earendil.com/pi/latest/roam), installed from one Git source. Choose a theme, find your sessions, catch up on a project and check subscription usage without leaving a thread.

[Design study & installation guide](https://roam-reframed.smeidu.com/#install) · [Individual plugins](#whats-included)

## Install all five

1. As a **Pi owner**, open **Plugins → Add plugin**. Paste this source:

   ```text
   git:github.com/smeidu/pi-roam-ux-reframe-stack@main
   ```

2. Review **UI Themes**, **Overview**, **IA + Sidebar Usability**, **Usage** and **Home**, then install and apply. Plugins can access your Pi’s data. Only install sources you trust.
3. Visit a session, then open **Home → Work** to resume it. Open **Coding** for the sidebar and click a project name for Overview. In **Your settings → Preferences → Appearance**, turn on **UX-reframe · UI Themes** and, if wanted, **UX-reframe · Usage**. Both switches start off. Usage is for Pi owners only.

**Already installed one of these?** Don’t add a second copy of the same plugin. Keep your individual sources, or remove those sources in Plugins before installing the stack. Pi retains plugin data when a source is removed. The stack uses the same plugin IDs. On a shared Pi, check with teammates before switching.

### Terminal alternative

With Pi Roam running, use this **instead of** the steps to add a source above:

```sh
pi-roam plugin install git:github.com/smeidu/pi-roam-ux-reframe-stack@main
```

## What’s included

| Plugin · standalone install guide | Version | Where to start |
| --- | --- | --- |
| [UI Themes](https://github.com/smeidu/pi-roam-ux-reframe-themes#install) | 0.1.8 | Choose opinionated Elanor, E-ink, smeidu’s choice or Pineapple. Your selection follows your sign-in on this Pi. |
| [Overview](https://github.com/smeidu/pi-roam-ux-reframe-overview#install) | 0.2.2 | Open a Coding project for live sessions, decisions, shared tasks and draft review. |
| [IA + Sidebar Usability](https://github.com/smeidu/pi-roam-ux-reframe-sidebar#install) | 0.1.9 | Fold Pinned, Projects and More, or collapse the sidebar into a compact rail. |
| [Usage](https://github.com/smeidu/pi-roam-ux-reframe-usage#install) | 0.2.0 | See percentages **used** for Claude Pro/Max, OpenAI Codex, xAI Grok or Radius, when supported. |
| [Home](https://github.com/smeidu/pi-roam-ux-reframe-home#install) | 0.1.0 | Open Home → Work to resume the last session you viewed on this device or browse recent sessions. |

**Usage is optional.** Enabling it allows read-only quota checks against the accounts connected to this Pi. Claude, Codex and Grok use unofficial endpoints. Read the [provider and privacy notes](plugins/pi-roam-ux-reframe-usage/README.md) before enabling.

## Updates and removal

- Tested with **Pi Roam 1.12.0** and its standard built-in plugins. Other plugins replacing the same UI components can conflict.
- Follow `@main` for updates you can review in **Plugins**. For a fixed snapshot use `git:github.com/smeidu/pi-roam-ux-reframe-stack@v0.2.0` instead. The stack updates as one source, not automatically with each standalone repository.
- Turn individual plugins off in **Plugins** and apply. To remove all five, remove the stack source.

## How the stack is built

The root [package.json](package.json) declares `chord.plugins: ["plugins/*"]`. Each folder is a complete snapshot of its standalone repository, not a submodule. No separate clone or npm install is needed. The standalone READMEs describe **alternative** installations, not additional steps.

[sources.lock](sources.lock) records the exact public commits. Run `sh tools/verify.sh` from a clean checkout with Git and Pi Roam on your PATH to compare each tree to its published commit and check the plugin package. The original licenses and notices, including the bundled font licenses, remain with each plugin.
