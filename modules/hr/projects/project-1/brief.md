# HR module · Project 1 (Junior): Leave Management

**Time:** about 2 hours, with AI assistance.
**Goal:** employees apply for leave, a manager decides, balances stay right, and an approved request produces a letter.

## Roles
Employee and Manager, created by seed data (no sign-up). Each employee has one manager.

## Must have
| ID | Requirement |
|---|---|
| LM-FR-01 | Manager creates, edits and lists leave types: name, days per year. |
| LM-FR-02 | Every employee has a yearly balance per leave type. |
| LM-FR-03 | Employee applies: leave type, from, to, reason. Sees the working days it will use. |
| LM-FR-04 | Employee sees own requests and balances; cancels a pending request. |
| LM-FR-05 | Manager approves or rejects requests of their own reports, with a comment. |
| LM-FR-06 | Approval reduces the balance. |
| LM-FR-07 | One letter template with placeholders `{{name}}`, `{{type}}`, `{{from}}`, `{{to}}`, `{{days}}`; an approved request can be downloaded as a letter (PDF or HTML). |
| LM-FR-08 | A small web page (or API-only with Swagger UI, if the trainer allows) for the flows above. |

## Validation
| ID | Rule |
|---|---|
| LM-V-01 | Leave type name required, unique (case and spaces ignored), at most 50 characters. |
| LM-V-02 | Days per year is a whole number from 1 to 365. |
| LM-V-03 | From and to are valid dates; from is not after to; from is not in the past. |
| LM-V-04 | Reason required, at most 500 characters; Bangla text accepted. |
| LM-V-05 | Unknown leave type or employee id answers 404. |

## Edge cases
| ID | Case | Expected |
|---|---|---|
| LM-E-01 | Request covers only a weekend (0 working days) | Refused |
| LM-E-02 | Days requested equal the remaining balance | Accepted; one more day is refused |
| LM-E-03 | New request starts on the last day of an existing pending or approved request | Refused as overlap |
| LM-E-04 | Request crosses the year end (28 Dec to 3 Jan) | Your choice, written in the SRS: split across both years' balances or refuse |
| LM-E-05 | Manager tries to approve their own request, or a request of someone else's report | 403 |
| LM-E-06 | Approve or reject a request that is no longer pending | 409 |
| LM-E-07 | Cancel an approved request | Refused (only pending requests cancel) |
| LM-E-08 | Template has a placeholder with no value | Clear error; a letter never shows `{{...}}` |
| LM-E-09 | Employee name in Bangla | Saved, listed and printed in the letter correctly |

## Out of scope
Holidays calendar, half days, carry forward, attendance, email.

## Common to every HR task
- Built with AI assistance; you are responsible for every line: read it, test it, fix it.
- Any stack: a REST API with an OpenAPI document (`docs/api/openapi.yaml`), a relational database (PostgreSQL or
  MySQL) with migrations and invented seed data, `docker compose up` to start, `.env.example`, no secrets.
- Errors: 422 with the list of invalid fields, 401 not signed in, 403 not allowed, 404 not found (also for
  another user's or company's records), 409 conflict. The API enforces every rule, not only the UI.
- Text is UTF-8 end to end: Bangla names and text save, list and print correctly.
- Every validation rule and edge case below has at least one unit or API test, named after the case.

## Deliverables (all in `aidlc-docs/`, see the starter's `GUIDE.md`)
1. With **BMAD** agents: requirement analysis, BRD, PRD, SRS, personas, epics, stories with Given/When/Then
   acceptance criteria (at least one failure case per story).
2. With **AWS AI-DLC**: execution plan, architecture with an architecture diagram and a sequence diagram, data
   model with an ERD, code, then the build-and-test summary with a trace matrix (each requirement and edge case
   to its test).
3. A filled-in `README.md`; the rules in `ENGINEERING-RULES.md` for your stack (lint, tests, audit).

Suggested time: 30–40 minutes documents, 1.5–2 hours code and tests, 10 minutes README and push.
Commit as you go; the last commit before the deadline is checked.

## How to submit
Fill in `SUBMISSION.md` (from the starter) with your name, repo, project and stack, commit it, and send the repo
link to the trainer. Permitted stack names and examples: `SUBMISSION-FORMAT.md` in the checker repo.
