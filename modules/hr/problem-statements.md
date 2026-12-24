<!-- Written by scripts/site_data.py from guide.yml and config/guide.yml: edit those, not this file. -->
# HR module · Project question paper

Each project is a brief, the way a product owner receives it: the business, what went wrong and what they ask for. You turn it into the documents a team builds from, then build it.

## Instructions

### Before you start

1. Read the whole paper once. Then build one project only, the one your trainer gave you.
2. Create a public GitHub repo from the starter folder. Keep it public until the results are out.
3. Pick your stack from the permitted stack names in the SUBMISSION.md sample under Hand in. One app at the repo root, or several, each in its own folder. *For example:* A Laravel API in api/ and a Vue app in web/.
4. Start the project with AWS AI-DLC, before any document or code: point your AI assistant at .aidlc/aidlc-rules/aws-aidlc-rules/core-workflow.md (the starter has it; never edit the rules) and begin with "Using AI-DLC, ...". AI-DLC runs the stages and their approval gates; BMAD agents write the business documents inside its requirement and story stages. *For example:* Using AI-DLC, start the Leave Management project from the brief in this paper.
5. Answer every AI-DLC question in its [Answer]: line, and keep aidlc-docs/aidlc-state.md and audit.md current from the first prompt.

### Plan before code

1. With BMAD agents, turn the brief into documents, in this order: requirements, BRD, PRD, SRS, personas, epics, user stories with acceptance criteria, and QA checkpoints. *For example:* Need: the balance never goes below zero. Story: as an employee, I want a request longer than my balance refused, so that... AC: given 3 days left, when I ask for 4, then it is refused. QA: 3 passes, 4 fails.
2. Keep the BRD, PRD, SRS, personas, epics, user stories and QA checkpoints in .md files and in Excel files in aidlc-docs/. The starter already has each .md file in its place; fill them in. Another usual name, or the docs/ folder, is found too, such as docs/02-prd.md. *For example:* aidlc-docs/inception/requirements/brd.md and aidlc-docs/brd.xlsx; at least 5 stories, each with a Given / When / Then criterion.
3. Commit BMAD's _bmad/ folder, once, at the top of the repo. Each business document (requirements to stories) carries the line BMAD agent: and the agent's name. Leave no <...> template line; a blank answer counts as missing. *For example:* BMAD agent: Analyst
4. Draw the architecture diagram and the ERD as a Mermaid block or an image, in the design documents or beside them. Code starts after the plan and design are approved. *For example:* A Mermaid flowchart of web page, API and database; a Mermaid erDiagram of the tables.
5. Where the paper says "You decide", choose, then write the choice and the reason in your SRS.

### Build

1. A back end (node, dotnet, php, go, rust, python, java, kotlin) exposes a REST API and commits its OpenAPI file, named openapi, swagger or api-docs (.yaml, .yml or .json), at most four folders deep. *For example:* docs/api/openapi.yaml, matching every endpoint the code has.
2. Use any database your stack supports well, and write why in the SRS.
3. Create the database schema with migrations, and load invented seed data, so the app can be tried at once. *For example:* After the first start there is a manager, two employees and three leave requests.
4. Start it with one command: docker compose up if you use Docker, and then the Dockerfile and compose file must build; otherwise the stack's usual commands, written in the README. *For example:* composer install, php artisan migrate --seed, php artisan serve
5. The checker starts your project and calls it: your compose file (every service of your own that publishes a port stays up and answers; a file that only starts a database or a mail tool does not count), or each part's own start command listening on $PORT. A web or mobile part must build. An app that needs a database should ship a compose file. The checker makes .env from your .env.example, and puts a made-up value where it says CHANGE_ME if the project does not start without one. *For example:* npm start answers on $PORT at / or /health; npm run build passes for the web part.
6. Keep the code in the layers your design draws: entry points (controllers or routes), logic (services) and data (repositories or models), in folders or projects with those names, and name every part (api, web) in the design. *For example:* src/api/Controllers, src/api/Services, src/api/Repositories; the architecture diagram shows api, web and the database.
7. Commit .env.example with every setting, and CHANGE_ME where a secret goes. Never commit .env, a password, a key or a token; old commits are scanned too.
8. Sign-in where the brief has users: passwords stored hashed, each role allowed only its own actions, and every route checked on the server. *For example:* An employee calling a manager's approve endpoint gets 403.
9. Check every input on the server and answer a clear error: 422 naming the bad fields, 401, 403, 404 or 409. Never a crash or a stack trace. *For example:* No end date: 422, naming end_date.
10. Lists that can grow are paged and can be sorted or filtered as the brief asks. *For example:* GET /leave-requests?page=2&status=pending
11. Store times in UTC and show them in the company's time zone.
12. Logs never hold passwords, tokens or personal data.
13. Keep the starter's .gitignore; it must cover .env. Put a .dockerignore that covers .git and .env beside each Dockerfile or at the top of the project.

### Every HR project

1. Count working days only: Friday and Saturday are the weekend.
2. Judge dates and deadlines in Dhaka time (UTC+6).
3. Each user sees only their own records, and a manager only their team's. Anyone else's answers 404.
4. Names, letters and searches work in Bangla as well as English, from saving to printing.

### Test

1. Every acceptance criterion and edge case has at least one test, named after it. *For example:* rejects leave longer than the balance
2. Unit tests cover each business rule in the code, away from the database and the network.
3. API tests call each endpoint once with good input and once with bad, and check the status code and the body. *For example:* Create a leave request: 201; again with no end date: 422 naming end_date; as another user: 404.
4. UI tests run the main flows in a real browser, when the project has screens. Put them in their own folder, list it as a part in SUBMISSION.md, and let their config start the app they test. *For example:* Open the page, apply for leave, see the request in My requests. Part: { path: e2e, stack: playwright }
5. The checker runs your tests on a fresh clone: make install and make test if a Makefile at the repo root has a test target (the starter has Makefile.example); otherwise the stack's own command in each part's folder. An install or tests that fail there run once more with .env and your compose file's database up. When make test fails, each part is also tested on its own. The better result counts. A command that runs no test earns no test marks. *For example:* npm test -- --coverage, pytest --cov, vendor/bin/phpunit, dotnet test, go test ./..., npx playwright test
6. Your QA checkpoints become the regression suite: that one command runs every test, before each push. Every bug you fix gets a test that would have caught it.
7. Keep tests in their own folders, with their config, fixtures and test data committed. *For example:* tests/unit, tests/api and e2e/, each with its test config and fixtures.
8. The test command writes a coverage report for each part. Before you hand in, every test passes and the linter reports no errors. *For example:* API 80%, web 65%.

### Code and Git

1. Use AI to help, and read every line before you commit. You must be able to explain it. No AI tool as co-author.
2. Commit in small steps. Start each message with its type: feat, fix, refactor, docs, test or chore. *For example:* feat: add leave balance check
3. Keep the code plain: short functions, one shared piece instead of copies, no dead code or debug lines, comments only for why. *For example:* Each function's complexity 15 or less; under 5% of the code duplicated.
4. Never switch off a linter rule to hide a warning. Fix the code.
5. Never commit an AI tool folder, its skills or its settings. Never copy another learner's repo or documents.
6. Screens look made for the job: real labels, one style, readable on a phone, usable with the keyboard. No filler text, random gradients or emoji for icons.
7. Use packages with no known high or critical security holes, and keep the lock file committed. *For example:* Update the library the scan marks CRITICAL.
8. Write no documents beyond the ones the paper lists. *For example:* No extra NOTES.md, SUMMARY.md or CHANGES.md.

### Hand in

1. README.md has at least 150 words and three headings: Setup, Usage (or Run) and Test, each with its exact commands.
2. Fill in SUBMISSION.md at the root of your repo, beside README.md (the starter has it). Replace every <...>. What to write in each field of its YAML block:

   | Field | What to write | Example |
   |---|---|---|
   | name | Your name, as it should appear on the scoreboard | Learner One |
   | repo | owner/name of your public repo, or its github.com link | learner-1/acme-leave |
   | project | project-1, project-2 or project-3: the one your trainer gave you | project-1 |
   | track | code; design (with stack: static and a design/ folder) or service-desk only if your trainer says so | code |
   | stack | One app at the repo root: one permitted stack name | node |
   | parts | Several apps instead of stack: one line per folder | - { path: api, stack: laravel } |
   | path | In a part: the folder from the repo root, or . for the root | api |
   | ref | Optional: a branch or tag, if not the default branch | submission |
   | install / test | Optional: your own commands; they replace the Makefile and the stack's commands | test: cd api && npm run test:coverage |

3. A filled-in SUBMISSION.md looks like this. Its stack table lists every name you may write; every other accepted spelling is in SUBMISSION-FORMAT.md.

   ~~~~markdown
   # Submission

   Fill this in, commit it, and send your repo link to the trainer. The trainer copies the YAML block below into the module's learner list.

   ## About you and the project

   | | |
   |---|---|
   | Name | Learner One |
   | Repo | https://github.com/learner-1/acme-leave (public) |
   | Project | project-1 |
   | Track | code |
   | Stack | Laravel API in api/, Vue in web/, UI tests in e2e/ |

   ## For the learner list

   Keep two spaces of indentation. Use `stack` for one app at the repo root, or `parts` for apps in folders.

   ```yaml
     - name: Learner One
       repo: learner-1/acme-leave
       project: project-1
       track: code
       parts:
         - { path: api, stack: laravel }
         - { path: web, stack: vue }
         - { path: e2e, stack: playwright }
   ```

   ## Permitted stack names (short list)

   | Kind | Names |
   |---|---|
   | Back end | node (express, nestjs), dotnet (asp.net, c#), php (laravel, symfony), go, rust, python (django, flask, fastapi), java (spring-boot), kotlin |
   | Web | react (nextjs), vue (nuxt), angular, static (html) |
   | Mobile | react-native (expo), flutter, android, ios (swift) |
   | QA automation | playwright, cypress |

   Back-end stacks must commit an OpenAPI document, for example docs/api/openapi.yaml.

   ## Before you send it

   - [x] The repo is public and the last commit is before the deadline.
   - [x] _bmad/ is committed and every business document names its BMAD agent.
   - [x] No <...> template line is left in aidlc-docs/ or README.md.
   - [x] README.md explains setup, usage and tests.
   - [x] Tests pass locally; no .env or secret is committed.
   ~~~~

4. Keep two spaces before "- name" in the YAML block; the trainer copies it into the learner list as it is.
5. Tick the checklist, commit SUBMISSION.md, and send the repo link to your trainer.
6. Only the last commit before the deadline is checked.

---

## Project 1: Leave Management

**For:** Employees and their managers  
**Project key:** `project-1` (write it in SUBMISSION.md)

### The brief

Acme Textiles is a garment factory with 120 employees, eight line managers and one HR officer. Today leave works on paper: an employee fills in a slip, the manager signs it, and every Friday the HR officer types the slips into a spreadsheet that holds everyone's balance.

Last month this went wrong four times. The spreadsheet counted a weekend as leave, so an employee lost three days instead of one. A manager approved two requests that overlapped by a day. Another manager approved four days for someone who had only three left. Then an approval letter went out that began "Dear {{name}}", because the template was never filled in.

The managing director wants a small system to replace the slips and the spreadsheet. Employees apply, managers decide, HR can trust every balance, and an approved request gives the employee a proper letter. The factory's weekend is Friday and Saturday, and many employees write their names in Bangla.

**Your task:** Build the leave system for Acme Textiles: a REST API with a database, plus a small web page or Swagger UI for the flows below.

**How to start:** Begin with the BRD: who uses the system and which problem each incident above shows. Group the needs below into epics, such as leave types and balances, requests, approval and letters. Each need becomes one or more user stories; give each story acceptance criteria in Given / When / Then, and turn each criterion into a QA checkpoint you will test. The four incidents in the brief are your first failure cases.

### What they ask for

1. Employees apply for leave with a type, a start date, an end date and a reason, and see how many working days it uses before sending it. *For example:* Thursday to Monday is 3 working days, not 5.
2. Managers approve or reject requests from their own team only, never their own, and add a comment. *For example:* Approving a request from another team is refused.
3. Each employee has a balance per leave type per year. It changes only when a request is approved, and never goes below zero. *For example:* 10 days left and 3 approved leaves 7; a request for 8 more is refused.
4. Two requests from the same person never overlap. *For example:* A request that starts on the last day of an approved one is refused.
5. An employee can cancel their own request while it is pending, not after a decision.
6. An approved request becomes a letter made from a template, ready to download. *For example:* A name in Bangla prints correctly, and no letter ever shows {{...}}.

### How it should feel to use

- The apply form shows the working days and the balance left as soon as both dates are picked. *For example:* "3 working days · 7 days left after this"
- An error appears beside the field that caused it, in plain words, and the form keeps what was typed. *For example:* "The end date must be on or after the start date."
- A manager sees pending requests first and decides each one in a single step, with the comment box right there.
- Lists say what to do when they are empty, and every page works on a phone and with the keyboard alone. *For example:* "No requests yet. Apply for leave."

### You decide

- What happens to a request that crosses the year end. *For example:* 28 Dec to 3 Jan is split across both years, or refused.

Write the choice and the reason in your SRS.

**Not in scope:** Holiday calendar, half days, carry forward, attendance, email.

Read the detailed spec: `projects/project-1/brief.md`

---

## Project 2: Recruitment

**For:** Recruiters, interviewers and job seekers  
**Project key:** `project-2` (write it in SUBMISSION.md)

### The brief

Acme Digital, a software company, posted a backend engineer job with a deadline of 15 March. CVs kept arriving in April and May because nobody closed the post. The recruiter now has 200 CVs: some are images renamed to .pdf, one is empty, and seven people applied twice with the same email in different capitals.

Then it got worse. One candidate went straight from Applied to Hired, skipping every interview. An interviewer was booked at 10:00 and 10:30 on the same morning. The company needed two engineers and four people got offers, one of them a contract hire whose letter carried a permanent employee's terms.

The CTO wants a recruitment system that keeps every step in order: public job pages that look after themselves, one screen where the recruiter sees every applicant, interviews that never clash, and offer letters that pick the right terms.

**Your task:** Build the recruitment system for Acme Digital: a REST API with a database, public job pages and one screen for the recruiter.

**How to start:** Write the BRD and PRD first. The applicant pipeline and the offer clauses are the two hardest epics; give them the most acceptance criteria and QA checkpoints.

### What they ask for

1. A job post closes by itself on its deadline, Dhaka time, or as soon as every opening is filled. *For example:* With a deadline of today, applying at 23:59 works and at 00:00 is refused.
2. Job seekers search and filter jobs by keyword, department, location, type and salary. *For example:* The keyword ' OR 1=1 -- is searched as plain text.
3. A job seeker applies once per job, with a real PDF or DOCX CV of at most 5 MB. *For example:* A@example.com and a@example.com count as the same person.
4. An applicant moves only through the allowed steps, and every move records who made it and when.
5. Interviews never overlap for the same interviewer or the same applicant. *For example:* 10:00 to 11:00 and 11:00 to 12:00 is fine.
6. An offer letter is built from clauses that simple conditions pick.

### How it should feel to use

- The public job list keeps its filters in the URL, so a search can be shared, bookmarked and reloaded.
- A closed or full job says so at the top and shows no apply button.
- The apply form checks the CV's type and size before it uploads and keeps every answer when something fails.
- The recruiter screen shows how many applicants each step holds and offers only the moves that are allowed.
- Public pages work on a phone; loading and empty results are shown, never a blank page.

### You decide

- Which moves between steps are allowed, and who may undo one.
- What happens to existing applications when a published job's salary or type changes.

Write the choice and the reason in your SRS.

**Not in scope:** Requisition approval, email, candidate accounts, scorecard templates, a Kanban board.

Read the detailed spec: `projects/project-2/brief.md`

---

## Project 3: Fleet and HR letters

**For:** Fleet managers, HR officers and drivers  
**Project key:** `project-3` (write it in SUBMISSION.md)

### The brief

Acme Logistics: 80 trucks, 110 drivers, three client companies, one depot. Last month a truck left with an expired licence and expired insurance; the police stopped it and the client threatened to leave. Warning letters are handwritten, late, sometimes doubled, and English only, though half the drivers read Bangla. The drivers' phone app logs two trips when the signal drops.

The operations director asks for four things: no unsafe trip, reliable trips on a bad network, letter rules HR can change without a release, and no data crossing between client companies.

**Your task:** Build the backend for Acme Logistics: a REST API with a database and a versioned mobile API for drivers. No mobile app.


### What they ask for

1. An expired licence, registration or insurance blocks assignment and trip start, in Dhaka time.
2. Trips through a versioned mobile API; a retry never makes a second trip.
3. Every record belongs to one client company, and no company sees another's.
4. HR rules saved as data send a letter once per cool-down, in the driver's language, retried if mail fails.
5. A dry run of any rule, sending nothing.
6. Templates are text and never run as code.

### How it should feel to use

- The API is the product. Errors a phone can show as they are, one call per screen, Swagger with examples.
- Letters correct in both languages; a dry run HR can read and act on.

### You decide

- What "expires today" means.
- How a rule is written, validated and kept from clashing with another.
- How long the cool-down is, and what counts as the same letter.

Write the choice and the reason in your SRS.

**Not in scope:** A mobile app, GPS tracking, fuel, maintenance, bulk downloads.

Read the detailed spec: `projects/project-3/brief.md`

---

## Words used in this paper

| Word | Meaning |
|---|---|
| BRD | Business requirements document: the business problem, who has it, and what success looks like. |
| PRD | Product requirements document: what the product does to solve it, feature by feature. |
| Epic | A large piece of work that groups related user stories, such as "Leave approval". |
| User story | One need of one user: as a [role], I want [something], so that [reason]. |
| Acceptance criteria | The cases that prove a story is done: given [a start], when [an action], then [a result]. |
| QA checkpoint | One thing a tester checks, usually one acceptance criterion with a pass case and a fail case. |
| Regression test | A test that runs again after every change, so a fixed bug or a working feature cannot break unseen. |
| SRS | Software requirements specification. What the system must do, and the choices you made. |
| API | How other programs use your app. It takes a request at a URL and answers with data, usually JSON. |
| Status code | The number an API answers with: 201 created, 401 not signed in, 403 not allowed, 404 not found, 409 clashes with existing data, 422 invalid input. |
| Edge case | An input at the very edge of a rule, such as a request for exactly the days left. |
| Seed data | Invented records the app loads on start, so it can be tried without signing up. |
| Migration | A script, kept in git, that creates or changes the database tables. |
| ERD | A drawing of the database tables, their keys and how they link. |
| UTC | The world time standard. Store times in UTC; judge dates in the company's time, Dhaka (UTC+6). |
| Working day | A day that is not Friday or Saturday. Leave counts only working days. |
| Pipeline | The fixed steps an applicant moves through, from Applied to Hired or Rejected. |
| Retry-safe | Sending the same request twice has the same effect as sending it once. Also called idempotent. |
| Dry run | Running a rule to see what it would do, without doing it. |
| Cool-down | The time after a letter during which the same letter is not sent again. |
