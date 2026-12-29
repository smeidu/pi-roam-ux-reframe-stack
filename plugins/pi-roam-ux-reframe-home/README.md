# UX-reframe · Home

An experimental implementation of UX-002 from Pi Roam Reframed. On a configured Pi, use **Home → Work**.

- **Back to work** opens the last available session you viewed in Coding, not the one a person or agent updated most recently.
- **Recently viewed** lists up to three other sessions with their project names. If there's no history yet, **Open projects** is the primary action instead.
- **All projects** opens Coding at its root, where its existing rail lists projects and sessions (on a phone, open the rail from the menu). **New session** opens Coding’s start composer instead; no session is created until you send. The button requires permission to create a session at the Pi root.

Visit history starts at install. Pi Roam stores up to twelve session IDs in browser storage, per person and device. Work resolves the session and project names live through Pi Roam. It does not store titles, transcripts, account details, or activity, and never opens sessions in the background. It makes no changes to any project's content or settings.

### Scope

Pi Roam 1.12 exposes an additive tile extension, not a way to replace the built-in work area of Home. This plugin adds a companion view. Coding, Show me around, Models, and Radius stay intact. The tile is not shown during the owner's provider setup. Pin integration and an inline redesign of the built-in Home await a public extension point; the plugin does not scrape the sidebar or access its private pin data.

## Install

Part of the [UX-reframe collection](https://github.com/search?q=user%3Asmeidu+topic%3Api-roam-ux-reframe&type=repositories). If you already use [Pi Roam · UX-reframe Stack](https://github.com/smeidu/pi-roam-ux-reframe-stack), update that source to 0.2.0 or later instead of adding a duplicate.

1. As Pi owner, open **Plugins → Add and update → Add plugin**. Paste:

   ```text
   git:github.com/smeidu/pi-roam-ux-reframe-home@main
   ```

2. Review **UX-reframe · Home**, install and apply any pending change. For a fixed release use `git:github.com/smeidu/pi-roam-ux-reframe-home@v0.1.0` instead.
3. Open a session in Coding, then go to **Home → Work**. Check that **Back to work** returns you to that session.

### Local installation

From this directory, run `npm install --ignore-scripts`. In Pi Roam, as owner, select **Plugins → Add plugin** and choose this folder. Apply the pending change, then go to **Home → Work**. To undo, disable or remove **UX-reframe · Home** and apply. The plugin does not change the default app. Installed dependencies are for building and checking; the plugin uses Pi Roam's own runtime.

### Development

Use Node 26.15.1 or later. Run `npm run check` for types, lint, and manifest validation, `npm test` for visit history, and `PI_ROAM_BROWSER_TESTS=1 npm run test:page` for the Home/Coding round trip in Chrome or Chromium on a temporary Pi. Set `CHROMIUM_BIN` if Chrome is not found.
