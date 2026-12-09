# HR module · Project 3 (Senior): Fleet Management with Rule-Based HR Letters and a Mobile API

**Time:** about 3 hours, with AI assistance.
**Goal:** vehicles and drivers with expiry dates, trips started and ended from a mobile API, and a small rule
engine that picks a letter template and mails it when a rule matches.

## Roles
Fleet Manager, HR Officer and Driver (seed data), each belonging to one company.

## Must have
| ID | Requirement |
|---|---|
| FM-FR-01 | Companies: every record belongs to one company; users see only their company's data. |
| FM-FR-02 | Vehicles: plate, type, registration expiry, insurance expiry. Drivers: name, licence number, licence expiry, language (en or bn). |
| FM-FR-03 | Fleet manager assigns a driver to a vehicle. |
| FM-FR-04 | Mobile API `/api/mobile/v1`: sign in (access and refresh token), my assignment, start trip (start odometer), end trip (end odometer). |
| FM-FR-05 | Offline sync: trip requests carry a client-generated id; a retry never creates a second trip. |
| FM-FR-06 | Rules stored as JSON and validated: trigger (`daily` or an event such as `trip.ended`), condition (AND/OR of field, operator, value), action (`send_letter` with a template), priority, active flag. |
| FM-FR-07 | Dry run: given a rule and a date, list what would match and which letters would be sent, without sending. |
| FM-FR-08 | Letter templates in English and Bangla with placeholders; the driver's language decides. A matching rule renders the letter and mails it through a queue or worker (Mailpit in development). Example rule: licence expires in 30 days or less → warning letter. |
| FM-FR-09 | Mail log: queued, sent, failed, with retries. |

## Validation
| ID | Rule |
|---|---|
| FM-V-01 | Plate required and unique within the company (case and spaces ignored). |
| FM-V-02 | Expiry dates are valid dates; odometer is a whole number, zero or more. |
| FM-V-03 | Rule JSON checked against a schema: unknown field, operator or action answers 422; condition nesting at most 5 levels. |
| FM-V-04 | A template with an unknown placeholder cannot be saved. |
| FM-V-05 | Driver language is `en` or `bn`. |

## Edge cases
| ID | Case | Expected |
|---|---|---|
| FM-E-01 | Licence or registration expires today | Your rule, written in the SRS (valid through today or not), and tested |
| FM-E-02 | Expired licence, registration or insurance | Cannot be assigned and cannot start a trip (API answers a clear code) |
| FM-E-03 | Dates near midnight Bangladesh time | Stored in UTC; expiry decided in the company's time zone correctly |
| FM-E-04 | Driver starts a second trip while one is open | Refused |
| FM-E-05 | End a trip already ended | 409 |
| FM-E-06 | End odometer equal to or below start | Refused |
| FM-E-07 | Same client id synced twice | One trip; the second call returns the same trip |
| FM-E-08 | An older offline update arrives after a newer one | Does not overwrite the newer data |
| FM-E-09 | Same rule, same driver, same letter within 7 days | Not sent again; exactly 7 days later it is sent (cool-down) |
| FM-E-10 | Two rules with equal priority and conflicting actions | Refused on save |
| FM-E-11 | Mail server down | Retried; after the last retry marked failed, letter kept |
| FM-E-12 | Expired access token; reused refresh token | 401; refresh works once, a reused refresh token is refused |
| FM-E-13 | Template or field value contains `{{7*7}}` or code | Printed as text, never executed (no template injection) |
| FM-E-14 | User asks for another company's vehicle, trip or letter by id | 404 |

## Out of scope
A mobile app (the API is enough), GPS tracking, fuel, maintenance, bulk zip download, QR verification.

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
