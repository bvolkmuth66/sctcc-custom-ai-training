# SCTCC Customized Workplace AI Training Framework

A reusable framework that St. Cloud Technical & Community College (SCTCC) Continuing Education uses to gather a client's workplace AI training needs, propose a customized course and schedule, record approvals, and then develop client-specific course materials.

This repository builds the **system for creating courses**. It is separate from the general-purpose "AI in the Workplace" course (Project 1) and does not reuse that course's fixed schedule or four-platform coverage.

## Components

| Component | Folder | Status |
| --- | --- | --- |
| Client Training Intake app (Phase 1) | `apps/intake/` | Built; in review |
| Proposed Course Summary and Schedule app (Phase 2) | `apps/proposal/` | Not started |
| Course development framework (Phase 3) | `curriculum-framework/` | Not started |
| Integration, guides, QA (Phase 4) | `docs/`, `tests/` | Not started |

Both apps are static HTML/CSS/JavaScript pages. They run in the browser, need no server, and never send form contents anywhere. Records are saved as local JSON files and printed to PDF from the browser.

## Privacy rule

**Never commit real client records to this repository**, including intake or proposal JSON, PDFs, screenshots, issue text, or test fixtures. Only clearly labeled synthetic data belongs in `tests/synthetic-fixtures/`. Store real records in an SCTCC-approved, access-controlled location.

## Key documents

- [PROJECT_SCOPE.md](PROJECT_SCOPE.md): mission, workflow, and phase gates
- [ARCHITECTURE.md](ARCHITECTURE.md): technical principles shared by both apps
- [DATA_SCHEMA.md](DATA_SCHEMA.md): versioned JSON record formats
- [DECISION_LOG.md](DECISION_LOG.md): approved decisions
- [DEVELOPMENT_STATUS.md](DEVELOPMENT_STATUS.md): deliverables and review state
- [CHANGELOG.md](CHANGELOG.md): change history

## Running the intake app

Open `apps/intake/index.html` in current Chrome or Edge. See the [intake user guide](docs/user-guides/intake-user-guide.md).

## Tests

```sh
node tests/unit-tests.js          # validation, import, migration, schema (no dependencies)
node tests/browser-tests.js       # full app in Chrome; needs Playwright (npm install --no-save playwright)
```

Results: [tests/intake-test-plan.md](tests/intake-test-plan.md).
