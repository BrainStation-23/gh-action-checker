<!-- Written by scripts/site_data.py from guide.yml and config/guide.yml: edit those, not this file. -->
# HR module · Project question paper

Each project is a brief, the way a product owner receives it: the business, what went wrong and what they ask for. You turn it into the documents a team builds from, then build it. A junior brief explains more; a senior brief leaves more for you to find and decide.

## Instructions

1. Read the whole paper once before you start. Then work on one project only, the one your trainer gave you.
2. Create a public GitHub repo from the starter folder. Keep it public until the results are out.
3. With BMAD agents, turn the brief into documents in aidlc-docs/, in this order: BRD, PRD, epics, user stories with acceptance criteria, and QA checkpoints.
4. Then write the AI-DLC plan and design, with the architecture diagram and the ERD. Code starts after they are approved.
5. Build it. Every acceptance criterion has at least one test, named after it.
6. Where the paper says "You decide", choose, then write the choice and the reason in your SRS.
7. Use AI to help, and read every line before you commit. You must be able to explain it.
8. Write the README with the exact commands to set up, run and test the project.
9. Commit in small steps. Only the last commit before the deadline is checked.
10. To hand in, fill in SUBMISSION.md, commit it and send the repo link to your trainer.

## Every project

- Any stack from the permitted list, with a REST API and its OpenAPI file (docs/api/openapi.yaml).
- A relational database (PostgreSQL or MySQL) with migrations and invented seed data.
- One command starts it: docker compose up. Add .env.example; never commit a secret.
- The API enforces every rule, not only the screen, and answers 422, 401, 403, 404 or 409 as needed.
- Text works in Bangla as well as English, from saving to printing.

---

## Project 1 · Junior · about 2 hours: Leave Management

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

### You decide, and write it in your SRS

- What happens to a request that crosses the year end. *For example:* 28 Dec to 3 Jan is split across both years, or refused.

**Not in scope:** Holiday calendar, half days, carry forward, attendance, email.

Detailed spec: `projects/project-1/brief.md`

---

## Project 2 · Mid · about 3 hours: Recruitment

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

### You decide, and write it in your SRS

- Which moves between steps are allowed, and who may undo one.
- What happens to existing applications when a published job's salary or type changes.

**Not in scope:** Requisition approval, email, candidate accounts, scorecard templates, a Kanban board.

Detailed spec: `projects/project-2/brief.md`

---

## Project 3 · Senior · about 3 hours: Fleet and HR letters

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

### You decide, and write it in your SRS

- What "expires today" means.
- How a rule is written, validated and kept from clashing with another.
- How long the cool-down is, and what counts as the same letter.

**Not in scope:** A mobile app, GPS tracking, fuel, maintenance, bulk downloads.

Detailed spec: `projects/project-3/brief.md`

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
