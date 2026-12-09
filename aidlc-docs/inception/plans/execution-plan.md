# Execution plan

Done with: AI-DLC

Which AI-DLC stages run and which are skipped, and why.

| Stage | Run or skip | Why |
|---|---|---|
| Workspace detection | Run | Greenfield project: no existing code, so the next stage is requirements |
| Reverse engineering | Skip | No existing code to analyse |
| Requirements analysis | Run | The brief gives ids; edge-case decisions (year-end, weekend, time zone) are recorded here and in the SRS |
| User stories | Run | Done with BMAD agents; each story has Given/When/Then with a failure case |
| Workflow planning | Run | This document |
| Application design | Run | `application-design.md`: architecture, sequence diagram, errors, security |
| Data model | Run | `data-model.md`: ERD, constraints, seed plan |
| Units generation | Run | The system is split into 7 units below, each buildable and testable alone |
| Functional design (per unit) | Run, light | Rules are already fixed in the brief and design; a short note per unit in the build notes |
| NFR requirements and design | Run, light | Concurrency (no double-spend), UTF-8, security and audit are covered in the design; no performance targets at this scale |
| Infrastructure design | Skip | No cloud deployment in scope; SQLite file database, no Docker or server to deploy |
| Code generation | Run | Per unit, tests first where a rule exists |
| Build and test | Run | Lint, strict type check, unit and API tests with coverage, `npm audit`, trace matrix |

Out of scope (from the brief): holidays calendar, half days, carry forward, attendance, email.

## Decisions fixed before coding
- Stack: Node.js 22, NestJS, TypeScript `strict`, SQLite (changed from PostgreSQL on 2026-12-09), **Prisma** (SQL migrations), JWT + bcrypt, class-validator, Swagger to `docs/api/openapi.yaml`, Jest + Supertest, ESLint + Prettier.
- Weekend Friday and Saturday via `WEEKEND_DAYS`; dates are date-only, judged in `Asia/Dhaka`.
- Year-end: split working days over both years; refuse (422) if either year is short.
- Pending reserves balance; approval deducts in one transaction run exclusively (in-process mutex, Prisma transaction, SQLite single writer).
- Overlap against pending and approved, inclusive dates.
- Seeded Director above the top managers; leave type uniqueness on the normalised name.

## Units of work
Order matters: each unit depends on the ones before it. Times are estimates for AI-assisted work.

| # | Unit | Scope | Brief ids | Depends on | Time |
|---|---|---|---|---|---|
| U1 | Foundation | Nest project, strict TS, ESLint, Prettier, env validation, Prisma schema and migrations, seed, error filter, validation pipe, auth (login, JWT, guards), `/health` | base for all; 401, 403 | none | 30 min |
| U2 | Leave types and balances | Leave type create, edit, list (manager), name normalisation, balance rows and creation rules, `GET /balances` | LM-FR-01, LM-FR-02, LM-V-01, LM-V-02, LM-V-05 | U1 | 20 min |
| U3 | Apply and cancel | `working-days` util (weekend, year split), preview, apply with overlap check and reserve, list own, cancel pending | LM-FR-03, LM-FR-04, LM-V-03, LM-V-04, LM-E-01, LM-E-02, LM-E-03, LM-E-04, LM-E-07 | U2 | 35 min |
| U4 | Approval | Inbox, approve, reject with comment, authority and state rules, transaction and locks, audit events, concurrency test | LM-FR-05, LM-FR-06, LM-E-05, LM-E-06 | U3 | 25 min |
| U5 | Letters | Template file, strict placeholder rendering, HTML escaping, letter endpoint, Bangla check | LM-FR-07, LM-E-08, LM-E-09 | U4 | 15 min |
| U6 | Web page | Static page: login, apply with working-days preview, my requests and cancel, manager inbox, letter link | LM-FR-08 | U3, U4, U5 | 20 min |
| U7 | Docs and CI | Export `openapi.yaml`, README, `.env.example`, GitHub Actions, coverage, `npm audit`, build-and-test summary and trace matrix | deliverables | all | 15 min |

Pure logic (the `working-days` util, name normalisation, placeholder renderer) is built in the unit that uses it, but written and tested first and alone.

## Test strategy
- **Rule:** every LM-V-* and LM-E-* has at least one test whose name starts with its id, so the trace matrix can be built from test names.
- **Unit tests (Jest):** working-days (Fri and Sat weekend, Sunday start, year split, weekend only gives 0, inclusive dates); name normalisation; clock ("today" in Dhaka, with a time just before and after midnight Dhaka); letter placeholder check; service rules with a mocked repository.
- **API tests (Supertest) on real SQLite files** (decision of 2026-12-09; earlier PostgreSQL service container, then PGlite): jest's global setup migrates and seeds one template file, and each suite works on its own copy. They cover 401, 403, 404, 409, 422 and the error body shape.
- **Concurrency test:** two approvals and two applies run in parallel on the same balance; exactly one succeeds and the balance never goes negative.
- **Edge-case tests:** LM-E-01 weekend only; LM-E-02 equal to the remaining balance accepted, one more refused; LM-E-03 starts on the last day of an existing request; LM-E-04 28 Dec to 3 Jan split, and refused when either year is short; LM-E-05 own and foreign-report approval gives 403; LM-E-06 second decision gives 409; LM-E-07 cancel approved refused; LM-E-08 missing placeholder value gives an error and no `{{`; LM-E-09 Bangla name saved, listed and printed.
- **Web page:** manual smoke test of each flow (checklist in the build summary); no browser test framework in this scope.
- **Quality gates (CI and local):** `npm run lint`, `npm run build` (strict), `npm test -- --coverage` producing `coverage/lcov.info`, `npm audit --audit-level=high`, and a check that `docs/api/openapi.yaml` is up to date.
- **Definition of done per unit:** endpoints appear in Swagger, tests are green, lint and type check pass, and the unit's checklist item below is ticked.

## Checklist
Legend: [x] done, [~] partly done, [ ] not done. Updated 2026-12-09 to match reality.

### Inception
- [x] Requirement analysis, BRD, PRD, SRS, personas (drafted by AI agents in the BMAD roles; BMAD skills not loaded)
- [x] Epics and stories with Given/When/Then and a failure case each (drafted by an AI agent in the PO role)
- [x] Execution plan (this document)
- [x] Application design with architecture and sequence diagrams
- [x] Data model with ERD
- [ ] Units confirmed with the trainer

### Construction
- [x] U1 Foundation: project, lint, strict TS, migrations, seed, error filter, auth, health (no compose: SQLite needs no database service)
- [x] U2 Leave types and balances: LM-FR-01, LM-FR-02, LM-V-01, LM-V-02, LM-V-05
- [x] U3 Apply and cancel: LM-FR-03, LM-FR-04, LM-V-03, LM-V-04, LM-E-01, LM-E-02, LM-E-03, LM-E-04, LM-E-07
- [x] U4 Approval: LM-FR-05, LM-FR-06, LM-E-05, LM-E-06, concurrency test
- [x] U5 Letters: LM-FR-07, LM-E-08, LM-E-09
- [x] U6 Web page: LM-FR-08
- [~] U7 Docs and CI: done: `docs/api/openapi.yaml`, README, `.env.example`, build summary and trace matrix. NOT done: GitHub Actions CI workflow (Dockerfile and compose dropped with the move to SQLite)

### Build and test
- [x] Lint, strict build and all tests green (248 tests, 17 suites); `coverage/lcov.info` produced
- [x] `npm audit --audit-level=high` clean (20 moderate, 0 high or critical)
- [x] `npm install`, `npm run setup`, `npm start` work from a clean clone (replaces the compose item; no Docker)
- [x] Trace matrix: every LM-FR, LM-V and LM-E id mapped to a test
- [x] No secrets in the repository; `.env.example` complete
- [ ] Final commit and push before the deadline
