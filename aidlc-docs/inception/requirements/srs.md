# Software Requirements Specification (SRS)

**BMAD agent:** PM with Architect

The engineering view: precise, testable requirements. Each ID here is traced to stories and tests.

## 1. Introduction
### Purpose
This document specifies the Leave Management system for Acme Textiles (120 employees): leave types, yearly balances, leave requests, manager decisions and the leave letter. Source of truth for scope is `modules/hr/projects/project-1/brief.md`; every LM-FR, LM-V and LM-E id of the brief is traced in section 7.

### Definitions
| Term | Meaning |
|---|---|
| Working day | A calendar day that is not a weekend day. Weekend days are set by the env variable `WEEKEND_DAYS`; assumption A1 below. |
| Balance | Days per year granted for one employee, one leave type and one calendar year, minus days of Approved requests. |
| Pending reserve | Working days of Pending requests; they are held against the balance. |
| Available | Balance minus Pending reserve. |
| Request status | Pending, Approved, Rejected, Cancelled. |
| Manager | The one employee set as `manager_id` of an employee. Also the role name of a user who decides requests. |
| Director | Seeded top approver with no manager; manager of all top-level managers. |
| Today | The current date in the Asia/Dhaka time zone. |
| Error format | JSON `{ "error": string, "code": string, "fields": [ { "field": string, "message": string } ] }`; `fields` is empty except for 422. |

### Assumptions
- A1. Weekend is Friday and Saturday (Bangladesh), default `WEEKEND_DAYS=FRI,SAT`; it can be changed by env value. Public holidays are not modelled (out of scope).
- A2. Whole days only; no half days. Dates are calendar dates without time.
- A3. Balances are per calendar year and are created by seed for the current and the next year. A year without a balance row counts as 0 available.
- A4. There is no sign-up. Users, roles, manager links, leave types and balances come from seed data. Nadia (HR Officer) is seeded as a Manager and has no extra role.
- A5. Rejected and Cancelled requests release their reserve. Balance is only reduced on approval.

## 2. Overall description
### Product context
A single REST API (NestJS, TypeScript) backed by a SQLite file database (`prisma/data/leave.db`). As built, it is set up with `npm run setup` (migrations and seed) and started with `npm run build && npm start` or `npm run start:dev`; no Docker and no database server (user decision of 2026-12-09, see `../../audit.md`). A small static web page and Swagger UI call the API. There is no email, no external identity provider and no file storage; letters are produced on request. Users are the Employee, Manager, HR Officer and Director.

### User classes and permissions
| Role | Permissions |
|---|---|
| Employee | Sign in; apply for leave; list own requests and balances; cancel own Pending request; download the letter of own Approved request. |
| Manager | Everything an Employee may do (as an applicant); create, edit and list leave types; list, approve and reject requests of own direct reports. Never own requests. |
| HR Officer (Nadia) | A seeded user with the Manager role; same permissions as Manager. No separate role in the MVP. |
| Director | A seeded user with the Manager role and no manager; approves requests of top-level managers. |

Each employee has exactly one manager. The manager chain ends at the Director, so nobody approves their own request.

### Operating environment
Node.js 22, NestJS, TypeScript, SQLite via Prisma (no database server, no Docker). Tests run on real SQLite files and need nothing extra. Browsers: current Chrome, Edge, Firefox and Safari, including a 375 px wide mobile screen. Time zone for date rules: Asia/Dhaka (UTC+6, no daylight saving). Database and API use UTF-8.

## 3. Functional requirements
| ID | Requirement (the system shall …) | Input | Output | Business rule |
|---|---|---|---|---|
| LM-SRS-001 | authenticate a user by email and password and return a signed JWT | email, password | 200 `{ token, user }`; 401 on wrong credentials | Passwords are stored as bcrypt hashes. All other routes require the token (401 without). |
| LM-SRS-002 | let a Manager create a leave type | name, daysPerYear | 201 leave type; 422 with field list | BR-01 name rule; BR-02 days rule; LM-FR-01 |
| LM-SRS-003 | let a Manager edit a leave type | id, name, daysPerYear | 200 leave type; 404 unknown id; 422 | Same rules as LM-SRS-002; the name must stay unique excluding itself. Changing daysPerYear does not alter existing balances. |
| LM-SRS-004 | let a Manager list leave types; let an Employee read them | none | 200 list | Creating and editing is Manager only; an Employee gets 403. |
| LM-SRS-005 | keep a yearly balance per employee, leave type and year | seed data | balance rows | LM-FR-02; unique (employee, type, year); never below 0. |
| LM-SRS-006 | list the signed-in employee's balances with entitlement, used, pending and available | year (optional, default current) | 200 list | Available = entitlement − used − pending. Another employee's id answers 404. |
| LM-SRS-007 | calculate working days for a date range | from, to | integer count | BR-03; weekend days from `WEEKEND_DAYS` are not counted; the range is inclusive. |
| LM-SRS-008 | let an Employee preview the working days of a range before applying | leaveTypeId, from, to | 200 `{ workingDays, perYear[] }` | Same calculation as LM-SRS-007; no data is stored; validation of dates applies. |
| LM-SRS-009 | let an Employee create a leave request | leaveTypeId, from, to, reason | 201 request with status Pending and working days; 404 unknown type; 422 field list | BR-04 to BR-09; request belongs to the signed-in employee; response includes workingDays. |
| LM-SRS-010 | refuse a request with 0 working days | from, to | 422 on `from`/`to` | LM-E-01; a range of only weekend days is refused. |
| LM-SRS-011 | accept a request whose working days equal Available and refuse one more day | days, available | accepted at equal; 422 on `to` above | LM-E-02; refused when working days > Available. |
| LM-SRS-012 | refuse a request that overlaps another Pending or Approved request of the same employee | from, to | 422 on `from`/`to` with code OVERLAP | LM-E-03; ranges are inclusive, so a new request starting on the last day of an existing one is an overlap. Rejected and Cancelled are ignored. |
| LM-SRS-013 | handle a range that crosses the year end by splitting working days across both years' balances | from, to | request with per-year days | BR-10 (decision D1): split; if either year is short the whole request is refused. |
| LM-SRS-014 | let an Employee list own requests with status, days and decision comment | status filter (optional) | 200 list | LM-FR-04; another employee's request id answers 404. |
| LM-SRS-015 | let an Employee cancel own Pending request | request id | 200 request with status Cancelled | BR-11; releases the reserve; Approved, Rejected or Cancelled request is refused with 409 code `NOT_PENDING_CANCEL` (LM-E-07). |
| LM-SRS-016 | let a Manager list requests of own direct reports | status filter (optional) | 200 list | LM-FR-05; no one else's reports are returned. |
| LM-SRS-017 | let a Manager approve a Pending request of a direct report | request id, comment | 200 request Approved | BR-12; reduces each year's balance by its days (LM-FR-06) in one transaction with the status change. |
| LM-SRS-018 | let a Manager reject a Pending request of a direct report | request id, comment | 200 request Rejected | BR-12; comment required; releases the reserve; balance unchanged. |
| LM-SRS-019 | refuse a decision by a Manager on own request or on a request of an employee who is not their report | request id | 403 | LM-E-05; the check uses the request's employee, never a client-sent value. |
| LM-SRS-020 | refuse approve or reject on a request that is not Pending | request id | 409 | LM-E-06; two simultaneous decisions leave exactly one winner (exclusive unit of work: in-process mutex plus transaction). |
| LM-SRS-021 | answer 404 for an unknown leave type, employee or request id, and for another user's records | id | 404 | LM-V-05; also used so that existence of others' records is not leaked. |
| LM-SRS-022 | keep one letter template with placeholders `{{name}}`, `{{type}}`, `{{from}}`, `{{to}}`, `{{days}}` | template file | HTML | LM-FR-07; the template is HTML stored with the application. |
| LM-SRS-023 | let the applicant or the applicant's manager download the letter of an Approved request as HTML | request id | 200 `text/html; charset=utf-8` | LM-FR-07; any other state answers 409 `NOT_APPROVED`; any other user answers 404. |
| LM-SRS-024 | refuse to render a letter if any placeholder has no value, and never output `{{` | request id | 422 `LETTER_MISSING_VALUE` listing the missing field | LM-E-08; the check runs after substitution; text is HTML-escaped. |
| LM-SRS-025 | save, list and print Bangla text correctly | name, reason | same text back, letter shows it | LM-E-09; UTF-8 end to end; the letter declares charset UTF-8. |
| LM-SRS-026 | serve a small static web page covering sign-in, apply, my requests and balances, team requests, leave types | browser | HTML page | LM-FR-08; works at 375 px; calls only the public API; also expose Swagger UI. |
| LM-SRS-027 | seed users, roles, one manager per employee, the Director, leave types and balances | `npm run setup` | seeded database | A4; invented data only; includes Bangla names; includes a Director above top managers. |
| LM-SRS-028 | return every error in the single error format | any failing call | `{ error, code, fields[] }` | 422 field list, 401, 403, 404, 409. |

### Business rules
| ID | Rule |
|---|---|
| BR-01 | Leave type name is required, at most 50 characters, unique when case and surrounding or repeated spaces are ignored (LM-V-01). |
| BR-02 | Days per year is a whole number from 1 to 365 (LM-V-02). |
| BR-03 | Working days = days in [from, to] inclusive, minus days whose weekday is in `WEEKEND_DAYS`. |
| BR-04 | From and to are valid calendar dates (YYYY-MM-DD); from is not after to (LM-V-03). |
| BR-05 | From is not before Today in Asia/Dhaka (LM-V-03). |
| BR-06 | Reason is required, at most 500 characters, Bangla accepted (LM-V-04). Length counts characters, not bytes. |
| BR-07 | Working days must be at least 1 (LM-E-01). |
| BR-08 | Working days must not exceed Available for the year (LM-E-02). |
| BR-09 | No overlap with the employee's other Pending or Approved requests (LM-E-03). |
| BR-10 | Year-end decision D1 below. |
| BR-11 | Only Pending requests can be cancelled, and only by their owner (LM-E-07). |
| BR-12 | Only the employee's manager decides; the decision needs a comment of at most 500 characters on reject, optional on approve (LM-E-05). |

### Decision D1 (LM-E-04): requests that cross the year end
Decision: SPLIT. A request from 28 December to 3 January is not refused. Its working days are counted per calendar year: those on or before 31 December use the first year's balance, those from 1 January use the next year's balance. The request is accepted only if both years have enough Available days; if either year is short, the whole request is refused with 422 and the message says which year is short. Pending reserves and the approval deduction are done per year. The reason: staff often take leave around the new year, and refusing would force them to file two requests. Example (weekend Friday and Saturday): 28 Dec 2026 (Monday) to 3 Jan 2027 (Sunday) has 4 working days in 2026 (28, 29, 30, 31 Dec) and 1 in 2027 (3 Jan; 1 and 2 Jan are Friday and Saturday). It needs 4 available days in 2026 and 1 in 2027.

### Decision D2 (LM-E-05 against LM-SRS-021): 403 or 404
Two rules touch authority. LM-SRS-019 (LM-E-05): a Manager who approves or rejects their own request, or the request of someone who is not their direct report, gets **403** (the request exists and is visible to the system, the caller is simply not allowed to decide it). LM-SRS-021 (LM-V-05): an id that does not exist, and another user's record that the caller has no right to read (an employee's request, balance or letter), gets **404** so that the existence of others' records is not revealed. Implemented as: the decision endpoints (`approve`, `reject`) answer 403 for a wrong approver; read and cancel endpoints and the letter answer 404 for any record that is not the caller's (or, for the letter, the owner's manager's). Tests: `LM-E-05` and `LM-V-05` names in the trace matrix.

## 4. External interfaces
### User interface
One static page with five areas: Sign in; Apply (type, from, to, reason, working days preview, available balance); My requests (list, cancel, download letter); My balances; Manager area (team requests with approve and reject plus comment, leave types create and edit). Shows the API error list next to the matching field. Works at 375 px width.

### API
Base path `/api/v1`, JSON over HTTP, UTF-8. Implemented routes (the contract is `docs/api/openapi.yaml`): `POST /auth/login`, `GET /me`, `GET /auth/me`, `GET /leave-types`, `POST /leave-types`, `PATCH /leave-types/{id}`, `GET /balances`, `POST /leave-requests/preview`, `POST /leave-requests`, `GET /leave-requests`, `POST /leave-requests/{id}/cancel`, `GET /leave-requests/inbox`, `POST /leave-requests/{id}/approve`, `POST /leave-requests/{id}/reject`, `GET /leave-requests/{id}/letter`, and `GET /health` (outside the prefix). Request fields are `fromDate`, `toDate`, `leaveTypeId` and `reason` (the table above says `from` and `to` for short). There is no `GET /leave-requests/{id}`. Authentication by `Authorization: Bearer` followed by the JWT from `POST /api/v1/auth/login`; roles checked on every route. Status codes: 200, 201, 401, 403, 404, 409, 422. The contract lives in `docs/api/openapi.yaml`; Swagger UI at `/api/docs`. Dates are ISO `YYYY-MM-DD`. Error body is the format defined in section 1.

### Other systems
None. No email (out of scope), no file storage, no external HTTP calls. Configuration via env: `DATABASE_URL`, `JWT_SECRET`, `JWT_EXPIRES_IN`, `WEEKEND_DAYS`, `TZ=Asia/Dhaka`, all in `.env.example` with no real secret.

## 5. Non-functional requirements
| ID | Requirement | How it is verified |
|---|---|---|
| LM-SRS-NFR-01 | List and balance endpoints answer in under 500 ms with the seed data. | Timed API test or a simple load script on the seeded database. |
| LM-SRS-NFR-02 | Every route checks token and role; passwords are bcrypt hashes; no secrets are committed. | API tests for 401 and 403 on every route; secret scan; code review. |
| LM-SRS-NFR-03 | The web page works at 375 px and shows the working days before submit. | Manual check at 375 px; a UI or API test for the preview. |
| LM-SRS-NFR-04 | UTF-8 end to end; Bangla names, reasons and letters round-trip unchanged. | LM-E-09 test through API and letter. |
| LM-SRS-NFR-05 | The API enforces every rule independently of the UI. | Each rule has an API test that does not use the page. |
| LM-SRS-NFR-06 | Met without Docker (user decision): migrations and seed start with one command, `npm run setup` (`npm run db:migrate` and `npm run db:seed` separately). | Manual run on a clean checkout. |
| LM-SRS-NFR-07 | OpenAPI document matches the implemented routes and error format. | Lint of `docs/api/openapi.yaml`; contract test or manual diff. |
| LM-SRS-NFR-08 | Concurrent decisions or requests never overdraw a balance or double decide. | Test with two parallel calls; one succeeds, one gets 409 or 422. |
| LM-SRS-NFR-09 | Lint, unit and API tests and a dependency audit pass as set in `ENGINEERING-RULES.md`. | CI or local run of the commands. |

## 6. Data requirements
Main entities: User (id, name in UTF-8, email, password hash, role, manager_id), LeaveType (id, name, normalised name unique, days_per_year), Balance (employee, leave type, year, entitlement, used), LeaveRequest (id, employee, leave type, from, to, reason, status, decided_by, decision_comment, decided_at), LeaveRequestDay (request, year, working days) to hold the per-year split. Pending reserve is computed from Pending requests; used is increased on approval. Requests are kept forever (no deletion; Cancelled and Rejected stay visible). Dates are stored as DATE and timestamps in UTC. The full model and ERD are in `../application-design/data-model.md`.

## 7. Traceability
Story ids are those of `../user-stories/stories.md` (US-01 to US-17, whose own coverage table maps each LM id to its stories). Test names start with the LM id; the generated trace matrix with test names is in `../../construction/build-and-test/build-and-test-summary.md`.

| Requirement | Stories | Tests |
|---|---|---|
| LM-SRS-001, 028 (sign in, error format; supports all LM-FR) | US-01 | auth and error-format tests (names stated in the build-and-test summary) |
| LM-SRS-002, 003, 004 (LM-FR-01) | US-03, US-04 | `LM-FR-01` create, edit, list leave type tests |
| LM-SRS-002, 003 (LM-V-01) | US-03, US-04 | `LM-V-01` name required, duplicate ignoring case and spaces, 51 characters |
| LM-SRS-002, 003 (LM-V-02) | US-03, US-04 | `LM-V-02` days 0, 366, 1.5, 1 and 365 |
| LM-SRS-005, 006, 027 (LM-FR-02) | US-02, US-05, US-08, US-10 | `LM-FR-02` balances per type and year |
| LM-SRS-007, 008, 009 (LM-FR-03) | US-06, US-07, US-08, US-09, US-10 | `LM-FR-03` apply and preview |
| LM-SRS-009 (LM-V-03) | US-06 | `LM-V-03` invalid date, from after to, from in the past (Asia/Dhaka) |
| LM-SRS-009 (LM-V-04) | US-07 | `LM-V-04` empty reason, 501 characters, Bangla reason |
| LM-SRS-021 (LM-V-05) | US-01, US-04, US-06, US-11 | `LM-V-05` unknown type and employee 404 |
| LM-SRS-014, 015, 006 (LM-FR-04) | US-11, US-12 | `LM-FR-04` own requests, balances, cancel pending |
| LM-SRS-016, 018, 017 (LM-FR-05) | US-13, US-14, US-15 | `LM-FR-05` approve and reject with comment, own reports only |
| LM-SRS-017 (LM-FR-06) | US-13, US-15 | `LM-FR-06` balance reduced on approval |
| LM-SRS-022, 023 (LM-FR-07) | US-16 | `LM-FR-07` letter downloaded for Approved request |
| LM-SRS-026 (LM-FR-08) | US-01, US-17 | `LM-FR-08` page smoke test and Swagger UI reachable |
| LM-SRS-010 (LM-E-01) | US-06 | `LM-E-01` weekend only request refused |
| LM-SRS-011 (LM-E-02) | US-08 | `LM-E-02` equal to balance accepted, one more refused |
| LM-SRS-012 (LM-E-03) | US-09 | `LM-E-03` starts on last day of existing request |
| LM-SRS-013 (LM-E-04, decision D1) | US-10 | `LM-E-04` 28 Dec to 3 Jan split; short in either year refused |
| LM-SRS-019 (LM-E-05) | US-14 | `LM-E-05` own request and non-report request answer 403 |
| LM-SRS-020 (LM-E-06) | US-15 | `LM-E-06` decide a non-pending request answers 409 |
| LM-SRS-015 (LM-E-07) | US-12 | `LM-E-07` cancel approved refused |
| LM-SRS-024 (LM-E-08) | US-16 | `LM-E-08` missing placeholder value gives a clear error; no `{{` in output |
| LM-SRS-025 (LM-E-09) | US-02, US-07, US-16 | `LM-E-09` Bangla name saved, listed, printed |
| LM-SRS-NFR-01 to 09 | all | named in the build-and-test summary |
