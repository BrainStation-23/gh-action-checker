# HR module · Project 1 (Junior): Leave Management System

**Size:** about two weeks · ~10 tables · 3 epics · ~15 stories
**Goal:** employees apply for leave, managers decide, HR configures leave types and holidays, and the system keeps
balances right and issues a letter for every decision.

## 1. Users and roles
| Role | Can |
|---|---|
| Employee | Apply, cancel own pending request, see own balance, history and letters |
| Manager | Everything an employee can; approve or reject requests of direct reports; see team calendar |
| HR Admin | Manage employees, departments, leave types, holidays, letter templates; see all requests and reports |

## 2. Functional requirements
### Epic A: People and setup
| ID | Requirement | Priority |
|---|---|---|
| LM-FR-01 | HR Admin creates, edits and deactivates employees (name, email, department, manager, joining date, employment type). | Must |
| LM-FR-02 | HR Admin manages departments. | Must |
| LM-FR-03 | HR Admin configures leave types: name, days per year, half day allowed, document required after N days, carry forward (yes/no, maximum days), paid/unpaid. | Must |
| LM-FR-04 | HR Admin manages the holiday calendar for a year. | Must |
| LM-FR-05 | On a new year, balances are created per employee and leave type, with carry forward applied. | Must |

### Epic B: Leave requests
| ID | Requirement | Priority |
|---|---|---|
| LM-FR-06 | Employee applies: type, from, to, half day (start/end), reason, attachment when the type requires it. | Must |
| LM-FR-07 | The system shows the working days the request will use before submitting. | Must |
| LM-FR-08 | Employee cancels a pending request; an approved future request can be cancelled and the days return. | Must |
| LM-FR-09 | Manager approves or rejects with a comment; the employee is notified by email. | Must |
| LM-FR-10 | Employee and manager see request history with status filters. | Must |
| LM-FR-11 | Team calendar: who is on leave on which day. | Should |
| LM-FR-12 | HR Admin report: leave taken per employee, type and month; CSV export. | Should |

### Epic C: Letters
| ID | Requirement | Priority |
|---|---|---|
| LM-FR-13 | HR Admin writes letter templates with placeholders `{{employee.name}}`, `{{leave.type}}`, `{{leave.from}}`, `{{leave.to}}`, `{{leave.days}}`, `{{manager.name}}`, `{{decision.comment}}`. | Must |
| LM-FR-14 | Each leave type links an approval template and a rejection template. | Must |
| LM-FR-15 | A decision creates a PDF letter; the employee downloads it and receives it by email. | Must |
| LM-FR-16 | Preview a template with a sample employee before saving. | Should |

## 3. Business rules
| ID | Rule |
|---|---|
| LM-BR-01 | Weekends (configurable) and holidays are not counted; a half day counts 0.5. |
| LM-BR-02 | A request beyond the remaining balance is refused, unless the type is unpaid. |
| LM-BR-03 | A request overlapping another pending or approved request of the same employee is refused. |
| LM-BR-04 | A request longer than the type's "document after N days" needs an attachment. |
| LM-BR-05 | A manager cannot approve their own request; it goes to their manager or HR Admin. |
| LM-BR-06 | Balance is reduced only on approval and restored on cancellation. |
| LM-BR-07 | Carry forward never exceeds the type's maximum. |
| LM-BR-08 | An unknown placeholder or missing value stops letter generation with a clear message; a letter never shows `{{...}}`. |

## 4. Key acceptance criteria
- **LM-FR-06 / BR-01:** Given annual leave of 10 days and a Friday holiday, when I apply Thursday to Monday with
  Saturday and Sunday off, then the request uses 2 days.
- **LM-BR-03:** Given an approved request 5–7 March, when I apply 6–8 March, then it is refused with a message
  naming the overlap.
- **LM-FR-15:** Given an approved request, when I open "My letters", then the approval PDF shows my name (Bangla
  names included) and the exact dates.

## 5. Non-functional requirements
| ID | Requirement |
|---|---|
| LM-NFR-01 | List pages answer under 500 ms with 1,000 employees and 20,000 requests of seed data. |
| LM-NFR-02 | Works on a 375 px wide phone screen. |
| LM-NFR-03 | Unit coverage at least 60%. |

## 6. Data (minimum)
employee, department, user, leave_type, leave_balance, leave_request, holiday, letter_template, generated_letter,
notification_log.

## 7. Tests the trainer looks for
- Unit tests for day counting, overlap, balance, carry forward (every LM-BR rule).
- API tests for each role's allowed and refused actions.
- End-to-end: apply, approve, balance changes, letter downloads.

## 8. Out of scope
Attendance, payroll, multi-level approval chains, mobile app.

---

## Common requirements (every HR project)
| ID | Requirement |
|---|---|
| C-01 | Any stack. A backend REST API described by an OpenAPI document, a web frontend (and a mobile app where stated) and a relational database (PostgreSQL or MySQL) with migrations and seed data. |
| C-02 | `docker compose up` starts everything; a `.env.example` lists every setting with a safe default. No secret in the repository. |
| C-03 | Every API route checks the caller's role; the API refuses what a role may not do, not only the UI. |
| C-04 | Errors answer one JSON shape (`error`, `code`, field errors on validation); no stack traces in responses. |
| C-05 | Passwords hashed (bcrypt or argon2); tokens expire; login is rate limited. |
| C-06 | Seed data is invented (`acme`, `learner-1`, made-up figures); nothing real. |
| C-07 | Lists are paginated and searchable; dates stored in UTC and shown in the user's time zone. |
| C-08 | Unit, API and end-to-end tests run with one command (`make test` or the stack's usual one). |

## Deliverables (BMAD for the business documents, AWS AI-DLC for structure and the rest, all in `aidlc-docs/`)
Follow `GUIDE.md` from the starter kit. In order:
1. With **BMAD** agents (Analyst, PM): requirement analysis, clarifying questions answered, **BRD**, **PRD**,
   **SRS** (`inception/requirements/`).
2. With **BMAD** agents (PM, PO or SM): personas, **epics**, **user stories with Given/When/Then acceptance
   criteria** (`inception/user-stories/`).
3. With **AI-DLC** from here on: execution plan (`inception/plans/`).
4. Architecture with an **architecture diagram** and a **sequence diagram**, and a data model with an **ERD**
   (`inception/application-design/`), as Mermaid blocks or images.
5. Code, per-unit notes (`construction/<unit>/`), then the test plan, results and trace matrix
   (`construction/build-and-test/build-and-test-summary.md`).

Use this brief's IDs in your documents, stories and tests so every requirement traces to a test.

## Engineering rules
Follow `ENGINEERING-RULES.md` from the starter kit: clean code, the linter and formatter for your stack, unit tests
with a coverage report, the dependency audit, security rules, a filled-in `README.md` and, for the backend, an
OpenAPI document at `docs/api/openapi.yaml`.
