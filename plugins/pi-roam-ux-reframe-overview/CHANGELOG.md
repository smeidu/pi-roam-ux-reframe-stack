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
