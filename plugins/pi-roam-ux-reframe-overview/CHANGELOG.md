## [0.13.0]

- Pinned mini apps open in native tabs beside Overview on desktop and phone. Switch versions inside the app or close its tab with **×** without removing the pin.
- Start with **Briefing**, **Board** and **Update me**. No setup step. The first saved task, pin, decision or check-in creates the shared board. Browsing and drafts do not.
- Existing boards and permissions are unchanged. If two editors make the first save together, the second is prompted to review and retry rather than overwrite work or create another board.

## [0.12.1]

- **Add/Edit Pins** is the single pin control in the project header. Choose **Pin a decision** there, or **Edit decision** when one is already pinned. Decisions remain separate from the launcher’s item limit.

## [0.12.0]

- Shared pins now open from a compact app launcher above the Overview tabs. Each tile has a thumbnail and a label, with matching thumbnails in the item picker.
- Thumbnails use the item’s name and type, not live previews. Displaying them never runs a mini app or reads file contents. Existing pins, permissions and sidebar shortcuts are unchanged.

## [0.11.0]

- **Update me** is now a dedicated tab alongside **Briefing** and **Board**, including in projects without a board. Private reports still open in a results-only view.
- **Project activity** now sits beside the report form, or below it on phones. One list combines the retained changes, ticket links and your personal **Mark all seen** control. The time range scopes the report, not this list.
- Shared pins use solid white cards in light themes, with a matching dark surface in dark themes.

## [0.10.1]

- **Create report** now replaces the setup form with the results. Expand citations in place, or use **← Update me** to return to the same time range, model and source selection without another model call.

## [0.10.0]

- **Update me** now opens on one screen with **Time range**, **Model** and **Create report**. The last 24 hours and the project’s available default model are preselected. Choose 7 days, 30 days, all available history or a known board timestamp instead.
- Opening the form prepares accessible project sources without calling a model. Expand **Sources** to check excerpts, exclude sessions or use board activity only. Only **Create report** sends the selected material to the provider. Charges may apply. The private report appears inline with citations, not in chat.

## [0.9.3]

- Overview now uses a compact Kanban icon in project rows and pinned shortcuts. The 12 px drawing sits inside the existing icon slot, keeping labels and click targets in place on desktop and phone.

## [0.9.2]

- Removed the decorative banners from Briefing and Focus, the Kanban card covers and the Show/Hide illustrations control. Headings and cards now use the available space for project details on desktop and phone.

## [0.9.1]

- **Update me** keeps the time picker simple. The optional **Since** choice shows a real date and time. Pending tasks stay on Briefing and Board, not in the update form.
- Choose **Model for all included sessions** by provider and model name. The model summarizes the selected project sources together; choosing it never limits the summary to a single session.
- A model used by multiple sessions appears once. You can change where usage is recorded without changing the source selection. No extra access is granted and no model call is made until **Generate private briefing**.

## [0.9.0]

- **Update me** can now review completed assistant replies across the project, even without a shared board. It defaults to the last seven days. The model session selects the provider, not the scope of work.
- Check which sessions were read, which were unavailable and how many replies were sampled. Inspect the excerpts and exclude sessions before sending. **Board only** and the no-AI activity list remain available.
- Private briefings group outcomes, work in progress and items needing attention. Citations open the supporting excerpts or board activity. A response citing only board events despite supplied session evidence is flagged.

Reviewing sessions uses your Read permissions and does not call a model. **Generate private briefing** sends the selected names, excerpts and board events to the chosen provider in one tool-free request. Charges may apply. Usage is recorded in the model session, not a chat message. Check the sources for sensitive information before sending.

## [0.8.2]

- **Briefing** and **Board** are the two main tabs. Under **Board**, switch between **Kanban View** and **List View** without leaving your tasks.
- **Mine only** is a compact outline button next to the view switch. The filter stays active across layouts, and switching back to Kanban keeps the selected phone column.

## [0.8.1]

- Open a new session with the sidebar-style **+** in the project header. It keeps its **New Session** tooltip and accessible name. The **+** beside the Overview tab still opens the project’s New menu.
- Pinned mini apps, documents, canvases and files now appear above **Briefing / Board / List**.
- **Update me** and **New task** sit together as compact, outlined secondary buttons on desktop and phone.

## [0.8.0]

- **Briefing** opens first. See review requests, handovers, agent questions and drafts before the rest of the board. Choose **New task** when you need the composer. Hide illustrations for a quieter view.
- **Board** gives populated stages more room. **List** keeps the compact checklist. Open a ticket in **Focus** and move through the queue without accepting, completing or sending anything.
- **Ask a teammate to review** without handing over ownership. Post a team check-in, address it to someone, or revisit earlier decisions with their authors, reasons and source links. **Unpinning a decision now keeps it in shared history.**
- **Update me** starts with a no-AI activity list. Choose a session’s provider and explicitly generate a private, source-linked briefing. No chat turn or tools. Session Send access is required, provider charges may apply, and usage is recorded. A team draft starts from board events only and is never posted automatically.

Existing boards, ticket conversations, shared pins and personal sidebar shortcuts carry over. Tested with Pi Roam 1.12.0, standalone and with UX-reframe Sidebar and UI Themes.

## [0.7.0]

- Open **⋯** on a project’s **Overview** row and choose **Pin to sidebar**. The project name and Overview icon appear in **Pinned**, above your pinned sessions. Open it even when the project is folded.
- Choose **Unpin from sidebar** on either row. The original project link stays in place. Desktop right-click and the phone drawer are supported.
- Sidebar pins are personal. They don’t create a board, change shared pins or grant access. They follow project renames and disappear if you lose access.

## [0.6.0]

- **Pin item** puts mini apps, Markdown documents, canvases and project files above the board. Choose an item from the project or one of its sessions, or pick a project file and confirm its relative path.
- Editors can manage up to 12 shared shortcuts with **Edit pins**. Unpinning leaves the original in place. The pinned decision stays separate.
- Pins use each reader’s Pi Roam access. Board readers can see relative file paths, but pins don’t copy content or grant access.
- The desktop, phone and Ember screenshots show two working mini apps, trail notes and a CSV file from a sample project.

## [0.5.3]

- Centered the assignment chevron and gave it the same visual inset as the label. The entire native dropdown remains clickable, including the chevron.

## [0.5.2]

- Removed the Board notes field from task creation and editing. **Details** now contains only **Due date** and **Attach link**.
- Previously saved notes remain readable on the ticket, survive edits and are never included in the agent instruction.

## [0.5.1]

- Write or paste a task in one go. The 160-character first-line restriction is gone. Instructions can be up to 16,000 characters, including a single paragraph.
- Overview derives a short card title locally. Rename the card in **Edit** without changing the instruction. Starting an agent sends the full instruction, not the shortened title.
- On phones, **Return** adds a line. Tap **Add** to save or **Add & start** to send. Desktop **Enter** and **Shift + Enter** shortcuts still work.
- Existing tickets keep their original instructions, history and board-only notes.

## [0.5.0]

**Create · Assign · Start · Discuss · Complete**

- **To do / Doing / Done** replace the four stages. Questions, drafts and session status appear on the ticket. Review is optional.
- Assign from a card. Choose Unassigned, Me, a person, a project agent or a new session where available. People accept ownership; assigning an agent never sends a message.
- **Add** or press Enter to save. **Add & start** sends the title and description. Board notes, due dates and attached links stay on the board.
- Comments, questions, instructions and results stay together on the ticket. No separate brief or draft-saving step.
- Owners can edit, move, reassign or complete work while waiting. Reassigning or completing rejects late replies; it does not stop the session. A result never publishes or completes the task.

Existing boards, saved drafts, pins and history carry over. Former Review cards appear in Doing. No reinstall or configuration required for followers of `main`.

## [0.4.1]

- In **smeidu’s choice**, the task-entry box and board cards use the same warm ivory as the sidebar.

## [0.4.0]

- Create tasks directly above the board. Enter adds a task; Shift + Enter adds a description. Assign to an agent to review the message before sending. Due dates, board notes and web links are optional.
- **Needs you** combines questions, reviews, incoming handovers and reminders. Sessions and activity fold away below the board.
- **To do, Working, Review, Done** separate work stages from session status. Existing boards need no migration. Saving a draft leaves it in Review until you decide what happens next.
- On phones, tap or swipe between columns. List view still shows the whole checklist.

## [0.3.0]

- Choose **Assign to** when creating a task: yourself, an agent in a visible project session, or someone on the board’s handover list.
- Review the agent message before creating and sending, or save the task without sending. Notes and due dates stay on the board.
- Sent tasks move to **In progress**. Cards show the agent, human reviewer and reply status. Saving a draft never completes the task. Offers to people transfer ownership only on acceptance.

## [0.2.3]

- When no decision is pinned, editors see **Pin decision** to the left of **New Session** instead of an empty panel. Pinning a decision shows the highlighted panel; unpinning it brings the text button back.

## [0.2.2]

- Overview uses Pi Roam’s native window header, aligned with Chat, Files and Browser. Opening a board directly now shows the same header as opening its project.
- The project’s **+** is beside the Overview tab. **New Session** stays beside the project name. A board opened inside a session uses the existing tab bar instead of adding a second one.

## [0.2.1]

- The collection is now **UX-reframe**. Look for **UX-reframe · Overview** in Plugins.
- The project pane is still called **Overview**. The plugin ID, existing board data, permissions and agent reply tool are unchanged.

## [0.2.0]

- Open Overview in a Coding pane from the project name, the sidebar or the project’s ⋯ menu. The sidebar stays available.
- Every expanded project has an Overview shortcut with a four-panel dashboard icon, even before a shared board exists. Creating a board doesn’t add a duplicate shortcut.
- Start a **New Session** or use **+** to create other items in the project. The controls follow your permissions.
- Open **Board settings** from Overview. Existing boards need no migration.

## [0.1.0]

First release. Open Overview from a Coding project menu. Follow sessions, pin a decision, share tasks, offer handovers and review Pi drafts.
