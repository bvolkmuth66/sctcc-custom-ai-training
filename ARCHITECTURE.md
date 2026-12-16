# Architecture

## Principles (both apps)

- Two separate static HTML applications that share styles and utilities: `apps/intake/` and `apps/proposal/`.
- Runs in a modern browser, from a local folder or GitHub Pages. No backend in the initial release.
- No form contents are sent to any remote service. No analytics, no CDN, no cloud PDF conversion.
- **Save Draft** downloads JSON; **Load Draft** imports JSON; a review screen precedes **Print / Save as PDF**.
- PDF output uses the browser's print-to-PDF with a dedicated print stylesheet (decision D1).
- Imported files are untrusted: validate type, size, schema version, allowed values, and lengths; render text with `textContent`, never as HTML.
- Records use a versioned JSON schema (see [DATA_SCHEMA.md](DATA_SCHEMA.md)) with a shared engagement ID.
- Unsaved-changes warning. Browser storage is not treated as a record.

## Folder layout

```text
apps/intake/            Client Training Intake app
apps/proposal/          Proposal app (Phase 2)
shared/styles/          Shared screen and print CSS
shared/schemas/         JSON Schema files
shared/utilities/       Shared JS: validation, file save/load, escaping
templates/              PDF and course-material templates
curriculum-framework/   Phase 3 course development framework
docs/                   User guides, handoff, maintenance
tests/synthetic-fixtures/  Fictional test records only
```

Detailed design for each app is recorded in its approved design specification.
