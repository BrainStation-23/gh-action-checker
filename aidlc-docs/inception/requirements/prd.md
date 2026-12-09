# Product Requirements Document (PRD)

**BMAD agent:** PM

The product view: what the product does, for whom, and in what order it is delivered.

## Product vision
Leave Management lets Acme Textiles employees ask for leave, lets managers decide in one place, keeps every balance correct, and produces a signed-off letter for approved leave, replacing paper and chat messages for 120 people.

## Personas
See `../user-stories/personas.md`. Employee, Manager, HR Officer/Admin (seeded actor) and Director (seeded top approver).

## Epics and features
| Epic (as in `../user-stories/epics.md`) | Feature | Priority (MoSCoW) | Release |
|---|---|---|---|
| E1 Auth and seed data | Sign-in with JWT, role checks, one error format, seeded users with Bangla names (LM-V-05, LM-E-09) | Must | MVP |
| E2 Leave types and balances | Manager creates, edits and lists leave types (LM-FR-01, LM-V-01, LM-V-02) | Must | MVP |
| E2 Leave types and balances | Yearly balance per employee per leave type, seeded (LM-FR-02) | Must | MVP |
| E3 Apply and cancel | Apply for leave with a working-day preview (LM-FR-03, LM-V-03, LM-V-04, LM-E-01, LM-E-02, LM-E-03) | Must | MVP |
| E3 Apply and cancel | Year-end crossing split across two years' balances (LM-E-04) | Must | MVP |
| E3 Apply and cancel | Own requests and balances; cancel a pending request (LM-FR-04, LM-E-07) | Must | MVP |
| E3 Apply and cancel | Configurable weekend days (WEEKEND_DAYS, default Friday and Saturday) | Should | MVP |
| E4 Approval workflow | Approve or reject own reports' requests with a comment (LM-FR-05, LM-E-05, LM-E-06) | Must | MVP |
| E4 Approval workflow | Approval reduces the balance (LM-FR-06) | Must | MVP |
| E5 Letters and web page | One HTML letter template with placeholders, downloadable for approved requests (LM-FR-07, LM-E-08, LM-E-09) | Must | MVP |
| E5 Letters and web page | Small static web page for the flows above; Swagger UI at the API (LM-FR-08) | Must | MVP |
| Later (no epic) | Holidays calendar, half days, carry forward, attendance, email | Won't | Out of scope |
| Later (no epic) | PDF letter, team calendar view, HR balance adjustment screen | Could | After MVP |

## User journeys
**Employee (Rubina)**
1. Signs in with email and password and receives a token.
2. Opens "Apply for leave", picks a type, from, to and a reason (Bangla allowed).
3. Sees the working days the request will use (Friday and Saturday excluded) and her available balance (balance minus pending).
4. Submits. A request with 0 working days, an overlap, a past start date or too many days is refused with a field list; otherwise it is Pending and the days are reserved.
5. Sees the request in "My requests". May cancel it while Pending.
6. After approval, sees status Approved, a reduced balance and a "Download letter" link.

**Manager (Kamal)**
1. Signs in and opens "Requests of my team"; sees Pending requests of his own reports only.
2. Opens one, reads the reason and balance, and approves or rejects with a comment.
3. Approval reduces the balance. A request already decided gives a conflict message.
4. Creates or edits a leave type (name, days per year) when policy changes.

**HR Officer (Nadia)**
1. Is created by seed data with the Manager role; signs in like any user.
2. Maintains leave types and confirms the seeded entitlements per employee.
3. Checks that the year-end rule and weekend setting match company policy.

**Director (Farhana)**
1. Signs in; sees Pending requests of top-level managers only.
2. Approves or rejects them like any manager. She cannot approve her own.

## Non-functional requirements
| ID | Area | Target |
|---|---|---|
| NFR-01 | Performance | List and balance endpoints respond under 500 ms with the 120-employee seed data on a laptop |
| NFR-02 | Security | Every API route checks the token and the role; passwords stored with bcrypt; no secrets in the repository; secrets only in `.env` |
| NFR-03 | Usability | The web page works on a 375 px wide screen and shows the working days before submit |
| NFR-04 | Internationalisation | UTF-8 end to end; Bangla names, reasons and letters save, list and print correctly |
| NFR-05 | Correctness | The API enforces every rule; the web page adds no rule of its own |
| NFR-06 | Operability | Migrations and seed run with npm scripts; `.env.example` provided. `npm run setup` applies migrations and seed to the SQLite file; no Docker |
| NFR-07 | Documentation | OpenAPI document at `docs/api/openapi.yaml` matches the running API |
| NFR-08 | Testability | Every LM-V and LM-E case has at least one test named after the case |

## Release plan
| Release | Contents | Done when |
|---|---|---|
| MVP | E1 to E5 (all Must and Should items) | Every LM-FR, LM-V and LM-E item passes its test; lint, build and audit pass (Docker compose was dropped when the database became SQLite, see `../../audit.md`); README filled in |
| Later | the Could items | Not planned in this project |

## Success metrics
- 100 percent of LM-FR, LM-V and LM-E ids have at least one passing test in the trace matrix.
- 0 rendered letters contain `{{`.
- A request is applied and approved in under 2 minutes by a new user (manual walkthrough).
- Balances equal entitlement minus approved working days in every test scenario (0 drift).
