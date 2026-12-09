# Audit log
Record each step: date, stage, tool (BMAD agent and command, or AI-DLC), what was asked, what was decided.

## 2026-12-09

Entries are in the order the work happened. Dates are the day of the record; the whole build ran on this one day.

### 1. Requirements and stories (Inception)
- **Stage:** Requirements analysis and User stories. **Tool:** AI agents (Claude) drafting directly. **Honest note:** the
  analyst, PM, PO and architect documents (`requirements.md`, `brd.md`, `prd.md`, `srs.md`, `personas.md`, `epics.md`,
  `stories.md`) were drafted directly by AI agents WITHOUT loading the BMAD agent skills, although the BMAD install exists
  in `_bmad/`. Each file carries its BMAD agent line (Analyst, PM, PO, Architect) as the role the text was written in, not as
  proof that the BMAD agent ran. **Asked:** turn the brief `modules/hr/projects/project-1/brief.md` into requirements,
  stories and acceptance criteria. **Decided:** brief ids LM-FR, LM-V and LM-E are kept as the requirement ids.
- **Decided:** year-end requests are split by working days over both years' balances and refused if either is short
  (D1, LM-E-04); pending requests reserve balance and approval deducts it (D5); one manager per employee and a seeded
  Director above top managers (D6); every question in `requirement-verification-questions.md` answered by the agent on the
  user's behalf from the brief (no live stakeholder).
- **Decided:** the weekend is Friday and Saturday (Bangladesh), configurable by `WEEKEND_DAYS`; public holidays are out
  of scope.

### 2. Workflow planning and application design
- **Tool:** AI-DLC. **Asked:** plan the stages, split the work into units U1 to U7, design the architecture and data
  model. **Decided:** Node.js 22, NestJS, Prisma, PostgreSQL, JWT with bcrypt, Jest and Supertest; 403 for a manager
  deciding their own or a non-report's request (LM-E-05), 404 for other users' records (LM-SRS-021).
- The design documents list Docker compose, a Dockerfile and a CI workflow. These were planned, not built (see 4).

### 3. Test database decision: PGlite
- **Decided:** run all API tests on PGlite (real SQL engine inside Node, no Docker) instead of a PostgreSQL service
  container, so `npm test` works on any machine without setup. The repository layer is the only code touching the
  database, so the same SQL runs against PostgreSQL in production. **Trade-off:** PGlite is not byte-for-byte PostgreSQL;
  row-lock behaviour was checked in the repository tests only as far as PGlite supports it.

### 4. No Docker decision
- **User said:** Docker is not needed right now. **Decided:** no `Dockerfile` and no `docker-compose.yml`; the README
  documents the manual setup (PostgreSQL, `db:migrate`, `db:seed`) and names compose as a documented next step. The
  design and SRS text about `docker compose up` is therefore not yet true; the execution plan marks it open.

### 5. Construction: units built in parallel
- **Tool:** AI-DLC, several AI agents working at the same time on separate files. **Built:** U1 Foundation, U2 Leave
  types and balances, U3 Apply and cancel, U4 Approval, U5 Letters, U6 Web page, in separate agents instead of strictly in
  the order of the plan; one agent owned documentation while others wrote code. Tests were written with the code and name
  the requirement id they prove.
- **Decided:** the API field names are `fromDate` and `toDate`; `GET /api/v1/me` exists beside `GET /api/v1/auth/me`;
  there is no `GET /leave-requests/{id}`; the SRS, the design and the README were reconciled to this on 2026-12-09.

### 6. Verification results (2026-12-09)
- `npm test`: 248 tests passed in 17 suites; coverage statements 92.18%, branches 75.25%, functions 91.83%, lines 93.02%.
- Lint clean; strict build passes; `docs/api/openapi.yaml` exported.
- `npm audit`: 20 moderate, 0 high, 0 critical.
- Trace matrix: every LM-FR-01 to 08, LM-V-01 to 05 and LM-E-01 to 09 has at least one test whose name starts with its id.
  The LM-BR ids are not used by the project.
- `scripts/aidlc_check.py` run at the end; output recorded in the hand-off message.

### 7. Documentation consistency pass (2026-12-09)
- SRS traceability now cites the real stories US-01 to US-17; PRD epics renamed to match the five epics E1 to E5 of
  `epics.md`; the 403 versus 404 decision is written in the SRS; the implemented paths are listed where docs listed
  endpoints; `data-model.md` was changed to match the SRS: editing days per year does not change existing balances.

### Still open
GitHub Actions workflow (Dockerfile and compose dropped, see entry 8); units not confirmed with a trainer; no browser tests; no
final commit (not done by the AI).

### 8. Database decision: SQLite only (2026-12-09)
- **User decided:** the database is SQLite only, replacing PostgreSQL (and PGlite for tests). Earlier entries 2 to 4 are kept
  as history; they describe the PostgreSQL plan.
- **Deviation:** the brief says PostgreSQL or MySQL. SQLite is a deliberate choice by the user, not an oversight.
- **Why acceptable here:** a small internal leave tool with low write volume and one API process; anyone can clone, run and
  test it with `npm install` and nothing else (no Docker, no server); Prisma keeps the repository layer portable.
- **What changed:** Prisma provider `sqlite`, data file `prisma/data/leave.db`, `DATABASE_URL=file:./data/leave.db`;
  migrations `init` and `constraints` (tables rebuilt with CHECK constraints); the overlap rule LM-E-03 is now checked in the
  leave-request repository inside the unit of work (no `btree_gist` exclusion constraint); locking is
  `UnitOfWork.runExclusive` (in-process mutex, Prisma transaction, SQLite single writer, WAL and busy timeout) instead of
  `SELECT ... FOR UPDATE`; tests run on real SQLite files copied from a template made in jest's global setup.
- **Trade-offs:** one API process per database file; no database-level overlap guard; moving to PostgreSQL later needs the
  steps in the README ("Moving to PostgreSQL later"). `npm test`: 248 tests, 17 suites, 92.7% lines.
