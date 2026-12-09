# Requirement questions

Answer each question by writing after `[Answer]:`. The check fails while any answer is empty.

## Q1. Who are the users of the system?
[Answer]: Employees (all 120), Managers (team leads, who are also employees with their own balances), and Nadia the HR officer, who acts as a manager-level user to maintain leave types. A seeded Director/HR user sits above the top-level manager. Roles are Employee and Manager only; users come from seed data, no sign-up.

## Q2. Which stack (language, framework, database) will you use, and why?
[Answer]: Node.js with NestJS and TypeScript, SQLite (originally PostgreSQL with Docker compose; the user chose SQLite only on 2026-12-09, a deliberate deviation from the brief's PostgreSQL or MySQL, see `../../audit.md`). Reasons: the trainer's stack for this module, strong typing for date and balance logic, transactions plus an in-process mutex on single-writer SQLite for safe balance updates, zero set-up for the reviewer, and an OpenAPI document at `docs/api/openapi.yaml`.

## Q3. Is a web page required, or is an API with Swagger UI enough?
[Answer]: Build a small web page for the main flows if time allows. API with Swagger UI is accepted only if the trainer allows it. The API enforces every rule either way.

## Q4. How do users sign in?
[Answer]: Seeded users sign in with email and password. Passwords are stored as bcrypt hashes. Login returns a JWT bearer token. There is no sign-up and no password reset. A missing or bad token gives 401.

## Q5. Which days count as the weekend?
[Answer]: Friday and Saturday (Bangladesh), configurable with env `WEEKEND_DAYS`. This is the only reading where Thursday to Saturday costs 1 working day, as in the story. ASSUMPTION TO CONFIRM with Nadia. Public holidays are out of scope and count as working days.

## Q6. When is the balance deducted?
[Answer]: On approval. Pending requests are reserved against the balance check: available = balance minus pending days. Rejecting or cancelling a pending request releases the reservation. A request whose days equal the available balance is accepted; one more day is refused.

## Q7. Which timezone decides "from is not in the past"?
[Answer]: Asia/Dhaka. Today's date is taken in Asia/Dhaka, and a from date equal to today is allowed.

## Q8. How are roles and ownership enforced?
[Answer]: Every route needs a JWT except login. Employees see only their own requests and balances (another user's record answers 404). Managers act only on requests of their direct reports. Errors: 422 with the list of invalid fields, 401, 403, 404, 409.

## Q9. Who approves a manager's own request, and who approves the top-level manager?
[Answer]: A manager never approves their own request (403). Their own manager approves it. Each employee has exactly one manager. The top-level manager's manager is a seeded Director/HR user. A manager trying to decide a request of someone who is not their report gets 403.

## Q10. What happens when a request crosses the year end (28 Dec to 3 Jan)?
[Answer]: Working days are split across both calendar years' balances. The request is refused (422) if either year's balance is short. Approval deducts from each year. Balances for the next year must exist, otherwise the request is refused with a clear message.

## Q11. What counts as an overlap?
[Answer]: Any shared calendar day, both end days included, with another pending or approved request of the same employee, for any leave type. A new request starting on the last day of an existing one is refused (LM-E-03). Rejected and cancelled requests do not block.

## Q12. How does the letter work and what languages must it support?
[Answer]: One template with placeholders `{{name}}`, `{{type}}`, `{{from}}`, `{{to}}`, `{{days}}`, rendered as HTML (PDF optional) only for approved requests. A letter never shows `{{...}}`: if a value is missing, generation fails with a clear error. Bangla names and text are UTF-8 and print correctly. Dates are shown as DD Month YYYY.

## Q13. Can a leave type be changed or removed after use?
[Answer]: Types can be created, edited and listed; no delete. Name is unique ignoring case and spaces, at most 50 characters; days per year a whole number from 1 to 365. Changing days per year affects balances created afterwards, not existing ones.

## Q14. Which things are out of scope?
[Answer]: Holidays calendar, half days, carry forward, attendance, email, sign-up, password reset, multiple companies. The reason field is limited to 500 characters and accepts Bangla.

## Q15. What happens to a request with no working days or invalid dates?
[Answer]: A request with 0 working days (weekend only) is refused (LM-E-01). From must not be after to and not in the past. Invalid fields give 422 with the list of fields. An unknown leave type or employee id gives 404.

## Q16. How must it run and be tested?
[Answer]: `npm run setup` then `npm start` starts the API on a SQLite file, with migrations, invented seed data and a `.env.example` without secrets. Every validation rule (LM-V) and edge case (LM-E) has at least one test named after it, traced in the build-and-test summary.
