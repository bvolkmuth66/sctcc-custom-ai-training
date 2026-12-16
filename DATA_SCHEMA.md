# Data schema

Status: **Draft**. The intake record schema is defined in the Phase 1 design specification and will be recorded here, with a JSON Schema file in `shared/schemas/`, once approved.

## Common envelope (all record types)

| Field | Type | Notes |
| --- | --- | --- |
| `schemaVersion` | string | Semantic version, e.g. `1.0.0` |
| `recordType` | string | `client-intake` or `course-proposal` |
| `engagementId` | string | Entered by hand; shared across intake, proposal, PDFs |
| `createdAt` / `updatedAt` | string | ISO 8601 timestamps |
| `preparedBy` | string | Name of the preparer |
| `revision` | integer | Increments on each Save Draft |
| `status` | string | Allowed values depend on record type |

JSON is the editable source of truth. A PDF is a shareable snapshot and cannot be re-imported.
