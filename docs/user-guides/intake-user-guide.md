# Client Training Intake: user guide

For SCTCC intake staff. The app records what a client needs from customized workplace AI training. It does not design the course or set course hours; the assigned instructor does that later.

## Before you start

- Use a current version of **Google Chrome or Microsoft Edge**. Firefox and Safari can fill in the form, but their PDFs may not include page numbers.
- Open `apps/intake/index.html` (double-click it from a local copy of the repository, or use the GitHub Pages address if SCTCC enables it).
- Nothing you type leaves the computer. There is no server and no automatic saving, so **save drafts often**.

## During the interview

1. Choose **Start a new intake**.
2. Work through the eight sections in any order using the list on the left. Each section shows its status: Not started, In progress, Complete, or Has issues.
3. Use the **Questions to ask** box at the top of each section as an interview script. If the client can't answer a question yet, press **Add to open questions** next to it; it goes to section 7 and the PDF's follow-up summary. Use **Hide questions** to collapse the box.
4. Press the **i** button beside a field for guidance and an example answer. Press **Terms** in the header for plain-language definitions (edition, license, connector, hallucination, and more).
5. Use **Unknown**, **Not applicable**, or **Undecided** whenever the client does not know. These become follow-up items automatically.
6. In section 3, check every system the client hopes the AI will work with (email, files, CRM, databases, and so on), even if it isn't connected yet. In section 4, ask the key question shown in the box, and add one entry per business process. If the client is stuck, open **Need ideas?** for common uses by department. Use **Move up / Move down** to put the most important first.
7. **Next** checks the section. If something needs attention, a list appears at the top; you can fix it or choose **Continue anyway**.

Never type passwords, credentials, confidential client data, real customer records, or personal details about individual employees.

### Engagement ID

Type the engagement ID SCTCC uses for this client. `AI-2026-001` is only an example. If your ID looks different, the app shows a reminder but accepts it. The app does not create or reserve IDs, so check that yours is not already in use. Use letters, numbers, hyphens, or underscores only (no spaces), because the ID becomes part of the file names.

## Saving and reopening

- **Save Draft** downloads a file such as `AI-2026-001_Client_Intake_2026-12-16.json`. Add a short note describing what changed. Each save increases the revision number.
- The header shows **Unsaved changes** until you save. The browser warns you if you try to close the tab with unsaved changes.
- **Load Draft** opens a saved `.json` file. If the file is damaged or is not an intake file, nothing changes and a message explains why.
- The JSON file is the record. A PDF cannot be loaded back.

## Finishing

1. Open **Review and finish**. The top lists everything still missing.
2. Set the status:
   - **Draft**: still being gathered.
   - **Needs Follow-up**: interview done, open questions remain.
   - **Intake Complete**: available only when every required item is filled. It does **not** mean management has reviewed or approved anything.
3. A manager can fill in the **Management handoff** fields later by loading the draft.
4. **Save Draft**, then **Print / Save as PDF**. In the print dialog choose **Save as PDF** as the destination. The suggested file name matches the JSON file.

## Storing and sharing files

- Save intake JSON and PDF files only in the SCTCC-approved, access-controlled location for client records (location to be confirmed by Continuing Education management).
- Share them with managers and instructors through that location, not by personal email or chat.
- **Never** put real client files in GitHub, including issues, pull requests, and test folders. The repository only holds the app and fictional test records.
- The PDF is labeled INTERNAL. Do not send it to the client.
