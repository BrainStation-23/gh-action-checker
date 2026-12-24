<!-- Written by scripts/site_data.py from guide.yml and config/guide.yml: edit those, not this file. -->
# CRM module · Project question paper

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

### Every CRM project

1. All three projects ask for the same eight things in the same order: Record, Check, Flow, Find, Access, Time, Numbers and History. Each project asks more of each one, so they can be compared side by side.
2. Money is in taka (BDT).
3. Names and notes in Bangla save and show correctly.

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

## Project 1: Leads and Pipeline

**For:** Sales staff and the shop owner  
**Project key:** `project-1` (write it in SUBMISSION.md)

### The brief

Acme Blooms is a flower shop. Customers ask about wedding and event flowers by phone, Facebook or the website, and staff write it in a notebook. Last month one customer was called by two staff with two different prices, and the shop lost the order. The owner wants every enquiry in one place, with someone in charge of each, and wants to see how much money is coming.

**Your task:** Build a small CRM for Acme Blooms, with an API, a database and a simple screen.


### What they ask for

1. Record: save an enquiry (a lead) with the customer's name, phone, where it came from (Phone, Facebook, Website), a note and an expected amount in taka. *For example:* Rina phones about wedding flowers: Rina, 01711000000, Phone, "wedding on 20 Feb", ৳ 50,000.
2. Check: the same phone cannot be saved twice, however it is typed. *For example:* 01711-000000 and +8801711000000 are Rina's number too: refused.
3. Flow: a lead moves New, Proposal sent, then Won or Lost. Lost needs a reason. A Won or Lost lead is closed and does not move again. *For example:* Rina chooses a cheaper shop: Lost, reason "Too expensive".
4. Find: search leads by name or phone, newest first. *For example:* Typing 01711 finds Rina.
5. Access: each lead has one salesperson. A salesperson sees only their own leads; the owner sees all. *For example:* Rina's lead is Karim's. Sumi cannot open it.
6. Time: every lead shows the date it came in, and leads untouched for 7 days are marked Waiting. *For example:* Rina came in on 2 Dec and nobody moved her lead; on 9 Dec it shows Waiting.
7. Numbers: each step shows how many leads it has and their total amount. *For example:* Proposal sent: 3 leads, ৳ 1,40,000.
8. History: every step change is kept with who made it and when. *For example:* "Karim moved Rina to Proposal sent, 3 Dec, 11:20."

**Not in scope:** Reminders, teams, quotations, emails, file uploads.

Read the detailed spec: `projects/project-1/brief.md`

---

## Project 2: Sales Follow-ups

**For:** Salespeople and the sales manager  
**Project key:** `project-2` (write it in SUBMISSION.md)

### The brief

Acme Tees sells T-shirts. Salespeople tell customers "I will call you tomorrow", then forget. Last month three customers waited and bought from another shop. The manager wants every salesperson to see whom to call and when, wants to see who has calls left undone, and wants to hand a lead to someone else when a salesperson is away.

**Your task:** Build a follow-up tool for Acme Tees, with an API, a database and a simple screen.


### What they ask for

1. Record: a lead belongs to one salesperson. On a lead, plan a call or meeting with a date, a time and a note. *For example:* The school's order for 150 shirts is Sumi's. "Call on Sunday, 11:00, about sizes."
2. Check: a call cannot be planned in the past, and one salesperson cannot have two calls at the same time. *For example:* Sumi already has a call on Sunday at 11:00; a second one at 11:00 is refused.
3. Flow: a call is Planned, then Done (with what happened) or Cancelled (with a reason). A Done or Cancelled call does not change again. *For example:* Done: "They want 100 M and 50 L."
4. Find: each salesperson sees their calls as Overdue, Today and Upcoming. *For example:* On Monday, Sumi sees the Sunday call under Overdue.
5. Access: a salesperson sees only their own leads and calls. The manager sees all and can move a lead to another salesperson; its open calls move with it. *For example:* Jamil cannot open Sumi's lead. Sumi is on leave, so the manager gives the school to Jamil, with its Sunday call.
6. Time: all dates are in Dhaka time. A call can be moved to another date, and the old date is kept. *For example:* A call due today checked at 11:30 pm is still Today. The school asks Sumi to call on Tuesday instead.
7. Numbers: the manager sees, for each salesperson, the overdue calls and the calls done this week. *For example:* Jamil: 4 overdue, 6 done. Sumi: 0 overdue, 11 done.
8. History: each lead shows its calls, moves and hand-overs in order, with who did each and when. *For example:* "Manager gave the school to Jamil, 12 Dec, 09:05."

**Not in scope:** Automatic assignment, teams, SMS, emails, quotations.

Read the detailed spec: `projects/project-2/brief.md`

---

## Project 3: Quotations

**For:** Salespeople and the sales director  
**Project key:** `project-3` (write it in SUBMISSION.md)

### The brief

Acme Furniture sends customers price offers (quotations). Salespeople mark a deal Won as soon as the customer sounds happy, but many never buy, and prices are changed after the customer has seen them. Large offers go out without the director knowing. The director wants a deal to be Won only when the customer accepts a quotation, wants to approve the large ones, and wants to see what was really sold this month.

**Your task:** Build a quotation tool for Acme Furniture, with an API, a database and a simple screen.


### What they ask for

1. Record: a deal has a customer, a salesperson and an expected amount. A quotation for a deal lists products from a price list, with quantities, and shows the total. *For example:* Mr Hasan wants a sofa set for about ৳ 80,000. One sofa ৳ 60,000 and two cushions ৳ 1,500 each: total ৳ 63,000.
2. Check: a quantity is at least 1, and a quotation keeps the price it was made with, even if the price list changes later. *For example:* The sofa goes up to ৳ 65,000 next week; Mr Hasan's quotation still says ৳ 60,000.
3. Flow: a quotation is Draft, then Sent, then Accepted, Rejected or Expired. A sent quotation cannot be changed; make a new version instead. *For example:* Mr Hasan finds it too costly, so version 2 with a smaller sofa is made for ৳ 48,000.
4. Find: list deals by stage and by customer, and see every version of a deal's quotations. *For example:* Mr Hasan's deal shows version 1 (Rejected) and version 2 (Sent).
5. Access: a salesperson works only on their own deals. A quotation above ৳ 1,00,000 needs the director's approval before it can be sent. *For example:* A ৳ 1,20,000 dining set waits for the director; the salesperson cannot send it yet.
6. Time: a sent quotation is valid for 15 days. After that it is Expired and cannot be accepted. *For example:* Sent on 1 Dec, Mr Hasan tries to accept on 17 Dec: refused, Expired.
7. Numbers: the director sees the deals won this month, their total, and how many sent quotations were accepted. *For example:* December: 7 deals won, ৳ 4,20,000, 7 of 18 quotations accepted.
8. History: accepting a quotation makes the deal Won and cancels its other quotations, all at once or not at all. A deal is never marked Won by hand; Lost with a reason is allowed. Every change is kept with who and when. *For example:* Mr Hasan accepts version 2. The deal is Won and version 1 is cancelled.

**Not in scope:** Invoices, payments, delivery, stock, discounts, taxes.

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
| Pipeline | The steps a lead moves through, from New to Won or Lost. |
| Follow-up | A planned call to a customer, with a date. |
| Quotation | A price offer sent to a customer. |
