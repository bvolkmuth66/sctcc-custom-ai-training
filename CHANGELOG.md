# Changelog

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
