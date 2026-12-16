# Intake app: test plan and results

Last run on 2026-12-16 against branch `intake-interview-guidance` (schema 1.1.0), using only the synthetic records in `tests/synthetic-fixtures/`.

- **Unit tests** (`node tests/unit-tests.js`): 23 passed, 0 failed.
- **Browser tests** (`node tests/browser-tests.js`, Chrome 158 for Testing on Linux, headless): 19 passed, 0 failed.

## Results by test-plan item

| # | Area | How it was tested | Result |
| --- | --- | --- | --- |
| T1 | Required logic | Browser: blank intake blocks Intake Complete and lists the 10 missing items; error summary takes focus; fields marked `aria-invalid`. Unit: removing each of the 13 required checks alone is reported, and only that one. | Pass |
| T2 | Optional fields | Draft with only an engagement ID saves (`TEST-2026-010_Client_Intake_<date>.json`, revision 1, note kept) and reloads. | Pass |
| T3 | Unknown / N/A | Unknown and Not applicable stored as states, disable the text box, and appear in the follow-up summary and report. | Pass |
| T4 | Dynamic processes | Added to 25 (Add stops at 25), removed 2, reordered, saved, reloaded: same entries, order, and IDs. | Pass |
| T5 | Save/load round trip | Full fixture loaded and saved: identical JSON except `updatedAt`, `revision` (+1), and one new history entry. | Pass |
| T6 | Invalid imports | Not JSON, wrong record type, newer major version, bad choice value, over-length text, wrong type, 3 MB file, `.txt` file: each rejected with a specific message; form unchanged. Unknown fields dropped with a notice. | Pass |
| T7 | Hostile content | Fixture with `<script>`, `<img onerror>`, and `<b>` in every text field: shown as literal text, nothing executed, no elements created. Prototype-pollution keys ignored (unit). | Pass |
| T8 | Migration | Unit and browser: the saved 1.0.0 fixture (`legacy-v1.0.0-full.json`) upgrades to 1.1.0 with a notice, keeps every answer, and gains empty systems fields; missing step, older major, newer major, and missing version handled. | Pass |
| T9 | Long text | 25 processes and every long field at 5,000 characters: 25 process blocks print, every answer prints through its final word (counted for all 257 long answers). | Pass |
| T10 | PDF layout | Long record printed 543 pages (about 1.3 million characters); INTERNAL header, engagement ID, and "Page X of Y" on every page. Full record: every section, follow-up summary, handoff, and revision history present; no buttons printed. | Pass |
| G1 | Question panels | Panels start open, collapse and stay collapsed; Add to open questions puts the question in section 7 with owner Client and disables the button; duplicates are not added. | Pass |
| G2–G5 | Ideas, systems, terms, examples | Ideas list opens on demand; sensitive systems show the data-permissions note and flag the PDF; "None (chat only)" clears other choices; example answers show behind (i); Terms dialog opens. Unit: every example points at a real field and every question fits the open-questions limit. Guidance never prints. | Pass |
| T11 | Unsaved changes | Editing shows "Unsaved changes"; Load Draft and New intake ask first; closing the tab triggers the browser's leave-page warning. | Pass |
| T12 | Privacy | Full session (new, load, save, print): zero network requests beyond the page's own local files, no console output, empty localStorage, sessionStorage, cookies, and IndexedDB. | Pass |
| T13 | Hosting | Works from `file://` and over HTTP (local server standing in for GitHub Pages) with the Content Security Policy on. | Pass |
| T14 | Keyboard | Every visible input, text box, and button has a label on all nine screens; Tab order, arrow keys in radio groups, and Space on checkboxes work; exclusive options clear the others. | Pass |
| T15 | Screen reader | **Not yet run.** Needs a manual check with NVDA (Windows) and VoiceOver (Mac). | Open |
| T16 | Zoom and small screens | At 320 px wide, no page-level sideways scrolling on section and review screens (wide tables and the section list scroll inside their own boxes). | Pass |
| T17 | Other browsers | **Not yet run** in Firefox, Safari, or Edge. Edge uses the same engine as Chrome, so it is expected to behave the same; still to be confirmed by hand. | Open |

## Manual checks still needed before Phase 1 approval

1. Open the app on an SCTCC Windows PC in Edge and Chrome; print `intake-full-valid.json` to PDF and confirm headers and page numbers.
2. NVDA + Edge/Chrome: complete section 1 and the review screen; confirm labels, errors, help buttons, and "saved" announcements are read.
3. Firefox and Safari: fill, save, and load a draft; note PDF differences.

## Notes and known limitations

- Page numbers, the header, and footer depend on the browser's support for CSS page margin boxes (Chrome and Edge). Other browsers print the report without them.
- The browser's own print dialog may add its own header/footer (date, file path) unless "Headers and footers" is turned off; the user guide should mention this once SCTCC staff try it.
- Blank repeated entries (for example an unused third process) are not printed; the report shows "None recorded." when a list is empty.
- Indicators of success list "Other" and "Not yet determined" as separate options (9 total), so each can be chosen on its own.
