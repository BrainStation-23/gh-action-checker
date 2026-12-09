# Requirements analysis

**BMAD agent:** Analyst

AI-DLC stage: Requirements Analysis. Written from the brief and the answers in
`requirement-verification-questions.md`. The BRD, PRD and SRS beside this file go deeper.

## Intent
Acme Textiles (120 employees) tracks leave in a spreadsheet kept by the HR officer, Nadia. The spreadsheet has
produced wrong balances: it counted weekends (a Thursday to Saturday leave took 3 days instead of 1), it let two
overlapping requests be approved because the first ended the day the second began, a manager approved 4 days when
the employee had 3 left, and the approval letter printed "Dear {{name}}" because of a template typo. The Managing
Director wants a Leave Management system where employees apply and see their balance before submitting, managers
approve or reject only their own team's requests (never their own), balances are always right with weekends not
counted, and an approved request gives a letter that prints Bangla names correctly. It is needed now because the
errors are costing HR time and causing disputes about pay and days owed.

## Scope
**In scope**
- Leave types (name, days per year), created, edited and listed by a manager (LM-FR-01).
- Yearly balance per employee per leave type, shown before submitting (LM-FR-02, LM-FR-03).
- Applying for leave with a working-day count, own requests and balances, cancelling a pending request (LM-FR-03, LM-FR-04).
- Manager approve or reject of direct reports' requests with a comment; balance reduced on approval (LM-FR-05, LM-FR-06).
- One letter template with placeholders, downloadable letter for approved requests (LM-FR-07).
- A small web page, or API with Swagger UI if the trainer allows (LM-FR-08).
- Seeded users, login with email and password, roles Employee and Manager, one manager per employee.
- Overlap, balance and year-end rules, with the API enforcing every rule.

**Out of scope**
- Public holidays calendar, half days, carry forward of unused days, attendance, email notifications.
- Sign-up, password reset, user administration screens (users come from seed data).
- Multiple companies or tenants, payroll integration, mobile apps.

## Stakeholders and users
| Stakeholder or user | Interest | Role in the system |
|---|---|---|
| Employee | Apply quickly, know the balance before submitting, get a letter | Employee |
| Manager (team lead) | Decide on own team's requests fairly; also takes leave themselves | Manager (and Employee for own leave) |
| Nadia, HR officer | Correct balances, no manual spreadsheet fixes, fewer disputes | Manager-level user for leave types; reviewer of data |
| Managing Director | Control and trust in leave numbers | Sponsor; sees results through HR |
| Director/HR top user | Approves requests of the top-level manager | Manager (seeded above the top-level manager) |
| Trainer / reviewer | Checks documents, tests and traceability | Assessor |

## Assumptions and constraints
- Stack: Node.js with NestJS, TypeScript, SQLite (file database; changed from PostgreSQL on 2026-12-09, see `../../audit.md`), OpenAPI at `docs/api/openapi.yaml`; about 2 hours of AI-assisted work.
- Decision D1, year-end crossing: working days are split across both calendar years' balances, and the request is refused if either year's balance is short (LM-E-04). Rationale: each year's allowance is separate, and refusing whole requests would block a normal holiday break.
- Decision D2, weekend: Friday and Saturday (Bangladesh), configurable with env `WEEKEND_DAYS`. ASSUMPTION TO CONFIRM with Nadia: the story's Thursday to Saturday example costing 1 day only works if Friday and Saturday are the weekend.
- Decision D3, "from not in the past" is judged against today's date in Asia/Dhaka (LM-V-03), because all staff work in Bangladesh.
- Decision D4, holidays are out of scope, so a public holiday on a working day still counts as a working day.
- Decision D5, balance is deducted on approval. Pending requests are reserved: available = balance minus pending days, so two pending requests cannot overspend.
- Decision D6, auth: seeded users, JWT bearer login (email and password, bcrypt). Each employee has exactly one manager. A manager is also an employee with their own balances and manager. The top-level manager's requests are approved by a seeded Director/HR user above them.
- About 120 users and a few hundred requests a year; no heavy performance needs.
- Text is UTF-8 end to end.

## Requirement summary
| ID | Requirement | Priority (MoSCoW) | Source |
|---|---|---|---|
| LM-FR-01 | Manager creates, edits and lists leave types (name, days per year) | Must | Brief, Must have |
| LM-FR-02 | Every employee has a yearly balance per leave type | Must | Brief, Must have |
| LM-FR-03 | Employee applies (type, from, to, reason) and sees working days it will use | Must | Brief; Q5, Q6 |
| LM-FR-04 | Employee sees own requests and balances; cancels a pending request | Must | Brief |
| LM-FR-05 | Manager approves or rejects own reports' requests with a comment | Must | Brief; Q9 |
| LM-FR-06 | Approval reduces the balance | Must | Brief; Q6 |
| LM-FR-07 | One letter template with `{{name}}`, `{{type}}`, `{{from}}`, `{{to}}`, `{{days}}`; approved request downloadable as letter | Must | Brief; Q12 |
| LM-FR-08 | Small web page, or API with Swagger UI if trainer allows | Must | Brief; Q3 |
| LM-V-01 to LM-V-05 | Validation rules: leave type name, days per year, dates, reason, 404 for unknown ids | Must | Brief, Validation |
| LM-E-01 to LM-E-09 | Edge cases: weekend-only, exact balance, overlap, year end, own/other approval, non-pending, cancel approved, missing placeholder, Bangla name | Must | Brief, Edge cases |
| LM-H-01 | Weekends are never counted; working days are computed by the server, not the client | Must | Story: spreadsheet counted weekends |
| LM-H-02 | Overlap check includes both end days and covers pending and approved requests | Must | Story: overlap approved |
| LM-H-03 | Balance checked at apply time and again at approval, using available = balance minus pending | Must | Story: 4 days asked with 3 left |
| LM-H-04 | A letter never shows an unreplaced placeholder; a missing value stops generation with a clear error | Must | Story: "Dear {{name}}" |
| LM-H-05 | Year-end requests split across both years' balances; refused if either is short | Must | Story: 28 Dec to 3 Jan |
| LM-H-06 | Approval is atomic: status change and balance deduction succeed together, and two concurrent approvals cannot double-deduct or overspend | Must | Derived |
| LM-H-07 | Top-level manager's requests are decided by a seeded Director/HR user | Must | Derived from LM-E-05 |
| LM-H-08 | Records of other users answer 404 (an employee cannot see another's request) | Must | Brief, common rules |
| LM-H-09 | Error format: 422 with list of invalid fields, 401, 403, 404, 409 | Must | Brief, common rules |
| LM-H-10 | Rejected and cancelled requests free the reservation; balance unchanged | Must | Derived from D5 |
| NFR-01 | Security: bcrypt passwords, JWT on every route except login, role and ownership checked in the API | Must | Q4, Q8 |
| NFR-02 | UTF-8 end to end, Bangla text in names, reasons and letters | Must | LM-V-04, LM-E-09 |
| NFR-03 | One command set starts everything (`npm run setup`, then `npm start`); migrations and invented seed data; `.env.example`, no secrets | Must | Brief, common rules |
| NFR-04 | Every validation rule and edge case has a test named after it | Must | Brief |
| NFR-05 | List pages respond in under 500 ms with seed data | Should | Derived |
| NFR-06 | Web page usable at 375 px width | Could | Derived |

## Risks and open questions
| Risk or question | Impact | What we will do |
|---|---|---|
| Weekend as Friday and Saturday is an assumption; if Nadia means Saturday and Sunday, counts change | High | Make it configurable (`WEEKEND_DAYS`), test both, confirm with Nadia before go-live |
| Public holidays are not excluded, so balances may be reduced more than company policy | Medium | Document as out of scope; note for a later release |
| Timezone: a request made near midnight could be judged past or future wrongly | Medium | Always compute "today" in Asia/Dhaka; test the boundary |
| Concurrent approvals or applies could overspend the balance | High | Exclusive unit of work (in-process mutex plus transaction on single-writer SQLite); test with parallel calls |
| Year-end split makes balance rules complex; next year's balance may not exist yet | Medium | Seed balances for current and next year; refuse with a clear message when missing |
| Bangla text breaks in the letter (font, encoding) | Medium | HTML letter with UTF-8 or embedded Bangla font; test with a Bangla name |
| Top-level manager has no approver | Medium | Seed a Director/HR user above them |
| Changing days per year of a leave type after balances exist | Medium | Default: new value applies to balances created later, existing balances unchanged; confirm with HR |
| AI-generated code may skip rules the story relies on | Medium | Trace matrix and tests per rule and edge case |
