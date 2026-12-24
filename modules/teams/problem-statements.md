<!-- Written by scripts/site_data.py from guide.yml and config/guide.yml: edit those, not this file. -->
# HR and CRM team projects · Project question paper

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

### Every HR and CRM team projects project

1. A team of three or four people builds one project and hands in one repo.
2. All three projects ask for 12 requirements: 4 for CRM, 4 for HR and 4 that join them.
3. Nothing exists yet: build the whole system from scratch. The tables and endpoints in each brief are a starting point; change them if your design needs to, and say why in the SRS.
4. Write at least 8 stories, each with a Given / When / Then criterion, and trace every business need: need, feature, requirement, story, acceptance criterion, test.
5. Add a request-flow sequence diagram for the project's key rule, from the user's click to the database and the notification. *For example:* A Mermaid sequenceDiagram: browser, API, service, database, notification.
6. The app must start with docker compose up: the back end, the front end, the database and any worker.
7. Serve the API docs from the running app, and commit a Postman collection with one environment file each for local, staging and production, with no real secret in them. *For example:* docs/api/postman/collection.json and docs/api/postman/local.postman_environment.json.
8. Count working days only: Friday and Saturday are the weekend. Judge dates and deadlines in Dhaka time (UTC+6).
9. Each user sees only their own records, and a manager only their team's. Anyone else's answer 404.
10. Only approved leave counts. Leave that is pending, refused or cancelled never makes a person absent.
11. Every open lead or order has one owner and a next follow-up date. A lost one has a reason.
12. Names, letters and searches work in Bangla as well as English. Money is in taka (BDT) and shown with its sign.
13. Write the QA files in aidlc-docs/construction/qa/ (test-plan.md, the test cases, the bugs, qa-signoff.md and uat.md) and the plan in aidlc-docs/operations/deployment-plan.md.
14. Put the slides in presentation/ as a PDF. Each team has 45 minutes: 23 to present with a live demo, 20 for questions and 2 for handover, and every member presents.
15. The trainers mark the presentation out of 100, apart from the checker's marks: requirement analysis 70, application demo 10, architecture 8, AI-DLC and BMAD 6, deployment 6.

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

## Project 1: Boipara Books

**For:** The shop owner, the manager, salespeople and store staff  
**Project key:** `project-1` (write it in SUBMISSION.md)

### The brief

Boipara Books sells books, stationery and gifts in its shop and online. Its biggest orders come from schools that buy textbooks for a whole class each term. It has 2 sales staff, 3 cashiers and 2 store staff, and runs a stall at a two-week book fair every year. Today it keeps everything in notebooks and email.

In January a school asked for 300 class-six textbooks. Its salesperson went on leave for a week, nobody else knew, and the school bought elsewhere. At last year's book fair, schools left their details at the stall and nobody called them back.

**Your task:** Build one system for Boipara Books that joins its customers (CRM) and its staff (HR), with an API, a database and screens for the owner, manager, salesperson and staff roles.


### What they ask for

1. CRM: customers, with their type (school, shop, person) and their history of orders and contacts.
2. CRM: enquiries moving through stages: new, quotation, won, lost. A lost one has a reason.
3. CRM: an owner and a next follow-up date on each open enquiry. Follow-ups two working days late are listed for the manager.
4. CRM: a monthly report of won, open and lost enquiries per salesperson.
5. HR: employees, with their department, role and login. A salesperson can be marked as trained for school accounts.
6. HR: leave requests and approval, counted in working days against a yearly balance.
7. HR: check-in and check-out.
8. HR: a weekly roster of who works which day and shift, including the book fair stall. It refuses a person on approved leave and a person in two shifts at the same time.
9. Together: when a salesperson's leave is approved, their open orders move to a colleague who is checked in and has the fewest open orders. A school order moves only to a colleague trained for school accounts. The colleague gets an in-app notice and a follow-up for each order, due the next working day. *For example:* The January story: the leave is approved, and the school's 300 books land with a trained colleague, who calls the school the next working day.
10. Together: an enquiry entered at the book fair stall goes to the person rostered at the stall at that moment.
11. Together: if nobody eligible is checked in, the orders wait without an owner and the shop owner gets an in-app notice. They move at the next check-in of an eligible colleague.
12. Together: if the leave is cancelled after the orders have moved, they stay with the colleague, and the history of who held each order is kept.

### You decide

- How many open orders one person may hold before the next one goes to the manager instead.

Write the choice and the reason in your SRS.

**Not in scope:** Hiring, performance reviews, payroll, half-day leave, monthly hours reports, point of sale, stock, online shop and accounting.

Read the detailed spec: `projects/project-1/brief.md`

---

## Project 2: Sutoli Tees

**For:** The shop owner, the sales manager, salespeople and print operators  
**Project key:** `project-2` (write it in SUBMISSION.md)

### The brief

Sutoli Tees sells plain and printed T-shirts in its shop and online. Its biggest orders are from companies that want 100 to 500 tees in mixed sizes and colours. It has 5 sales staff (2 of them senior) and 6 print operators, who work two shifts: 10:00–16:00 and 16:00–22:00. Leads are shared in a group chat, attendance is a paper register, and targets are in a spreadsheet.

Last month a 300-piece lead went to a salesperson who was on leave. The client waited six days and ordered elsewhere.

**Your task:** Build one system for Sutoli Tees that joins its leads (CRM) and its staff (HR), with an API, a database and screens for the owner, sales manager, salesperson and operator roles.


### What they ask for

1. CRM: customers, with their history.
2. CRM: leads with the quantity, sizes, colours and deadline.
3. CRM: stages: new, contacted, quotation, won, lost. A lost one has a reason.
4. CRM: a report of won, open and lost leads per salesperson, with how fast each lead was first contacted.
5. HR: employees, with their role, seniority and login.
6. HR: leave requests and approval, counted in working days.
7. HR: check-in and check-out.
8. HR: the two shifts and a weekly roster of who works which day and shift. It refuses a person on approved leave and a person in two shifts at the same time.
9. Together: a new lead goes only to a salesperson who is rostered for the current shift, checked in and not on approved leave. A lead of 100 pieces or more goes only to a senior salesperson. Among those, the one with the fewest open leads gets it; on a tie, the one who has waited longest since their last lead. The salesperson gets an in-app notice. *For example:* Last month's story: one senior salesperson is on leave, the other checks in, and the 300-piece lead goes to the one at work.
10. Together: if nobody eligible is checked in, the lead waits and the sales manager gets an in-app notice; it is given out at the next check-in. A salesperson who has checked out counts as away, even if their shift has not ended.
11. Together: a lead not moved to "contacted" within 2 working hours goes to the next eligible salesperson, and the manager is told. *For example:* The clock counts shift hours on working days only: a lead that arrives at 21:30 on a Thursday is due at 11:30 on Sunday.
12. Together: each salesperson has a monthly target on their employee record, and sees their won revenue against it at any time.

### You decide

- Whether the target counts won leads or confirmed orders.

Write the choice and the reason in your SRS.

**Not in scope:** Hiring, performance reviews, payroll, printing work, point of sale, stock, online shop, accounting and commissions.

Read the detailed spec: `projects/project-2/brief.md`

---

## Project 3: Bokul Blooms

**For:** The shop owner, sales staff, florists and delivery riders  
**Project key:** `project-3` (write it in SUBMISSION.md)

### The brief

Bokul Blooms is a flower shop that earns most of its money decorating weddings and family events: holud nights, receptions, birthdays, aqiqahs and get-togethers. It has 6 florists, 3 sales staff and 4 delivery riders. Its busiest months are the wedding season, from November to February. Enquiries sit on staff phones, and overtime is counted in a notebook.

Last December the shop took two weddings on a day when two florists were on leave. A rider worked fourteen hours, and one stage was finished after the guests arrived.

**Your task:** Build one system for Bokul Blooms that joins its events (CRM) and its staff (HR), with an API, a database and screens for the owner, sales, florist and rider roles.


### What they ask for

1. CRM: customers, with their history of events.
2. CRM: enquiries moving through stages: new, site visit, quotation, won, lost. A lost one has a reason.
3. CRM: on each event, its date, its type (day or evening), and how many florists and riders it needs.
4. CRM: an owner and a next follow-up date on each open enquiry, and a list of upcoming events.
5. HR: employees, with their role (florist, rider, sales) and login.
6. HR: leave requests and approval, full day or half day.
7. HR: check-in and check-out, with overtime worked out from them and shown per person per month.
8. HR: a weekly roster of who works which day and shift. It refuses a person on approved leave and a person in two shifts at the same time.
9. Together: naming the people for each won event, from those rostered on its date. Nobody is named for two events on the same day.
10. Together: an event shows how many florists and riders are free on its date: those rostered that day, minus those on approved leave and those already named for another event that day. A person on half-day leave counts as free for an evening event only.
11. Together: an event cannot be marked as won when too few are free, unless the owner overrides it and writes a reason. *For example:* Last December's story: a second wedding on a short day is stopped, and the owner sees why.
12. Together: if leave is approved for a day that already has a won event, and the event becomes short of staff, the event is marked "at risk" and the owner and its salesperson get an in-app notice. It is not cancelled.

### You decide

- How many hours past a shift count as overtime, and when the system warns.

Write the choice and the reason in your SRS.

**Not in scope:** Hiring, performance reviews, payroll, point of sale, stock, online shop and accounting.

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
| Lead | A customer who has asked about buying something. |
| Follow-up | A planned call to a customer, with a date. |
| Quotation | A price offer sent to a customer. |
| Roster | The weekly plan of who works which day and shift. |
| Check-in | The moment a person records that they are at work. Check-out records that they have left. |
