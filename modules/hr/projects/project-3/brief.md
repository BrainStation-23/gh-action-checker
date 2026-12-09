# HR module · Project 3 (Senior): Fleet Management with Rule-Based HR Letters and a Mobile API

**Size:** three to four weeks · ~25 tables · 7 epics · ~45 stories
**Goal:** a company runs its vehicles and drivers: assignments, trips, fuel, maintenance and document expiry. A
rule engine watches these events and HR data, picks the right letter template and emails the letter. Drivers use
a mobile app through a versioned API.

## 1. Users and roles
| Role | Can |
|---|---|
| Driver (mobile) | See own assignment, start and end trips, log fuel and odometer, report incidents, see own letters |
| Fleet Manager | Vehicles, assignments, trips, fuel, maintenance, incidents, reports |
| HR Officer | Drivers' HR data, letter templates, rules, letter approvals |
| Approver | Approve letters and actions marked for approval |
| Admin | Users, roles and permissions, companies, settings |

Fine-grained permissions (for example `letter.approve`, `rule.edit`), assigned to roles; deny by default.

## 2. Functional requirements
### Epic A: Companies, users and drivers
| ID | Requirement | Priority |
|---|---|---|
| FM-FR-01 | Multi-company: every record belongs to one company; users see only their company. | Must |
| FM-FR-02 | Driver profile linked to an employee: licence number, class, expiry date, medical certificate expiry, emergency contact. | Must |

### Epic B: Vehicles and assignments
| ID | Requirement | Priority |
|---|---|---|
| FM-FR-03 | Vehicle register: plate, type, make, model, year, fuel type, capacity, status (active, in maintenance, retired). | Must |
| FM-FR-04 | Vehicle documents with expiry: registration, insurance, fitness, tax token; file upload. | Must |
| FM-FR-05 | Assign a driver to a vehicle for a period; history kept. | Must |

### Epic C: Trips, fuel and incidents (mobile first)
| ID | Requirement | Priority |
|---|---|---|
| FM-FR-06 | Driver starts a trip (vehicle, purpose, start odometer, start location) and ends it (end odometer, end location). | Must |
| FM-FR-07 | Driver logs fuel: litres, amount, odometer, receipt photo. | Must |
| FM-FR-08 | Driver reports an incident: type, description, photos, location, time. | Must |
| FM-FR-09 | Fleet manager reviews trips, fuel logs and incidents; flags anomalies. | Must |
| FM-FR-10 | Mobile app records GPS points during a trip in batches. | Should |

### Epic D: Maintenance
| ID | Requirement | Priority |
|---|---|---|
| FM-FR-11 | Maintenance plans per vehicle by distance or time (for example oil change every 5,000 km or 6 months). | Must |
| FM-FR-12 | Work orders: open, in progress, done, with parts and cost; the vehicle is unavailable while in maintenance. | Must |

### Epic E: Rule engine
| ID | Requirement | Priority |
|---|---|---|
| FM-FR-13 | Rules are data, edited in the UI: a trigger, an AND/OR condition tree, actions, priority, effective from/to, active flag. | Must |
| FM-FR-14 | Triggers: events (trip ended, fuel logged, incident reported, assignment created, work order done) and a daily schedule (expiry checks). | Must |
| FM-FR-15 | Conditions read driver, employee, vehicle, trip and company fields (for example `licence.days_to_expiry <= 30`, `incident.severity == major`, `trip.distance_km > 500`, `employee.service_months < 6`). | Must |
| FM-FR-16 | Actions: generate a letter from a template, email it, notify on mobile, create a task, block an assignment. | Must |
| FM-FR-17 | A rule can be tested against sample data before it is saved ("dry run" showing which rules match and what they would do). | Must |
| FM-FR-18 | Every rule evaluation is logged: rule version, input snapshot, result, actions taken. | Must |

### Epic F: Dynamic HR letters and mail
| ID | Requirement | Priority |
|---|---|---|
| FM-FR-19 | Letter types include: vehicle allocation, licence expiry warning, document expiry notice, incident show-cause, over-speed or misuse warning, maintenance overdue notice, appreciation (no incidents in N months). | Must |
| FM-FR-20 | Templates hold clauses with their own conditions and placeholders from the same fields the rules read. | Must |
| FM-FR-21 | Templates in English and Bangla; the letter uses the employee's language. | Must |
| FM-FR-22 | A company may override a global template; templates and overrides are versioned. | Must |
| FM-FR-23 | Letters marked "needs approval" wait for an approver; others are sent at once. | Must |
| FM-FR-24 | Mail is sent by a worker through a queue, with retries and a delivery log (sent, failed, bounced). | Must |
| FM-FR-25 | Bulk run: generate and mail letters for every match of a rule (for example all licences expiring this month); progress shown; zip download. | Must |
| FM-FR-26 | Each letter carries a QR code; a public page confirms it is genuine without showing private data. | Should |

### Epic G: Mobile API
| ID | Requirement | Priority |
|---|---|---|
| FM-FR-27 | Versioned API (`/api/mobile/v1`), documented in OpenAPI, from which a typed client can be generated. | Must |
| FM-FR-28 | Login with short-lived access token and refresh token; device registration; sign out of one device. | Must |
| FM-FR-29 | Offline first: trips, fuel logs and incidents created offline sync later; each carries a client-generated id so a retry never creates a duplicate. | Must |
| FM-FR-30 | Photo upload by pre-signed URL or chunked upload; size and type checked. | Must |
| FM-FR-31 | Push notifications for new assignments, letters and reminders. | Should |
| FM-FR-32 | A mobile app (any stack: native, Flutter or React Native) covering FM-FR-06 to FM-FR-08 and "my letters". | Must |

## 3. Business rules
| ID | Rule |
|---|---|
| FM-BR-01 | A driver with an expired licence or medical certificate cannot be assigned or start a trip. |
| FM-BR-02 | A vehicle with an expired registration or insurance, or in maintenance, cannot be assigned or used. |
| FM-BR-03 | End odometer must be greater than start odometer and not exceed a configurable daily maximum. |
| FM-BR-04 | Fuel above the vehicle's tank capacity, or fuel efficiency outside a configurable range, is flagged. |
| FM-BR-05 | Rules apply by effective date: re-running a past date uses the rule versions active then. |
| FM-BR-06 | When rules conflict, the higher priority wins; equal priority with conflicting actions is refused on save. |
| FM-BR-07 | The same rule never sends the same letter for the same subject twice in its cool-down period (for example once per 7 days). |
| FM-BR-08 | A sent letter is immutable, stored with its template version, data snapshot and hash. |
| FM-BR-09 | Templates are rendered in a sandbox: no code execution, no file or network access (no server-side template injection). |
| FM-BR-10 | A company's data, rules, templates and letters are never visible to another company. |

## 4. Key acceptance criteria
- **FM-FR-14 / FR-19:** Given a driver whose licence expires in 25 days and a rule "licence expiry within 30 days,
  send warning", when the daily check runs, then one warning letter in the driver's language is emailed, and running
  the check again the next day sends nothing (FM-BR-07).
- **FM-FR-29:** Given a trip created offline and synced twice because of a timeout, then the server has one trip.
- **FM-BR-05:** Given rule v1 until 31 May and v2 from 1 June, when a dry run is made for 20 May, then v1 decides.
- **FM-BR-01:** Given a driver with an expired licence, when they press "Start trip" in the app, then the API refuses
  with a code the app shows as a clear message.

## 5. Non-functional requirements
| ID | Requirement |
|---|---|
| FM-NFR-01 | Bulk run of 1,000 letters finishes within 5 minutes on a laptop, without blocking the API. |
| FM-NFR-02 | Mobile API p95 under 300 ms for trip and fuel endpoints with 100 concurrent drivers (k6 or similar). |
| FM-NFR-03 | Events published through an outbox table so a crash never loses or duplicates an event. |
| FM-NFR-04 | Structured JSON logs with a request id; health and readiness endpoints; rate limiting on login and public pages. |
| FM-NFR-05 | Domain logic coverage at least 80%; CI pipeline runs lint and tests on every push. |
| FM-NFR-06 | Security scan (OWASP ZAP baseline or similar), findings fixed or explained. |

## 6. Data (minimum)
company, user, role, permission, device, employee, driver, vehicle, vehicle_document, assignment, trip,
trip_point, fuel_log, incident, incident_photo, maintenance_plan, work_order, rule, rule_version, rule_condition,
rule_action, rule_run, letter_template, template_version, template_override, clause, generated_letter,
letter_batch, mail_delivery, verification_token, outbox, audit_log.

## 7. Tests the trainer looks for
- Property-based tests for condition evaluation; table-driven tests for every FM-BR rule.
- Tests on both sides of an effective date and of a cool-down period.
- A test proving one company cannot read another's data.
- A template injection test; PDF snapshot tests in English and Bangla.
- Mobile API contract tests from the OpenAPI document; an idempotent sync test.
- Load tests for FM-NFR-01 and FM-NFR-02; a trace matrix from every requirement to its tests.

## 8. Out of scope
Live map tracking dashboards, telematics hardware integration, payroll.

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
