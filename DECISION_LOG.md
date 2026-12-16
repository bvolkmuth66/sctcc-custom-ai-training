# Decision log

| ID | Date | Decision | Decided by |
| --- | --- | --- | --- |
| D0 | 2026-12-15 | Dedicated private repository `sctcc-custom-ai-training`, separate from Project 1. | Brian |
| D1 | 2026-12-15 | PDFs are produced with the browser's print-to-PDF and a print stylesheet; no PDF library or cloud service. | Brian |
| D2 | 2026-12-15 | Intake includes an Engagement ID that is entered by hand and stays editable, because SCTCC may already have its own ID system. `AI-2026-001` is an example format only; other formats get a soft warning, never an error. | Brian |
| D3 | 2026-12-15 | Current Chrome and Edge are the supported browsers for PDF output (they print page numbers from CSS page margins). Firefox and Safari can fill in the form. | Brian (spec approval) |
| D4 | 2026-12-15 | No automatic saving to browser storage. Unsaved-changes warnings plus Save Draft (JSON download) instead. | Brian (spec approval) |
| D5 | 2026-12-15 | Intake status values: Draft, Needs Follow-up, Intake Complete. None of them means manager approval. | Brian (spec approval) |
| D6 | 2026-12-15 | Optional management handoff fields (reviewer, review date, assigned instructor, notes) on the review screen; the PDF prints blank lines when empty. | Brian (spec approval) |
| D7 | 2026-12-15 | Neutral, accessible placeholder palette until SCTCC supplies approved colors and logo. | Brian (spec approval) |
| D9 | 2026-12-16 | Add interview guidance for intake staff without AI background (change proposal 1): question panels per section that start open and can be collapsed, with Add to open questions; ideas by department; systems-the-AI-may-reach checklists (schema 1.1.0) with a data-permissions flag; a Terms glossary; example answers behind each field's (i) button, opened by click, tap, or keyboard (not hover). | Brian |
| D8 | 2026-12-15 | Plain scripts with no build step, no external libraries, and no CDN; the app works from a local folder or GitHub Pages. | Brian (spec approval) |

## Open questions

| ID | Question | Status |
| --- | --- | --- |
| Q1 | Does SCTCC Continuing Education already issue engagement or contract numbers? If so, the intake should use them and the `AI-YYYY-NNN` example should be removed. | Open |
| Q2 | Who is the default intake preparer, or is it always typed in? (Currently typed in.) | Open |
| Q4 | Should someone at SCTCC review the wording of the suggested questions (in `apps/intake/intake-guidance.js`) before use with clients? | Open |
| Q3 | Which SCTCC records-retention rules and approved storage location should the user guide cite? | Open |

The full Phase 1 design specification is kept as a Claude Doc: "Client Training Intake application design spec" (approved 2026-12-15).
