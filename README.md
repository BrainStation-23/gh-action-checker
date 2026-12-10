# Acme Leave Management

A leave management API and small web page for Acme Textiles (120 employees). Employees apply for leave and see the
working days a request will use before they submit. Managers approve or reject only their own team's requests. Balances
stay correct, and every approved request can be downloaded as a letter. It replaces paper forms and chat messages.

## Features

- Leave types (name, days per year) created, edited and listed by managers (LM-FR-01).
- A yearly balance per employee, leave type and year; entitlement, used, pending and available are shown (LM-FR-02).
- Apply for leave with a working-day preview; weekends are not counted (LM-FR-03).
- Own requests and balances; cancel a pending request (LM-FR-04).
- Approve or reject with a comment, only for your own direct reports; approval reduces the balance (LM-FR-05, LM-FR-06).
- A leave letter in HTML from one template, with Bangla names and reasons printed correctly (LM-FR-07).
- A static web page at `/` and Swagger UI at `/api/docs` (LM-FR-08).
- One error format for every failure, with a field list for validation errors (401, 403, 404, 409, 422).

## Tech stack

| Part     | Choice                                     | Why                                                                                       |
| -------- | ------------------------------------------ | ----------------------------------------------------------------------------------------- |
| Backend  | Node.js 22, NestJS 11, TypeScript `strict` | Modules, guards and validation pipes fit the role and rule checks                         |
| Frontend | One static page, plain JavaScript and CSS  | The brief asks for a small page or Swagger; no build step, no inline scripts (strict CSP) |
| Database | SQLite with Prisma (SQL migrations)        | One file, no server; an in-process lock plus a transaction keeps balances correct         |
| Auth     | JWT (HS256) and bcrypt                     | Seeded users, no sign-up                                                                  |
| Tests    | Jest, Supertest, real SQLite files         | Each suite gets a copy of a migrated, seeded template file; no server, no Docker          |
| Quality  | ESLint, Prettier, `npm audit`              | Rules in `ENGINEERING-RULES.md`                                                           |

## Architecture

A single NestJS application. Controllers call services; services hold the rules; repositories are the only code that
touches the database. Modules: auth, employees, leave-types, balances, leave-requests, approvals, letters, web, health.
Pending requests reserve balance; approval moves the days from reserved to used in one transaction, run one at a time (in-process lock, Prisma transaction, SQLite single writer). A
request across the year end is split by working days over both years. The full design, sequence diagrams and data model:
[`aidlc-docs/inception/application-design/application-design.md`](aidlc-docs/inception/application-design/application-design.md)
and [`data-model.md`](aidlc-docs/inception/application-design/data-model.md).

## Getting started

### Prerequisites

Node.js 22 or newer and npm. Nothing else: the database is a SQLite file created by `npm run setup`
(`prisma/data/leave.db`). No Docker and no database server.

### Setup

```bash
npm install                 # also runs prisma generate
cp .env.example .env        # then set JWT_SECRET to 32+ characters (generate one below)
node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
npm run setup               # applies the migrations and loads the seed data
npm run build && npm start  # or: npm run start:dev
```

Open:

- Web page: `http://localhost:3000/`
- Swagger UI: `http://localhost:3000/api/docs`
- Health check: `http://localhost:3000/health`

### Seeded logins

Invented users from `src/seed/seed-data.ts`. The shared development password is `DEV_SEED_PASSWORD` in that file (it is
not repeated here).

| Email                                  | Role     |
| -------------------------------------- | -------- |
| `farhana.rahman@acme-textiles.example` | manager  |
| `tanvir.ahmed@acme-textiles.example`   | manager  |
| `nusrat.jahan@acme-textiles.example`   | manager  |
| `rakib.hasan@acme-textiles.example`    | employee |
| `sumaiya.akter@acme-textiles.example`  | employee |
| `michael.turner@acme-textiles.example` | employee |
| `emily.carter@acme-textiles.example`   | employee |
| `zahid.islam@acme-textiles.example`    | employee |

### Why SQLite

The brief names PostgreSQL or MySQL; SQLite is a deliberate choice for this delivery, so that anyone can clone, run and
test it with `npm install` and nothing else. It is acceptable here because the load is small and every multi-step change
(apply, approve, reject, cancel) runs through `UnitOfWork.runExclusive`: an in-process mutex, a Prisma interactive
transaction, and SQLite's single writer (WAL mode and a busy timeout are set at start-up). The no-overspend rule is also a
`CHECK` constraint. The no-overlap rule (LM-E-03) is checked in the leave-request repository inside that same exclusive
unit. This is safe for one API process; several API processes on one file are not supported.

### Moving to PostgreSQL later

Change `provider` in `prisma/schema.prisma` to `postgresql` and `DATABASE_URL` to a PostgreSQL URL, regenerate the
migrations (keep the check constraints from `prisma/migrations/*_constraints`), restore row locks (`SELECT ... FOR UPDATE`
in the `lock*` repository methods) and optionally an exclusion constraint for overlap, and run tests against a PostgreSQL
service.

### Environment variables

All are read and validated at start-up (`src/config/app-config.ts`); a bad value stops the app with a clear message.
`.env.example` lists every one of them except `NODE_ENV`.

| Name                        | Purpose                                                               | Default                                   |
| --------------------------- | --------------------------------------------------------------------- | ----------------------------------------- |
| `DATABASE_URL`              | SQLite file URL (required)                                            | `file:./data/leave.db` in `.env.example`  |
| `JWT_SECRET`                | Signing secret, at least 32 characters (required)                     | placeholder in `.env.example`; replace it |
| `JWT_EXPIRES_IN`            | Token lifetime such as `30m`, `8h`, `7d`                              | `8h`                                      |
| `WEEKEND_DAYS`              | Weekend days, codes or names, comma separated                         | `FRI,SAT`                                 |
| `TZ`                        | IANA time zone used to decide what "today" is                         | `Asia/Dhaka`                              |
| `PORT`                      | HTTP port                                                             | `3000`                                    |
| `CORS_ORIGINS`              | Comma separated allowed browser origins; empty means same-origin only | empty                                     |
| `BODY_LIMIT`                | Largest request body                                                  | `100kb`                                   |
| `LOGIN_RATE_LIMIT`          | Login attempts allowed per window and client address                  | `10`                                      |
| `LOGIN_RATE_WINDOW_SECONDS` | Length of that window                                                 | `60`                                      |
| `NODE_ENV`                  | `development`, `test` or `production`                                 | `development`                             |

## Usage

Open `http://localhost:3000/` for the web page or `http://localhost:3000/api/docs` for Swagger UI (try the calls
there with the Authorize button). The OpenAPI document is `docs/api/openapi.yaml`.

### Seeded users

All data is invented. Every seeded account uses one development password, defined in `src/seed/seed-data.ts` (stored
only as a bcrypt hash in the database) and also given in `aidlc-docs/construction/web-smoke-checklist.md`. It is for
local development only; never use it anywhere else.

| Email                                  | Name            | Role                                | Manager |
| -------------------------------------- | --------------- | ----------------------------------- | ------- |
| `farhana.rahman@acme-textiles.example` | Farhana Rahman  | Director (manager role, no manager) | none    |
| `tanvir.ahmed@acme-textiles.example`   | Tanvir Ahmed    | Manager (production)                | Farhana |
| `nusrat.jahan@acme-textiles.example`   | Nusrat Jahan    | Manager (merchandising)             | Farhana |
| `rakib.hasan@acme-textiles.example`    | রাকিব হাসান     | Employee                            | Tanvir  |
| `sumaiya.akter@acme-textiles.example`  | সুমাইয়া আক্তার    | Employee                            | Tanvir  |
| `michael.turner@acme-textiles.example` | Michael Turner  | Employee                            | Nusrat  |
| `emily.carter@acme-textiles.example`   | Emily Carter    | Employee                            | Nusrat  |
| `zahid.islam@acme-textiles.example`    | মোঃ জাহিদ ইসলাম | Employee                            | Nusrat  |

Leave types: Annual (20 days), Sick (10), Casual (7), Unpaid (30). Balances exist for the current and the next year.

### Main API calls

Base path `/api/v1`. Set `DEV_PASSWORD` to the seed password first.

```bash
# 1. Sign in as an employee and keep the token
TOKEN=$(curl -s localhost:3000/api/v1/auth/login -H 'Content-Type: application/json' \
  -d "{\"email\":\"`rakib.hasan@acme-textiles.example`\",\"password\":\"$DEV_PASSWORD\"}" | jq -r .token)

# 2. My balances, then the leave types
curl -s localhost:3000/api/v1/balances -H "Authorization: Bearer $TOKEN"
curl -s localhost:3000/api/v1/leave-types -H "Authorization: Bearer $TOKEN"

# 3. Preview the working days, then apply (use a leaveTypeId from step 2 and a future date)
curl -s localhost:3000/api/v1/leave-requests/preview -H "Authorization: Bearer $TOKEN" \
  -H 'Content-Type: application/json' \
  -d '{"leaveTypeId":"TYPE_ID","fromDate":"2027-03-07","toDate":"2027-03-11"}'
curl -s localhost:3000/api/v1/leave-requests -H "Authorization: Bearer $TOKEN" \
  -H 'Content-Type: application/json' \
  -d '{"leaveTypeId":"TYPE_ID","fromDate":"2027-03-07","toDate":"2027-03-11","reason":"পারিবারিক কাজ"}'

# 4. My requests, and cancel a pending one
curl -s localhost:3000/api/v1/leave-requests -H "Authorization: Bearer $TOKEN"
curl -s -X POST localhost:3000/api/v1/leave-requests/REQUEST_ID/cancel -H "Authorization: Bearer $TOKEN"

# 5. As the manager (tanvir.ahmed@..., token in MANAGER_TOKEN): inbox, approve or reject, letter
curl -s localhost:3000/api/v1/leave-requests/inbox -H "Authorization: Bearer $MANAGER_TOKEN"
curl -s -X POST localhost:3000/api/v1/leave-requests/REQUEST_ID/approve -H "Authorization: Bearer $MANAGER_TOKEN" \
  -H 'Content-Type: application/json' -d '{"comment":"Enjoy the break."}'
curl -s -X POST localhost:3000/api/v1/leave-requests/REQUEST_ID/reject -H "Authorization: Bearer $MANAGER_TOKEN" \
  -H 'Content-Type: application/json' -d '{"comment":"Peak week, please move it."}'
curl -s localhost:3000/api/v1/leave-requests/REQUEST_ID/letter -H "Authorization: Bearer $TOKEN" -o letter.html
```

| Method and path                                                     | Who                      | Purpose                                    |
| ------------------------------------------------------------------- | ------------------------ | ------------------------------------------ |
| `POST /api/v1/auth/login`                                           | public                   | Token and user                             |
| `GET /api/v1/me`, `GET /api/v1/auth/me`                             | any                      | Current employee                           |
| `GET /api/v1/leave-types`                                           | any                      | List leave types                           |
| `POST /api/v1/leave-types`, `PATCH /api/v1/leave-types/{id}`        | manager                  | Create, edit                               |
| `GET /api/v1/balances?year=`                                        | any                      | Own balances                               |
| `POST /api/v1/leave-requests/preview`                               | any                      | Working days per year, no data stored      |
| `POST /api/v1/leave-requests`, `GET /api/v1/leave-requests?status=` | any                      | Apply, list own                            |
| `POST /api/v1/leave-requests/{id}/cancel`                           | owner                    | Cancel a pending request                   |
| `GET /api/v1/leave-requests/inbox`                                  | manager                  | Requests of own reports                    |
| `POST /api/v1/leave-requests/{id}/approve`, `.../reject`            | manager                  | Decide with a comment (required on reject) |
| `GET /api/v1/leave-requests/{id}/letter`                            | owner or owner's manager | HTML letter, approved only                 |
| `GET /health`                                                       | public                   | Liveness and database check                |

## Running tests

```bash
npm test             # all unit and API suites with coverage; needs nothing else
npm run lint         # ESLint
npm run build        # strict TypeScript build
npm audit --audit-level=high
npm run openapi:export   # regenerate docs/api/openapi.yaml
```

API tests start the real Nest application on a real SQLite file, copied from a template database that jest's global setup
migrates and seeds once, so they run anywhere Node runs. Latest run: 248 tests in 17 suites pass, 92.7% line coverage (`coverage/lcov.info`). `npm audit` shows 20
moderate and no high or critical findings. Details and the requirement-to-test trace matrix:
[`aidlc-docs/construction/build-and-test/build-and-test-summary.md`](aidlc-docs/construction/build-and-test/build-and-test-summary.md).
The web page is checked by hand with `aidlc-docs/construction/web-smoke-checklist.md`.

## Decisions

- **Weekend is Friday and Saturday** (Bangladesh), set by `WEEKEND_DAYS`. Public holidays and half days are not modelled.
- **Year end:** a request such as 28 December to 3 January is split by working days across both years' balances; it is
  refused (422) if either year is short.
- **Pending reserve:** pending requests hold days (available = entitlement - used - pending); approval turns the reserve
  into used days; reject and cancel release it.
- **403 or 404:** a manager who decides their own request or a non-report's request gets 403 (LM-E-05); any other user
  who asks for someone else's request, balance or letter gets 404 so that its existence is not revealed.
- Changing a leave type's days per year does not alter balances that already exist.
- Dates are date-only and "today" is judged in `Asia/Dhaka`.

## Limits and out of scope

Holidays calendar, half days, carry-forward, attendance and email are out of scope. There is no sign-up or password
reset (users are seeded). Docker and a CI workflow are not included (SQLite needs no database service). Dependency audit findings are moderate
only. The web page has no automated browser test.

## Project structure

| Folder                  | Holds                                                                                                                                                                   |
| ----------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `src/`                  | The NestJS application, one folder per module (auth, employees, leave-types, balances, leave-requests, approvals, letters, web, health, common, config, database, seed) |
| `public/`               | The static web page (`index.html`, `app.js`, `styles.css`)                                                                                                              |
| `prisma/`               | `schema.prisma`, SQL migrations and the seed script                                                                                                                     |
| `test/`                 | API suites (`*.e2e-spec.ts`); unit specs sit next to the code as `src/**/*.spec.ts`                                                                                     |
| `docs/api/openapi.yaml` | The API contract, exported from the code                                                                                                                                |
| `aidlc-docs/`           | AI-DLC records: requirements, stories, design, audit log, build and test summary                                                                                        |

## AI-assisted development

This project was built with AI assistance (Claude) following AI-DLC and BMAD documents. Requirement and design documents
were drafted directly by AI agents; the BMAD agent skills were not loaded (each file names its BMAD agent role). The
honest step-by-step record is in `aidlc-docs/audit.md`; stages and status are in `aidlc-docs/aidlc-state.md`.

## AI-DLC records

Requirements, stories, design and test results: `aidlc-docs/`.
