# HR module · Project 2 (Mid): Recruitment

**Time:** about 3 hours, with AI assistance.
**Goal:** recruiters post jobs that go live and expire on schedule, candidates find them with search and filters
and apply, recruiters filter applicants and move them through a controlled pipeline, interviews are scheduled
without clashes, and an offer letter is assembled from clauses chosen by conditions.

## Roles
Recruiter and Interviewer (seed data); Candidate uses public endpoints without an account.

## Must have
### Job posts
| ID | Requirement |
|---|---|
| RC-FR-01 | Recruiter creates and edits a job post: title, description, department, location, employment type (permanent, contract, intern), grade, salary min and max, number of openings, application deadline, skills (tags). |
| RC-FR-02 | Job post status: Draft → Published → Closed. Only Published posts are public. Recruiter can close early or reopen a closed post with a new deadline. |
| RC-FR-03 | A post closes by itself when its deadline passes, or when Hired reaches the number of openings. |
| RC-FR-04 | Public job list with filters: keyword (title, description, skills), department, location, employment type, salary range, posted within (7, 30 days); sort by newest, deadline, salary; pagination. |
| RC-FR-05 | Public job detail page by a readable slug (`/jobs/backend-engineer-dhaka`); unpublished or unknown slug answers 404. |

### Applications
| ID | Requirement |
|---|---|
| RC-FR-06 | Candidate applies to a published job: name, email, phone, years of experience, CV upload, optional cover note. |
| RC-FR-07 | Recruiter lists applications with filters: job, stage, applied date range, years of experience range, minimum interview score, keyword (name or email); sort and pagination. |
| RC-FR-08 | Recruiter adds notes to an application; a rejection asks for a reason from a fixed list (not qualified, salary, withdrew, other with text). |
| RC-FR-09 | Per job: count of applications in each stage. |

### Pipeline, interviews, offer
| ID | Requirement |
|---|---|
| RC-FR-10 | Pipeline stages: Applied, Screening, Interview, Offer, Hired, Rejected. Recruiter moves an application; every move is stored with who and when. |
| RC-FR-11 | Recruiter schedules an interview: interviewer, start, end. |
| RC-FR-12 | Interviewer gives a score and a comment. |
| RC-FR-13 | Offer letter built from clauses; each clause may have a condition (`employment_type == contract` adds the contract term clause, `grade >= 5` adds the allowance clause). The letter can be downloaded. |

## Validation
| ID | Rule |
|---|---|
| RC-V-01 | Job title 3–100 characters; description required; salary min and max positive with min not greater than max; openings 1–100; grade a whole number 1–10; at most 10 skills, each at most 30 characters. |
| RC-V-02 | Deadline is a valid future date when publishing; a Draft may have none, a Published post must have one. |
| RC-V-03 | Candidate name required, at most 100 characters, Bangla accepted; email and phone in a valid format; years of experience 0–50. |
| RC-V-04 | CV is PDF or DOCX, at most 5 MB, not empty; the type is checked from the file content, not only the extension. |
| RC-V-05 | Filters: page at least 1, page size 1–50 (default 20); sort only from the allowed list; date and salary ranges with from not after to; an invalid filter answers 422, not 500. |
| RC-V-06 | Interview end after start, start not in the past; score a whole number 1–5. |

## Edge cases
| ID | Case | Expected |
|---|---|---|
| RC-E-01 | Same email applies twice to the same job | Refused (409); applying to another job is fine |
| RC-E-02 | Same email with different case or spaces (`A@example.com ` vs `a@example.com`) | Treated as the same email |
| RC-E-03 | Apply to a Draft or Closed post, or one minute after the deadline | Refused |
| RC-E-04 | Deadline is today, Bangladesh time | Open until the end of the day in the company's time zone; stored in UTC |
| RC-E-05 | Hired count reaches openings | Post closes; further applications refused |
| RC-E-06 | Edit salary or employment type of a Published post that already has applications | Your rule, written in the SRS (refuse, or allow with a change log), and tested |
| RC-E-07 | Salary filter 50,000–80,000 and a post paying 40,000–60,000 | Matches (ranges overlap); the overlap rule is written in the SRS |
| RC-E-08 | Keyword with different case, Bangla text, or SQL-like text (`' OR 1=1 --`) | Case-insensitive; Bangla works; the SQL-like text is just text |
| RC-E-09 | Page beyond the last page, or filters with no match | Empty list with the total count, not an error |
| RC-E-10 | Two posts with the same title and location | Slugs stay unique (`-2` suffix) |
| RC-E-11 | Move that skips stages (Applied to Hired), or out of Hired or Rejected | Refused; allowed moves are a state machine written in the SRS |
| RC-E-12 | Interviewer booked 10:00–11:00; new interview 11:00–12:00, and another 10:59–12:00 | First accepted (touching is not overlap), second refused naming the clash |
| RC-E-13 | Two recruiters move the same application at the same time | One wins; the other gets 409 (version check) |
| RC-E-14 | Grade exactly 5, and grade 4 | Allowance clause present for 5, absent for 4 |
| RC-E-15 | Interviewer scores an interview not assigned to them | 403 |

## Out of scope
Requisition approval, email sending, candidate accounts, scorecard templates, Kanban UI (an API with Swagger UI,
or a simple list page, is enough).

## Common to every HR task
- Built with AI assistance; you are responsible for every line: read it, test it, fix it.
- Any stack: a REST API with an OpenAPI document (`docs/api/openapi.yaml`), a relational database (PostgreSQL or
  MySQL) with migrations and invented seed data, `docker compose up` to start, `.env.example`, no secrets.
- Errors: 422 with the list of invalid fields, 401 not signed in, 403 not allowed, 404 not found (also for
  another user's or company's records), 409 conflict. The API enforces every rule, not only the UI.
- Text is UTF-8 end to end: Bangla names and text save, list and print correctly.
- Every validation rule and edge case below has at least one unit or API test, named after the case.

## Deliverables (all in `aidlc-docs/`, see the starter's `GUIDE.md`)
1. With **BMAD** agents: requirement analysis, BRD, PRD, SRS, personas, epics, stories with Given/When/Then
   acceptance criteria (at least one failure case per story).
2. With **AWS AI-DLC**: execution plan, architecture with an architecture diagram and a sequence diagram, data
   model with an ERD, code, then the build-and-test summary with a trace matrix (each requirement and edge case
   to its test).
3. A filled-in `README.md`; the rules in `ENGINEERING-RULES.md` for your stack (lint, tests, audit).

Suggested time: 30–40 minutes documents, 1.5–2 hours code and tests, 10 minutes README and push.
Commit as you go; the last commit before the deadline is checked.

## How to submit
Fill in `SUBMISSION.md` (from the starter) with your name, repo, project and stack, commit it, and send the repo
link to the trainer. Permitted stack names and examples: `SUBMISSION-FORMAT.md` in the checker repo.
