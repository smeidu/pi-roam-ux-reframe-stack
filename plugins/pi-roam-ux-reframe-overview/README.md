# UX-reframe · Overview

A project home for [Pi Roam](https://docs.earendil.com/pi/latest/roam). See what needs a decision, pick up a task, or ask a teammate to review a draft. Keep your project’s mini apps, files and decisions close.

**[Pi Roam Reframed](https://roam-reframed.smeidu.com/)** · [Explore the sample project](https://roam-reframed.smeidu.com/#overview) · [Install](#install)

Part of the **[UX-reframe plugin collection](https://github.com/search?q=user%3Asmeidu+topic%3Api-roam-ux-reframe&type=repositories)**. Overview works on its own or alongside [UX-reframe · UI Themes](https://github.com/smeidu/pi-roam-ux-reframe-themes). It uses Pi Roam’s own interface fonts, theme colors and project menu. No theme switch required.

[![The Field guide briefing on desktop and phone, with a teammate’s review request and an agent draft.](docs/board-and-phone.webp)](docs/board-and-phone.webp?raw=true)

*The same sample project on desktop and phone. New boards start empty.* [Full desktop view](docs/overview.png) · [Phone](docs/phone.png) · [smeidu’s choice](docs/overview-ember.webp) · [Board](docs/board.png) · [Focus](docs/focus.png)

<details>
<summary>Earlier release: Overview 0.2.2 as shipped in UX-reframe Stack 0.3.0.</summary>

[![Island field guide in the stack version, with a pinned decision, draft and recent activity above the project board.][overview]][overview]

[overview]: https://raw.githubusercontent.com/smeidu/pi-roam-ux-reframe-stack/c62032456bce1213c1f6ce51eeaa658cdb04d316/docs/screenshots/overview.webp

</details>

## Install

In **Plugins → Add plugin**, enter this Git source, review it and apply the change:

```text
git:github.com/smeidu/pi-roam-ux-reframe-overview@main
```

A Pi owner installs plugins. The `main` branch lets Pi Roam check for updates. Approve an available update in **Plugins**. For a fixed release instead, use `git:github.com/smeidu/pi-roam-ux-reframe-overview@v0.13.0`. Tested with Pi Roam **1.12.0** and the built-in Coding, Files, Sessions, Agent harness, Pane layout and Workspaces plugins. The plugin identifier is `smeidu.reframe.overview`. The package is distributed through GitHub, not npm.

Already following `main`? Check for updates before adding a source. Do not install a second copy. If your source is pinned to an earlier release, remove the **plugin source** in Plugins, then add the source above. Do not delete the board. Your existing boards stay in their projects; the internal plugin ID is unchanged.

## Use it

1. In Coding, click a project name, choose **Overview** under the expanded project, or use **⋯ → Overview**. All three open the project pane, keeping the sidebar on desktop and the drawer on phones. A project with no board still has Overview. The folder icon folds and unfolds the tree.
2. The **Overview** tab uses the same window header as Chat. **+** beside the tab opens Pi Roam’s New menu for that project. The **+** in the project header (**New Session**) opens the session composer. Both follow your permissions. You can already follow the project’s visible sessions and their live status.
3. Explore **Briefing**, **Board** and **Update me** immediately. Opening Overview, browsing pins and drafting a task don’t create a board. The first time a project editor saves a task, pin, decision or check-in, Overview creates the shared board. Board readers can see that work. If two people save at once, the second is asked to review the new board and save again. The default board is part of the same Overview row. Use **Board settings** for sharing and management. Separately named boards keep their own links. Editors can [pin mini apps and files](#pin-mini-apps-and-files) or choose **Add/Edit Pins → Pin a decision** and optionally link a source. The decision panel appears only while a decision is pinned. To unpin, choose **Edit**, clear the text and save. This keeps the earlier decision in shared history. Source links don’t grant anyone session access.
4. **Create.** Choose **New task**. Write or paste the whole instruction in **What should be done?** Use one paragraph or several (up to 16,000 characters total). Overview takes a short title from the opening text locally, without calling an agent. To rename the card without changing its instruction, open **Edit**. **+ Details** lets you add a due date and a web link. On phones, **Return** adds a line; tap **Add** to save. On desktop, **Enter** saves and **Shift + Enter** adds a line.
5. **Assign.** Use the picker in the composer or on a card you own. Change it even on a completed ticket. If you have requested a team review, let the reviewer finish or withdraw the request first. Assignment alone never sends an agent a message.
6. **Start.** **Start →** moves your own work to **Doing**. For an agent, use **Add & start** or open the ticket and choose **Start agent**. This sends the full instruction, plus reply routing, to the session. The card title is not added to the message. The attached link and due date stay on the board.
7. **Discuss.** Open a ticket. **Comment** posts to the board only. To answer a question or request a revision, write your message and choose **Send to** followed by the session name. Only that message and the reply instructions go to the session. With the box empty, **Send current ticket** sends the current instruction again. Questions and results stay in the conversation without a save step.
8. **Complete.** Move a ticket to **Done** when you decide it’s finished. Drag cards, use the three stage buttons inside a ticket, or check a box in **Board → List View**. On phones, tap or swipe between **To do**, **Doing** and **Done**. [Kanban on phone](docs/board-phone.png) · [List on phone](docs/list-phone.png)

[Writing on a phone](docs/freeform-phone.png) · [Inline composer](docs/assignment.png) · [Ticket conversation](docs/conversation.png)

## Briefing, Board and Focus

The pinned app launcher sits above **Briefing**, **Board** and **Update me**. **Briefing** puts requests to you first. The counts come from the board and visible sessions, not an AI call. Open **Board** and switch between **Kanban View** for cards and **List View** for checkboxes. The **Mine only** filter applies to both layouts. With just one busy stage, its cards spread out and the empty stages stay available.

Open a ticket in **Focus**. On a phone, swipe the queue horizontally or use **Next**. Next only navigates. **Mark reviewed** clears the draft reminder without completing or publishing the work. [Phone view](docs/focus-phone.png)

- **Ask a teammate to review** on a ticket you own. Choose a board participant and say what to check. They can accept, leave feedback or decline. You stay responsible. The request and response are part of the ticket history. Finish or withdraw an open review before reassigning or completing the ticket.
- **Check in** on Briefing to share progress, blockers or next steps. You can address a person, but this is not a private message. All readers see it. There is no separate notification service.
- **Past decisions** keeps the previous text, reason, author, date and source when an editor replaces or unpins a decision. A proposal or an agent draft is not a pinned decision.

## Update me

Open the **Update me** tab, check **Time range** and **Model**, then click **Create report**. Your private report replaces the form. Expand citations in place. **← Update me** returns to the same settings without another model call. No board is required.

- **Time range** starts at **Last 24 hours**. Choose **Last 7 days**, **Last 30 days**, **All available history** or **Since** a known board timestamp after **Mark all seen**. Creating a report doesn’t mark anything seen.
- **Model** preselects the project’s default (including inherited defaults) if available in a session where you have **Send** access. Otherwise choose an eligible model. With no default and just one option, that model is selected. If several sessions use the same model, you can change where usage is recorded. This does not change sources.
- **Sources** is optional. Opening Update me prepares sources from the main conversations you can read directly in this project. This can start session workers, but does not call a model. Expand Sources to inspect excerpts and coverage, exclude sessions or limit the report to board activity. Review sensitive material: replies can quote private information. This is not a full transcript analysis. The scan reads up to 3,000 recent entries per session and keeps up to 12 completed text replies spread across the period (up to 1,800 characters each). It doesn’t attach user prompts, tool results, hidden reasoning, files, images or subagent transcripts. Large selections are sampled further to fit a 96,000-character source budget. If even one excerpt per selected active session won’t fit, reduce the scope.

Only **Create report** calls the model. The provider receives the selected session names, reply excerpts and timestamps, plus the numbered board activity, which can include names, ticket titles, decisions and short excerpts. Its billing and retention terms apply. No chat turn or tools. Usage and task metadata can be visible in the model session. Overview does not save the private briefing to the board or chat. Closing discards it; cancelling cannot recall an already sent request.

Check **Outcomes & decisions**, **In progress** and **Needs attention** against their citations. Select a session citation to see the excerpt and open the session, or a board citation to find its event. Missing or invalid source numbers are rejected. Valid references do not guarantee accuracy or exhaustive coverage.

**Project activity** shows the latest 40 board changes alongside the form, or below it on phones. The report range does not filter this list. Open a linked ticket directly or use **Mark all seen** for your own activity count. [Desktop](docs/report-tab.png) · [Phone](docs/report-tab-phone.png)

[Update me](docs/update-phone.png) · [Session selection](docs/sources-phone.png) · [Example result](docs/summary-phone.png) — disposable project, simulated model, four sessions with replies and no board activity.

**Draft team check-in** builds a separate editable draft from up to three recent board event labels. It never imports the private summary or session excerpt. Review the audience and text before choosing **Post check-in**.

## Pin an Overview to your sidebar

Expand a project and use **⋯** on its **Overview** row → **Pin to sidebar**. On desktop, hover over the row, focus it with the keyboard or right-click it. On a phone, use **⋯** in the drawer.

![The Overview row’s Pin to sidebar menu and the resulting Field guide shortcut above a pinned session.](docs/sidebar-pin.png)

Your shortcut appears in **Pinned** with the project name, even if the project is folded or has no board. Use **⋯ → Unpin from sidebar** on either row to remove the shortcut. The original link stays under the project. [Phone drawer](docs/sidebar-phone.png)

These shortcuts are personal, unlike the shared board pins below. They follow project renames and don’t grant access. Overview works with the standard Coding sidebar and the collapsible Pinned section in [UX-reframe · IA + Sidebar Usability](https://github.com/smeidu/pi-roam-ux-reframe-sidebar).

## Pin mini apps and files

The launcher shows a thumbnail above each name. Thumbnails are drawn locally from the name, item type and file extension. They are not live previews and do not run apps or read file contents.

Open a pinned mini app in the project launcher to use it in a tab beside Overview. Select the same pin to return to its open tab. The **×** in the tab closes it without unpinning or deleting the app. [Desktop tabs](docs/mini.png) · [Phone tabs](docs/mini-phone.png)

Choose **Add/Edit Pins** in the project header. **Pin a decision** becomes **Edit decision** when a decision is already pinned.

- **Mini apps, Markdown documents and canvases:** Choose **This project** or a session, then select an item to pin it. The shortcut opens the original in Pi Roam and follows name changes.
- **Files:** If the project has a folder, use **Choose project file** to pick a file. Check its relative path, then select **Pin file**. The shortcut opens the File pane in a visible project session. Without a visible session, the shortcut offers a download instead. If you move a file, pin its new path.
- **Remove a shortcut:** Choose **Add/Edit Pins**, then **×** on the shortcut. This doesn’t delete the original or change the pinned decision.

Editors can pin up to 12 items per board. Everyone who can read the board can see the project-relative file paths. Pins don’t copy content or give anyone access. Each person opens the original with their own permissions.

The [sample board](docs/overview.png) pins two mini apps (a hiking-time calculator and a packing checklist), a session document and a CSV file. [See the pin picker](docs/pin-item.png).

## Who can I assign?

- **Me** keeps the task with you. **Unassigned** lets another writer claim it. Until then, the current owner can still manage it.
- **People** shows other non-viewer people listed by Pi Roam for the board. Group membership isn’t expanded. **Offer task** offers ownership without a separate opt-in list. The recipient can accept or decline. Until they accept, you remain responsible and can edit, withdraw the offer, reassign or finish the task.
- **Project agents** lists visible sessions in this project, not models. Where permitted, **+ New agent session…** creates a named session using the available session defaults, without starting a run. You retain ownership. A session link or assignment does not grant access.

## What needs attention?

**Needs you** collects questions, drafts, incoming offers, reminders and delivery problems. **Mark reviewed** is optional. **Mine only** includes work you delegated, offers to you and your review requests. Expand **Sessions** below the board. Open the **Update me** tab for **Project activity**. **Mark all seen** updates your personal board mark, not someone else’s mark or session status.

Session activity and failure indicators describe the session, which can also be doing other work. **Awaiting reply** means there is no ticket reply yet, not necessarily that the agent is running. The agent can use `smeidu__reframe__overview__board__reply` once per request to return a question or draft. If delivery is unconfirmed or no reply arrives, check the session before retrying.

Editing a ticket doesn’t send an update. Reassigning, completing, taking ownership as an editor or sending a replacement instruction invalidates the previous reply address. **It does not stop a running session.** Use Pi Roam’s session controls to stop actual work. Receiving a reply doesn’t publish anything, transfer ownership or finish the task.

**Review the audience before sending.** A session may have a different audience from the board. Sending uses your session access and posts to the main conversation. The session keeps its normal tools, context, model access and costs. The agent is instructed not to publish or make external changes; a prompt is not a sandbox.

## Access and storage

- Board permissions use Pi Roam’s ticks. By default, Viewer can read, Participant can also comment, claim unassigned work and manage their own tickets, and Editor can also manage pins and decisions and recover abandoned tickets.
- Sending requires session Send access. The worker’s reply tick grants no board read or task editing through this plugin. The server matches the calling session, ticket and outstanding request. Identity comes from Pi Roam, not a name entered in a form.
- Anyone with board Read can see names, session references, notes and conversations. Use Pi Roam’s sharing controls to change access.
- Older boards open without a manual migration. Former Review tickets appear in Doing. Saved drafts, old instructions, outstanding replies and pinned decisions carry over. For tickets from before v0.5.1, the original title and description together form the instruction. Previously saved board notes remain visible in ticket details and are not sent to agents.
- Each board is stored on the Pi, with up to 100 tickets, 200 conversation entries per ticket and the last 40 board activity items, 30 check-ins and 30 earlier decisions. Removing a completed ticket removes its conversation; earlier activity labels can remain. Deleting the board removes its data. No analytics, external assets or separate service.

## Development

Node 26.15.1 or later and Chrome/Chromium:

```sh
npm ci --ignore-scripts
npm run check
npm test
```

**Coding integration.** The plugin replaces the `HostedView` component token to show Overview instead of Coding’s default project composer. It uses the host’s view order for other targets. Another plugin replacing that token or the project’s `CodingRailRows` entry can conflict. Pi Roam 1.12 has no child-row slot, so the project line mounts a link into its own expanded Coding list. A custom rail with different markup may omit the shortcut. No project data is created by navigation.

The tests use disposable Pi Roam instances, an isolated browser and a simulated model. They exercise project navigation, the phone drawer, session and document creation, board storage, pinning and opening project items, access checks, human acceptance, agent replies and older boards. Set `OVERVIEW_SHOTS` to a directory to save test screenshots. `REFRAME_COMPANION` optionally names a trusted local UI Themes plugin folder for a compatibility run. Set `REFRAME_SIDEBAR` to the local Sidebar plugin folder to test both kinds of pins under its collapsible heading.

The planning board and the separation of task stages from agent activity were inspired by Armin Ronacher’s [Kanbanestrator design](https://github.com/mitsuhiko/pi-kanban-orchestrator/blob/main/docs/DESIGN.md). Overview uses existing project sessions, without requiring Git or starting an agent when a card moves.

## Feedback

What works well for you, and what gets in the way? Send me feedback on [X (@smeidu)](https://x.com/smeidu) or by email at [markus@smeidu.com](mailto:markus@smeidu.com).

— Markus Schmeiduch

## License

UX work: [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) · Plugin code: [MIT](LICENSE)

CC BY 4.0 covers my UX research and design work on [Pi Roam Reframed](https://roam-reframed.smeidu.com/). Artwork from earlier plugin releases remains available under MIT.
