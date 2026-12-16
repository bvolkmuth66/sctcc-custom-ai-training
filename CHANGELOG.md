# Changelog

## 2026-12-16 (interview guidance)

- Intake app: "Questions to ask" panel in every section (starts open, collapsible) with Add to open questions; "Need ideas?" list of common AI uses by department in section 4; Terms glossary button; example answers behind each field's (i) button.
- New fields (schema 1.1.0): systems the AI may need to reach and connection details (section 3), and systems each process uses (section 4). Customer, financial, HR, or regulated systems add a data-permissions flag to the follow-up summary.
- First real migration: 1.0.0 drafts upgrade to 1.1.0 on load.
- Guidance wording lives in `apps/intake/intake-guidance.js`.

## 2026-12-16

- Phase 1: Client Training Intake app (`apps/intake/`), built to the approved design spec.
  - Eight sections, review screen, status, optional management handoff fields.
  - Save Draft / Load Draft (JSON), Print / Save as PDF with an internal print layout.
  - Import validation, schema version migration support, unsaved-changes warnings.
  - Content Security Policy that blocks all network use.
- Shared utilities (`shared/utilities/`), screen and print styles (`shared/styles/`).
- JSON Schema `shared/schemas/client-intake.schema.json` (generated from the field definitions).
- Synthetic fixtures, unit tests, browser tests, test plan with results, intake user guide.
- Created repository with the initial folder structure and governance documents.
