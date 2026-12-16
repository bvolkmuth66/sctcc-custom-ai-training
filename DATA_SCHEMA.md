# Data schema

JSON is the editable source of truth for every record. A PDF is a read-only snapshot and cannot be loaded back.

## Common envelope (all record types)

| Field | Type | Notes |
| --- | --- | --- |
| `schemaVersion` | string | `MAJOR.MINOR.PATCH`, currently `1.1.0` for intake |
| `recordType` | string | `client-intake` (Phase 1) or `course-proposal` (Phase 2) |
| `classification` | string | `internal` for every intake record |
| `engagementId` | string | Typed by hand, 3–40 letters, digits, `-` or `_`. Shared across intake, proposal, PDFs |
| `createdAt` / `updatedAt` | string | ISO 8601 timestamps (UTC) |
| `preparedBy` | string | The intake person |
| `revision` | integer | Increases by 1 on every Save Draft |
| `status` | string | Intake: `draft`, `needs-follow-up`, `intake-complete` |
| `revisionHistory` | array | `{ revision, savedAt, savedBy, note }`, up to 500 entries |

## Client intake record (schema 1.1.0)

- Formal schema: [`shared/schemas/client-intake.schema.json`](shared/schemas/client-intake.schema.json) (JSON Schema 2020-12). It is **generated** from [`apps/intake/intake-fields.js`](apps/intake/intake-fields.js) by `node tests/tools/generate-schema.js`; the unit tests fail if it is out of date.
- Example: [`tests/synthetic-fixtures/intake-full-valid.json`](tests/synthetic-fixtures/intake-full-valid.json).

Schema 1.1.0 (2026-12-16) added `platform.systemsAccess` (systems the AI may need to reach), `platform.systemsNotes`, and `processes[].systems`. Files saved as 1.0.0 are upgraded automatically on load.

Top-level objects: `client`, `audience`, `platform`, `processes` (array), `objectives`, `logistics`, `considerations`, `assessment`, `handoff`.

### Value conventions

| Kind | Stored as |
| --- | --- |
| Short / long text | string (200 / 5,000 characters) |
| Date | `"YYYY-MM-DD"` or `null` |
| Single choice | option slug such as `"microsoft-copilot"`, or `""` |
| Multiple choice | array of option slugs |
| Answer that allows Unknown / Not applicable | `{ "value": "...", "state": "" \| "answered" \| "unknown" \| "not-applicable" \| "undecided" }` |
| Participant count | `{ "raw": "10-15", "kind": "" \| "exact" \| "range" \| "unknown", "min": 10, "max": 15 }` (min/max are recomputed from `raw` on load) |
| Flag with note | `{ "flag": true, "note": "..." }` |
| Repeatable entries | array of objects with a stable random `id` and an `order` |
| Priority use cases | array of process `id`s |

## Loading rules

A loaded file is untrusted. Before anything on screen changes, the app checks: `.json` name, under 2 MB, valid JSON, `recordType`, `schemaVersion`, every value's type, allowed values, and lengths. Any error rejects the whole file with a message naming the field. Unknown fields are dropped and listed. Duplicate or missing entry IDs are replaced. References to missing processes are removed.

## Versioning and migration

- **MAJOR** change: older apps cannot read the file; the app asks the user to update.
- **MINOR** change: only adds optional fields. Older files are upgraded by step functions in [`shared/utilities/migrate.js`](shared/utilities/migrate.js), keyed by record type and the version they upgrade from (`migrations['client-intake']['1.0']` upgrades 1.0 → 1.1). A file from a newer minor version loads with a notice, and unrecognized fields are dropped.
- **PATCH**: no data change.

Each new migration needs a fixture and a unit test.
