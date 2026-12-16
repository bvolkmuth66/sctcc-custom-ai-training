# Project scope

## Mission

Build a reusable framework through which SCTCC Continuing Education can gather a client's workplace AI training needs, develop a proposed course and schedule, obtain management and client approval, and then produce complete, client-specific instructional materials.

The framework centers each engagement on **the client's selected AI platform, employees, real workflows, and desired outcomes**. Duration, homework, delivery, and assessment are set per engagement, not by a fixed template.

## Separation from Project 1

This is Project 2. It is distinct from the general "AI in the Workplace" course (fixed 8-hour instruction, 4-hour homework, four platforms). Repositories, files, decisions, and deliverables stay separate.

## End-to-end workflow

1. **Intake:** an SCTCC intake person interviews the client and completes the Client Training Intake app.
2. **Intake record:** the app saves an editable JSON record and prints an internal intake PDF.
3. **Manager review:** Continuing Education management reviews the intake and assigns an instructor.
4. **Course proposal:** the instructor imports the intake JSON into the Proposal app and drafts a curriculum and schedule.
5. **Proposal outputs:** internal PDF, client-facing PDF, and editable JSON.
6. **Approval:** management approves for client review; the client accepts or requests revisions.
7. **Course development:** only after intake, management approval, and client acceptance.
8. **QA and handoff:** alignment, platform accuracy, security, accessibility, completeness.

## Phases and approval gates

Each phase stops for instructor review before the next begins.

| Phase | Deliverable | Gate |
| --- | --- | --- |
| 1 | Client Training Intake app | Design spec approved, then built app approved |
| 2 | Proposal app | Design approved, then built app approved |
| 3 | Course development framework | Framework validated with synthetic scenarios |
| 4 | Integration, guides, QA | Final instructor approval before live use |

## Out of scope

- Real client courses before an approved proposal exists.
- Any backend, database, login, email integration, or external AI service in the initial release.
- Changes to the Project 1 course.
