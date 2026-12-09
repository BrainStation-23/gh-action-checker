# HR module · Project 2 (Mid): Recruitment System

**Size:** two to three weeks · ~18 tables · 5 epics · ~30 stories
**Goal:** a job opening is approved, published, applied for, moved through a pipeline, interviewed by a panel, and
closed with an offer letter assembled from clauses chosen by conditions.

## 1. Users and roles
| Role | Can |
|---|---|
| Candidate | See open jobs, apply, see own application status (public pages, email link login) |
| Recruiter | Create requisitions and jobs, manage candidates and pipeline, schedule interviews, draft letters |
| Hiring Manager | Approve requisitions and offers, see candidates and scorecards for own jobs |
| Interviewer | See assigned interviews, submit scorecards |
| HR Admin | Users, stages, scorecard templates, letter templates and clauses, employment types |

## 2. Functional requirements
### Epic A: Requisitions and jobs
| ID | Requirement | Priority |
|---|---|---|
| RC-FR-01 | Recruiter raises a requisition (title, department, headcount, grade, employment type, budget range); the hiring manager approves or rejects it. | Must |
| RC-FR-02 | An approved requisition becomes a job; recruiter publishes or closes it. | Must |
| RC-FR-03 | Public careers page lists published jobs with search by department and location. | Must |

### Epic B: Applications
| ID | Requirement | Priority |
|---|---|---|
| RC-FR-04 | Candidate applies with contact details, CV upload and answers to job-specific questions. | Must |
| RC-FR-05 | Duplicate applications (same email, same job) are refused; the same candidate may apply to other jobs. | Must |
| RC-FR-06 | Recruiter searches and filters candidates (job, stage, skills, date); pagination. | Must |
| RC-FR-07 | Candidate sees status through an emailed magic link. | Should |

### Epic C: Pipeline
| ID | Requirement | Priority |
|---|---|---|
| RC-FR-08 | Kanban board per job; drag a card to move stage. | Must |
| RC-FR-09 | Stages and allowed moves are configured by HR Admin (state machine). | Must |
| RC-FR-10 | Every move records who, when and an optional note; history is visible on the candidate. | Must |
| RC-FR-11 | Rejecting at any stage asks for a reason and queues a rejection email. | Must |

### Epic D: Interviews
| ID | Requirement | Priority |
|---|---|---|
| RC-FR-12 | Recruiter schedules an interview with a panel, time, place or video link; invitations are emailed. | Must |
| RC-FR-13 | Each panel member fills a scorecard (criteria from a template, 1–5 score, comment). | Must |
| RC-FR-14 | Hiring manager sees a scorecard summary once all panel members have submitted. | Must |

### Epic E: Letters
| ID | Requirement | Priority |
|---|---|---|
| RC-FR-15 | Letter types: interview invitation, rejection, offer, appointment. | Must |
| RC-FR-16 | A template is an ordered list of clauses; a clause may carry a condition on candidate or offer fields (for example `employment_type == contract`, `grade >= 5`). | Must |
| RC-FR-17 | HR configures leave types per employment type; offer and appointment letters include a generated leave table for that type. | Must |
| RC-FR-18 | Rich text editor with letterhead; preview with sample data. | Must |
| RC-FR-19 | Recruiter drafts an offer; hiring manager approves; the PDF is emailed through a background queue. | Must |
| RC-FR-20 | Templates are versioned; each sent letter keeps the version and data it used. | Must |

## 3. Business rules
| ID | Rule |
|---|---|
| RC-BR-01 | A job cannot be published from an unapproved requisition. |
| RC-BR-02 | Only moves allowed by the state machine succeed (for example no Applied to Hired). |
| RC-BR-03 | An interviewer cannot be booked into two interviews that overlap. |
| RC-BR-04 | CV must be PDF or DOCX, at most 5 MB; files are stored outside the database (object storage such as MinIO) and served through short-lived links. |
| RC-BR-05 | An offer above the requisition's budget range needs the hiring manager's explicit approval note. |
| RC-BR-06 | A clause whose condition fails is left out; a template with no clause for a required section cannot be saved. |
| RC-BR-07 | A sent letter is immutable and stored with a hash; any change is detectable. |
| RC-BR-08 | Hired closes the candidate's other open applications only if the recruiter confirms. |

## 4. Key acceptance criteria
- **RC-FR-16:** Given an offer with employment type contract and grade 6, when the letter is generated, then it
  contains the contract term clause and the vehicle allowance clause, and not the probation clause for permanent staff.
- **RC-FR-20:** Given a sent offer using template v2, when HR saves v3, then re-opening the sent offer shows v2 text unchanged.
- **RC-BR-03:** Given an interviewer booked 10:00–11:00, when another interview 10:30–11:30 is scheduled with them,
  then it is refused naming the clash.

## 5. Non-functional requirements
| ID | Requirement |
|---|---|
| RC-NFR-01 | Emails and PDFs are produced by a worker through a queue (for example Redis); the API never waits for them. Mailpit (or similar) catches mail in development. |
| RC-NFR-02 | Public apply endpoint handles 50 requests per second for one minute without errors (k6 or similar). |
| RC-NFR-03 | Audit log of every change to requisitions, stages, offers and templates. |
| RC-NFR-04 | Unit coverage at least 70%; contract tests against the OpenAPI document. |

## 6. Data (minimum)
user, department, employment_type, employment_type_leave, requisition, job, job_question, candidate, application,
attachment, stage, stage_transition, stage_history, interview, panel_member, scorecard, letter_template,
template_version, clause, clause_condition, offer, generated_letter, email_log, audit_log.

## 7. Tests the trainer looks for
- Table-driven tests for clause conditions (each employment type, both sides of a grade boundary).
- State machine tests for every allowed and refused move.
- End-to-end: apply, drag through stages, interview, scorecards, offer approved and emailed.
- A trace matrix from every RC-FR and RC-BR to its tests.

## 8. Out of scope
Job board integrations, background checks, mobile app.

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
