# Application design

AI-DLC stage: Application Design. Diagrams are Mermaid blocks (GitHub draws them) or images in this folder.

Done with: AI-DLC

Project: Leave Management for Acme Textiles. Requirements: `modules/hr/projects/project-1/brief.md` (LM-FR, LM-V, LM-E ids).

## Architecture
A **modular monolith with a layered design**: one NestJS (Node.js 22, TypeScript `strict`) application, one SQLite database file, one static web page served by the same API. Inside the app every feature is a Nest module with three layers: **controller → service → repository**. Controllers only parse and validate input (class-validator DTOs) and return DTOs; services hold the business rules; repositories are the only code that talks to the database.

Why this style: the scope is one small domain for a 2-hour build; microservices or a separate front-end would add cost with no benefit. Modules keep the code split by feature so each unit of work can be built and tested alone.

Key decisions:
- **ORM: Prisma** with plain-SQL migrations (`prisma migrate`). The migration files are reviewable SQL, so check constraints and the seed can be read by a learner. Serialisation uses `UnitOfWork.runExclusive`: an in-process mutex plus a Prisma interactive transaction (`prisma.$transaction`); SQLite allows one writer at a time (WAL mode and a busy timeout are set at start-up). The database was changed from PostgreSQL to SQLite on 2026-12-09 (see `../../audit.md`). TypeORM was the alternative (native `pessimistic_write`); Prisma was chosen for SQL migrations and typed queries.
- **Dates** are date-only (`DATE`, `YYYY-MM-DD`), judged in the `Asia/Dhaka` time zone. "Today" is computed in Dhaka (`APP_TIMEZONE`), never from the server's zone.
- **Weekend** is Friday and Saturday, set by env `WEEKEND_DAYS=FRI,SAT`. There is no holidays calendar (out of scope).
- **Pending requests reserve balance.** Available = allocated − used − reserved (pending). Approval moves days from reserved to used in one database transaction run exclusively (mutex plus single-writer SQLite), so two approvals cannot spend the same days.
- **Year-end crossing (LM-E-04): split.** Working days are counted per calendar year and charged to each year's balance row (employee × leave type × year). If either year is short, the request is refused with 422.
- **Overlap (LM-E-03):** a new request is refused if any pending or approved request of the same employee shares at least one calendar day (inclusive dates). Checked in the leave-request repository's `create`, inside the exclusive apply transaction, so two simultaneous applies cannot both pass (no database constraint; SQLite has none for ranges).
- **Hierarchy:** every employee has one manager. A seeded Director sits above the top managers, so every manager has a manager; only the Director has none.
- **Leave type identity:** `name_key` = lower-case, trimmed, inner spaces collapsed; unique in the database.

### Architecture diagram
```mermaid
flowchart LR
  subgraph Client
    WEB["Static web page<br/>(HTML + JS, served by API)"]
    SW["Swagger UI /api/docs"]
  end
  subgraph Runtime["Runtime (one Node.js process)"]
    subgraph API["NestJS API (Node.js 22)"]
      MW["Global: ValidationPipe, JwtAuthGuard,<br/>RolesGuard, ExceptionFilter, request logger"]
      AUTH["auth module"]
      EMP["employees module"]
      LT["leave-types module"]
      BAL["balances module"]
      REQ["leave-requests module"]
      LET["letters module"]
      CAL["working-days util<br/>(weekend + year split)"]
      REPO["Repositories (Prisma)"]
    end
    PG[("SQLite file<br/>prisma/data/leave.db")]
  end
  WEB -->|"HTTP JSON + JWT"| MW
  SW --> MW
  MW --> AUTH
  MW --> LT
  MW --> BAL
  MW --> REQ
  MW --> LET
  MW --> EMP
  REQ --> CAL
  REQ --> BAL
  LET --> REQ
  AUTH --> REPO
  EMP --> REPO
  LT --> REPO
  BAL --> REPO
  REQ --> REPO
  LET --> REPO
  REPO -->|"SQL, transactions, in-process mutex"| PG
```

## Components
| Component | Responsibility | Talks to |
|---|---|---|
| auth module | Login with email + password (bcrypt compare), issues a JWT (id, role); `GET /auth/me` and `GET /me` (same result) | employees repository |
| employees module | Read-only: own profile and list of own reports (manager). Employees are created by the seed (no sign-up) | repository |
| leave-types module | Manager creates, edits, lists leave types; validates name (1..50, unique on normalised key) and days per year (1..365). Creating a type creates its balances for the current and next year (LM-FR-02); editing days per year does not change existing balances (SRS LM-SRS-003) | balances service, repository |
| balances module | Owns yearly balance rows (employee × type × year): allocate, read, reserve, release, consume. All changes run inside the exclusive unit of work | repository |
| leave-requests module | Apply, preview, list own, list reports', cancel pending, approve, reject (approvals live in their own module; there is no get-one endpoint). Enforces dates, overlap, balance, authority (LM-E-05) and state rules (LM-E-06, LM-E-07) | working-days util, balances service, repository |
| working-days util | Pure function: counts working days between two dates, skipping `WEEKEND_DAYS`, and returns the count per calendar year. No database | none |
| letters module | Renders the approved request into an HTML letter from one template; strict placeholder check (LM-E-08); escapes HTML so Bangla and special characters print correctly | leave-requests repository |
| common | Exception filter (one error format), guards, decorators, DTO helpers, clock (Dhaka "today") | all modules |
| web page | `public/index.html`, plain JS: login, apply (shows working days via `POST /leave-requests/preview`), my requests, cancel, manager inbox, approve/reject, letter link | API only |
| Repositories | The only code that uses Prisma; join the unit-of-work transaction; `lock*` methods are plain reads that fix the lock order | SQLite |

## API design
Resources, JSON over HTTP, base path `/api/v1`, bearer JWT on everything except `POST /auth/login` and `GET /health`. Full contract: `docs/api/openapi.yaml`, generated from the `@nestjs/swagger` decorators by `npm run openapi:export`.

| Method and path | Role | Purpose | Brief id |
|---|---|---|---|
| POST /auth/login | public | Token | all |
| GET /auth/me, GET /me | any | Current employee | all |
| GET /leave-types | any | List types | LM-FR-01 |
| POST /leave-types | manager | Create | LM-FR-01, LM-V-01, LM-V-02 |
| PATCH /leave-types/{id} | manager | Edit name or days per year | LM-FR-01 |
| GET /balances?year= | any | Own balances for a year | LM-FR-02, LM-FR-04 |
| POST /leave-requests/preview | any | Working days per year and availability; writes nothing | LM-FR-03 |
| POST /leave-requests | any | Apply (a manager is also an employee) | LM-FR-03 |
| GET /leave-requests | any | Own requests | LM-FR-04 |
| GET /leave-requests/inbox | manager | Requests of own reports | LM-FR-05 |
| POST /leave-requests/{id}/cancel | owner | Cancel pending | LM-FR-04, LM-E-07 |
| POST /leave-requests/{id}/approve | manager | Approve with comment | LM-FR-05, LM-FR-06 |
| POST /leave-requests/{id}/reject | manager | Reject with comment | LM-FR-05 |
| GET /leave-requests/{id}/letter | owner or owner's manager | HTML letter (approved only) | LM-FR-07 |
| GET /health | public | Liveness and database check | docs |

Versioning: URL prefix `/api/v1`; a breaking change creates `/api/v2`.

### Error format
One format for every error, produced by a single global exception filter:

```json
{
  "statusCode": 422,
  "error": "Unprocessable Entity",
  "code": "VALIDATION_FAILED",
  "message": "Validation failed",
  "details": [ { "field": "toDate", "message": "toDate must not be before fromDate" } ],
  "path": "/api/v1/leave-requests",
  "timestamp": "2026-12-09T08:30:00.000Z"
}
```

| Status | When |
|---|---|
| 422 | Any invalid field (LM-V-*), 0 working days (LM-E-01), not enough balance in either year (LM-E-02, LM-E-04), overlap (LM-E-03), letter template placeholder without a value (LM-E-08, code `LETTER_TEMPLATE_INVALID`; a letter with `{{...}}` is never returned) |
| 401 | No token, bad token, wrong password (same message for unknown email and wrong password) |
| 403 | Wrong role, or manager acting on own request or on someone else's report (LM-E-05) |
| 404 | Unknown leave type, employee or request id (LM-V-05); also a request the caller may not see |
| 409 | Approve or reject a request that is not pending (LM-E-06); duplicate leave type name (normalised); concurrent change detected |

`details` is present only for field validation errors. Business refusals use a stable `code` (for example `OVERLAP`, `INSUFFICIENT_BALANCE`, `NO_WORKING_DAYS`, `PAST_DATE`, `NOT_PENDING`) so tests and the web page do not parse text. Internal errors return 500 with a generic message; stack traces are only logged.

Decision: overlap and balance problems are 422 (the request is understood but breaks a business rule); 409 is for state conflicts and uniqueness. Cancelling an approved request (LM-E-07) is a state conflict and answers 409 `NOT_PENDING`.

### Main flow
Apply, approve, letter.

```mermaid
sequenceDiagram
  autonumber
  actor E as Employee
  actor M as Manager
  participant W as Web page
  participant C as Controllers + guards
  participant S as LeaveRequestService
  participant B as BalanceService
  participant DB as SQLite
  participant L as LetterService

  E->>W: Fill type, from, to, reason
  W->>C: POST /leave-requests (JWT)
  C->>C: Validate DTO (422 on bad fields)
  C->>S: apply(employeeId, dto)
  S->>S: from not in past (Dhaka today), count working days per year
  S->>DB: runExclusive: take mutex, BEGIN
  S->>DB: find overlap (pending + approved, inclusive dates)
  S->>B: reserve(days per year)
  B->>DB: read balance rows (lock order by year), check allocated - used - reserved
  alt overlap, 0 working days or short balance
    S->>DB: ROLLBACK
    S-->>C: 422 with code
    C-->>W: error format
  else ok
    B->>DB: reserved += days
    S->>DB: INSERT leave_request (pending) + per-year rows + event
    S->>DB: COMMIT
    C-->>W: 201 request with working days
  end

  M->>W: Open inbox, choose approve + comment
  W->>C: POST /leave-requests/{id}/approve (JWT)
  C->>S: approve(managerId, id, comment)
  S->>DB: runExclusive: take mutex, BEGIN, read request
  S->>S: caller is the requester's manager and not the requester (else 403), status pending (else 409)
  S->>B: consume(days per year)
  B->>DB: read balances, reserved -= days, used += days
  S->>DB: status approved, decided_by, decided_at, comment, event
  S->>DB: COMMIT
  C-->>W: 200 approved

  E->>W: Download letter
  W->>C: GET /leave-requests/{id}/letter
  C->>L: render(id, caller)
  L->>S: get approved request (404 or 403 rules)
  L->>L: fill {{name}} {{type}} {{from}} {{to}} {{days}}, escape HTML, fail if any placeholder has no value
  L-->>W: 200 text/html; charset=utf-8
```

Reject and cancel follow the same locking path and call `release` instead of `consume`.

## Security design
- **Authentication:** `POST /auth/login` checks the bcrypt hash (cost 10 or more); returns a JWT (HS256) with `sub` (employee id) and `role`, expiry from `JWT_EXPIRES_IN` (default 8h). `JWT_SECRET` comes from env, at least 32 characters; the app refuses to start without it. Login is rate-limited (`@nestjs/throttler`).
- **Roles and permissions:** `employee` and `manager` (the Director is a manager). `RolesGuard` checks the route role; the service checks object rules: an approver must be the requester's manager and never the requester (LM-E-05). A manager may also apply; their request is decided by their own manager.
- **Hiding records:** reading a request that is not yours and not your report's returns 404, not 403.
- **Input validation:** global `ValidationPipe` (`whitelist`, `forbidNonWhitelisted`, `transform`); DTO rules for LM-V-01..04. The letter escapes all values; the web page uses `textContent`, never `innerHTML`, for user text. Prisma parameterises queries; raw SQL uses tagged templates only.
- **Secrets:** all in env; `.env` is git-ignored; `.env.example` has placeholders only. Seed passwords are one documented dev-only value, hashed in the seed.
- **Other:** `helmet`, CORS same-origin by default, request body limit 100 kb, `npm audit --audit-level=high` in CI. Passwords and tokens are never logged.
- **File uploads:** none in this project.
- **Audit:** every status change writes a row to `leave_request_events` (who, what, when).

## Deployment
- As built: `npm install`, `cp .env.example .env`, `npm run setup` (applies the migrations and the seed to the SQLite file `prisma/data/leave.db`), then `npm run build && npm start` (or `npm run start:dev`). No Docker and no database server. One API process per database file.
- The API serves the web page at `/` and Swagger UI at `/api/docs`; `GET /health` is the health check.
- Environment variables (all in `.env.example`, as built): `DATABASE_URL`, `JWT_SECRET`, `JWT_EXPIRES_IN`, `WEEKEND_DAYS` (default `FRI,SAT`), `TZ` (default `Asia/Dhaka`), `PORT`, `CORS_ORIGINS`, `BODY_LIMIT`, `LOGIN_RATE_LIMIT`, `LOGIN_RATE_WINDOW_SECONDS`. `DATABASE_URL` is `file:./data/leave.db`, relative to the `prisma` folder. The `POSTGRES_*` and `SEED_ON_START` names belonged to an earlier compose plan and do not exist.
- UTF-8 end to end: SQLite text is UTF-8; the letter response sets `Content-Type: text/html; charset=utf-8` and the template has a Bangla-capable font stack (`Noto Sans Bengali`, `Kalpurush`, sans-serif).

### Project folder structure
```
.
├── .env.example
├── package.json
├── tsconfig.json              # "strict": true
├── eslint.config.mjs  .prettierrc
├── (.github/workflows/ci.yml: planned, not built)
├── prisma/
│   ├── schema.prisma
│   ├── migrations/            # SQL files
│   └── seed.ts
├── src/
│   ├── main.ts                # bootstrap, Swagger, static web, pipes
│   ├── app.module.ts
│   ├── config/                # env validation
│   ├── common/                # filters, guards, decorators, clock, working-days util
│   ├── database/              # PrismaService, PrismaUnitOfWork (mutex + transaction), SQLite client
│   ├── auth/                  # controller, service, jwt strategy, dto
│   ├── employees/
│   ├── leave-types/           # controller, service, repository, dto
│   ├── balances/
│   ├── leave-requests/
│   └── letters/               # service, templates/leave-approval.html
├── public/                    # index.html, app.js, styles.css
├── test/                      # *.e2e-spec.ts (Supertest), one file per module
├── src/tools/export-openapi.ts
├── docs/api/openapi.yaml
├── aidlc-docs/                # inception + construction + trace matrix
└── README.md
```
Unit tests sit next to the code (`*.spec.ts`); API tests live in `test/`. Test names carry the case id, for example `LM-E-03 refuses a request starting on the last day of a pending request`.

## Data model
Full model and ERD: `data-model.md`.
