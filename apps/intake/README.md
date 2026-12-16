# Client Training Intake app

Phase 1 of the framework. A static page that an SCTCC intake person fills in during a client interview.

- **Run:** open `index.html` in current Chrome or Edge (from a local folder or a web server such as GitHub Pages).
- **User guide:** [docs/user-guides/intake-user-guide.md](../../docs/user-guides/intake-user-guide.md)
- **Design spec:** approved 2026-12-15 (Claude Doc "Client Training Intake application design spec"); decisions in [DECISION_LOG.md](../../DECISION_LOG.md).

## Files

| File | Purpose |
| --- | --- |
| `index.html` | Page shell and Content Security Policy (blocks all network use) |
| `intake-fields.js` | Every field, label, option, limit, and required rule. Change fields here only. |
| `intake-guidance.js` | Suggested questions, ideas by department, glossary terms, and example answers. Edit wording here. |
| `intake.js` | Form rendering, navigation, review screen, report, save/load/print |
| `../../shared/utilities/` | `dom.js`, `file-io.js`, `validate.js`, `migrate.js` (shared with the Phase 2 proposal app) |
| `../../shared/styles/` | `base.css` (screen) and `print.css` (PDF) |
| `../../shared/schemas/client-intake.schema.json` | Generated JSON Schema |

## Changing a field

1. Edit `intake-fields.js`.
2. If stored data changes shape, bump `SCHEMA_VERSION` and add a migration in `shared/utilities/migrate.js`.
3. Run `node tests/tools/generate-schema.js`, `node tests/tools/make-fixtures.js`, then the tests below.

## Tests

```sh
node tests/unit-tests.js                  # no dependencies
npm install --no-save playwright          # once, test-only
node tests/browser-tests.js               # uses your installed Chrome
```
