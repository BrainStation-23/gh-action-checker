# User stories and acceptance criteria

**BMAD agent:** PO

One block per story. Each story names its epic and requirement IDs and has at least one Given/When/Then
acceptance criterion. The checker counts stories ("As a …") and criteria ("Given …").

## US-01 Sign in and role checks
**Epic:** E1 · **Requirements:** LM-FR-08, LM-V-05 · **Priority:** Must · **Estimate:** 3

As a a seeded user (Employee, Manager or Director), I want to sign in and only reach what my role allows, so that leave data stays private.

**Acceptance criteria**
- Given a seeded employee, when they sign in with correct credentials, then they receive a session token and their role.
- Given no token or a wrong password, when a protected endpoint is called, then the API answers 401.
- Given an Employee token, when they call a manager-only endpoint, then the API answers 403.
- Given a request for another user's record that does not exist or is not theirs, when it is fetched, then the API answers 404.

**Notes:** No sign-up; accounts come only from seed data. The Director sits above top-level managers who have no manager.

## US-02 Seed data with Bangla names
**Epic:** E1 · **Requirements:** LM-E-09, LM-FR-02 · **Priority:** Must · **Estimate:** 2

As a a trainer, I want to start with `npm run setup` and invented employees, managers, a Director and leave types, including Bangla names, so that I can test every flow at once.

**Acceptance criteria**
- Given a fresh database, when the app starts, then migrations run and seed employees, managers, a Director and balances exist.
- Given an employee named in Bangla, when the employee list is fetched, then the name is returned unchanged in UTF-8.
- Given the seed has already run, when the app restarts, then no duplicate rows are created.

**Notes:** Each employee has exactly one manager; seed data is invented and contains no secrets.

## US-03 Create a leave type
**Epic:** E2 · **Requirements:** LM-FR-01, LM-V-01, LM-V-02 · **Priority:** Must · **Estimate:** 3

As a manager, I want to create a leave type with a name and days per year, so that employees can apply for it.

**Acceptance criteria**
- Given a manager, when they create "Annual Leave" with 20 days, then the type is saved and returned with its id.
- Given a type named "Annual Leave" exists, when a manager creates " annual  leave" (different case or spaces), then the API answers 422 listing the name field as duplicate.
- Given a name of 51 characters or an empty name, when it is submitted, then the API answers 422 listing the name field.
- Given days per year of 0, 366, 2.5 or text, when it is submitted, then the API answers 422 listing the days field.
- Given a name of exactly 50 characters and 365 days, when it is submitted, then it is accepted.

**Notes:** Uniqueness ignores case and surrounding or repeated spaces. Only Managers may create types (Employee gets 403).

## US-04 Edit and list leave types
**Epic:** E2 · **Requirements:** LM-FR-01, LM-V-01, LM-V-02, LM-V-05 · **Priority:** Must · **Estimate:** 3

As a manager, I want to edit and list leave types, so that I can correct names and yearly allowances.

**Acceptance criteria**
- Given existing leave types, when a manager lists them, then every type is returned with name and days per year.
- Given an existing type, when a manager changes its days per year to 25, then the change is saved and listed.
- Given a type id that does not exist, when a manager edits it, then the API answers 404.
- Given an edit that renames a type to another type's name or sets days to 0, when submitted, then the API answers 422 listing the field.

**Notes:** Renaming a type to its own current name is allowed.

## US-05 Yearly balance per leave type
**Epic:** E2 · **Requirements:** LM-FR-02 · **Priority:** Must · **Estimate:** 3

As a employee, I want to have a yearly balance for each leave type, so that I know how many days I can still take.

**Acceptance criteria**
- Given a leave type with 20 days per year, when a year's balance is first needed for an employee, then it is created with 20 days.
- Given a new leave type is created, when an employee's balances are listed, then the new type appears with its full days.
- Given an employee id that does not exist, when balances are requested, then the API answers 404.
- Given an Employee, when they ask for another employee's balances, then the API answers 403 or 404 and shows nothing.

**Notes:** Balances are per employee, type and year. Pending requests reserve days; approval deducts them. No carry forward.

## US-06 Apply and preview working days
**Epic:** E3 · **Requirements:** LM-FR-03, LM-V-03, LM-V-05, LM-E-01 · **Priority:** Must · **Estimate:** 5

As a employee, I want to apply with leave type, from, to and reason and see the working days it will use, so that I know the cost before I submit.

**Acceptance criteria**
- Given a valid type and a Sunday-to-Thursday range, when I preview, then the response shows 5 working days.
- Given a range that spans Friday and Saturday, when I preview, then those two days are not counted (WEEKEND_DAYS).
- Given a range with only Friday and Saturday (0 working days), when I submit, then the API answers 422 and no request is created.
- Given a from date after the to date, an invalid date, or a from date in the past, when I submit, then the API answers 422 listing the date fields.
- Given an unknown leave type id, when I submit, then the API answers 404.
- Given a valid request, when I submit, then it is saved as pending and the days are reserved from my balance.

**Notes:** Weekend is Friday and Saturday by default; change it with the `WEEKEND_DAYS` setting. Holidays are out of scope.

## US-07 Reason and Bangla text
**Epic:** E3 · **Requirements:** LM-FR-03, LM-V-04, LM-E-09 · **Priority:** Must · **Estimate:** 2

As a employee, I want to give a reason of up to 500 characters in any language, including Bangla, so that my manager understands my request.

**Acceptance criteria**
- Given a reason written in Bangla, when I submit, then it is saved and shown back unchanged.
- Given an empty or blank reason, when I submit, then the API answers 422 listing the reason field.
- Given a reason of 501 characters, when I submit, then the API answers 422 listing the reason field.
- Given a reason of exactly 500 characters, when I submit, then it is accepted.

**Notes:** Count characters, not bytes, so Bangla text is not cut early.

## US-08 Balance limit on a request
**Epic:** E3 · **Requirements:** LM-FR-03, LM-FR-02, LM-E-02 · **Priority:** Must · **Estimate:** 3

As a employee, I want to be told when I ask for more days than I have, so that my balance never goes below zero.

**Acceptance criteria**
- Given 5 days remaining, when I apply for exactly 5 working days, then the request is accepted.
- Given that request is pending (all 5 days reserved), when I apply for one more working day, then the API answers 422 for insufficient balance.
- Given 4 days remaining, when I apply for 5 working days, then the API answers 422 and shows the remaining days.

**Notes:** Pending requests count against the balance, so two pending requests cannot overspend it.

## US-09 Refuse overlapping requests
**Epic:** E3 · **Requirements:** LM-FR-03, LM-E-03 · **Priority:** Must · **Estimate:** 3

As a employee, I want to be stopped from booking dates I already booked, so that I have no double leave.

**Acceptance criteria**
- Given an approved request from 10 to 14, when I apply from 14 to 16, then the API answers 409 or 422 as overlap and nothing is saved.
- Given a pending request from 10 to 14, when I apply from 14 to 16, then it is refused as overlap.
- Given an approved request from 10 to 14, when I apply from 15 to 16, then it is accepted.
- Given a rejected or cancelled request from 10 to 14, when I apply from 12 to 13, then it is accepted.

**Notes:** Overlap is checked against pending and approved requests only, on the same employee; the first and last days are inclusive.

## US-10 Request across the year end
**Epic:** E3 · **Requirements:** LM-FR-02, LM-FR-03, LM-E-04 · **Priority:** Must · **Estimate:** 5

As a employee, I want to apply for leave from 28 Dec to 3 Jan, so that one trip is one request even across two years.

**Acceptance criteria**
- Given enough balance in both years, when I apply from 28 Dec to 3 Jan, then the working days are split by year, one request is saved, and each year's balance is reserved for its own part.
- Given enough balance in the old year but not in the new year, when I apply, then the API answers 422 naming the short year and nothing is reserved.
- Given enough balance in the new year but not in the old year, when I apply, then the API answers 422 naming the short year and nothing is reserved.
- Given such a request is later approved, when the balances are read, then each year shows its own deduction.

**Notes:** Decision recorded in the SRS: split working days across both years' balances; refuse if either is short. Both years use the same leave type.

## US-11 See my requests and cancel a pending one
**Epic:** E3 · **Requirements:** LM-FR-04, LM-V-05 · **Priority:** Must · **Estimate:** 3

As a employee, I want to see my own requests and balances and cancel a pending request, so that I can track and withdraw leave.

**Acceptance criteria**
- Given I have requests, when I list them, then I see only my own, with status, dates and working days.
- Given a pending request of mine, when I cancel it, then its status is cancelled and the reserved days return to my balance.
- Given another employee's request id, when I try to read or cancel it, then the API answers 404.
- Given a request id that does not exist, when I cancel it, then the API answers 404.

**Notes:** A cancelled request no longer counts for overlap checks.

## US-12 Approved requests cannot be cancelled
**Epic:** E3 · **Requirements:** LM-FR-04, LM-E-07 · **Priority:** Must · **Estimate:** 1

As a employee, I want to be told that an approved request cannot be cancelled, so that approved leave and balances stay consistent.

**Acceptance criteria**
- Given my request is approved, when I cancel it, then the API answers 409 and the status and balance are unchanged.
- Given my request is rejected or already cancelled, when I cancel it, then the API answers 409.
- Given my request is pending, when I cancel it, then it is cancelled.

**Notes:** Only pending requests can be cancelled.

## US-13 Approve or reject a report's request
**Epic:** E4 · **Requirements:** LM-FR-05, LM-FR-06 · **Priority:** Must · **Estimate:** 5

As a manager, I want to approve or reject my reports' requests with a comment, so that leave is decided and balances stay right.

**Acceptance criteria**
- Given a pending request from my report, when I approve it with a comment, then its status is approved, the comment is saved and the balance is reduced by the working days.
- Given a pending request from my report, when I reject it with a comment, then its status is rejected and the reserved days return to the balance.
- Given a pending request, when I decide without a comment, then the API answers 422 listing the comment field.
- Given a request id that does not exist, when I decide on it, then the API answers 404.

**Notes:** The Director decides on requests of top-level managers. A comment is required; length limit 500.

## US-14 Only my own reports
**Epic:** E4 · **Requirements:** LM-FR-05, LM-E-05 · **Priority:** Must · **Estimate:** 2

As a manager, I want to be blocked from approving my own request or a request of someone else's report, so that approval is never abused.

**Acceptance criteria**
- Given my own pending request, when I try to approve it, then the API answers 403 and nothing changes.
- Given a pending request of an employee who reports to another manager, when I approve it, then the API answers 403.
- Given an Employee token, when they call approve or reject, then the API answers 403.
- Given a top-level manager's request, when the Director approves it, then it is accepted.

**Notes:** The check runs in the API, not only in the page.

## US-15 Decide only on pending requests
**Epic:** E4 · **Requirements:** LM-FR-05, LM-FR-06, LM-E-06 · **Priority:** Must · **Estimate:** 2

As a manager, I want to be told when a request is no longer pending, so that I cannot decide twice or deduct twice.

**Acceptance criteria**
- Given a request already approved, when I approve it again, then the API answers 409 and the balance is deducted only once.
- Given a request already rejected, when I approve it, then the API answers 409.
- Given a request the employee cancelled, when I reject it, then the API answers 409.
- Given two managers' calls arrive at once for the same request, when both run, then one succeeds and the other gets 409.

**Notes:** Guard with a status check in one database transaction.

## US-16 Download the approval letter
**Epic:** E5 · **Requirements:** LM-FR-07, LM-E-08, LM-E-09 · **Priority:** Must · **Estimate:** 5

As a employee, I want to download a letter for my approved request, so that I have a document for my records.

**Acceptance criteria**
- Given an approved request, when I download the letter, then I get HTML with name, type, from, to and days filled in from the template.
- Given my name is in Bangla, when the letter is downloaded, then the name prints correctly in UTF-8.
- Given a request that is pending, rejected or cancelled, when I ask for the letter, then the API answers 409.
- Given the template has a placeholder with no value (for example an unknown `{{x}}`), when the letter is built, then the API answers with a clear error naming the placeholder and never returns raw `{{...}}`.
- Given another employee's request, when I ask for its letter, then the API answers 404.

**Notes:** One template with `{{name}}`, `{{type}}`, `{{from}}`, `{{to}}`, `{{days}}`. Values are HTML-escaped. The manager of the employee may also download it.

## US-17 Web page or Swagger UI
**Epic:** E5 · **Requirements:** LM-FR-08 · **Priority:** Must · **Estimate:** 3

As a employee or manager, I want a small web page, or Swagger UI if the trainer allows, covering every flow, so that I can use leave management without writing API calls.

**Acceptance criteria**
- Given I open the page, when I sign in, then I can apply, list, cancel, and (as a manager) manage types and decide on requests.
- Given I submit invalid data on the page, when the API answers 422, then the page shows the field errors.
- Given I am not signed in, when I open a protected page, then I am sent to sign-in.
- Given `docs/api/openapi.yaml`, when Swagger UI loads, then every endpoint used by the flows is listed.

**Notes:** The API still enforces every rule; the page adds no rule of its own.

## Requirement coverage

| Requirement | Stories |
|---|---|
| LM-FR-01 | US-03, US-04 |
| LM-FR-02 | US-02, US-05, US-08, US-10 |
| LM-FR-03 | US-06, US-07, US-08, US-09, US-10 |
| LM-FR-04 | US-11, US-12 |
| LM-FR-05 | US-13, US-14, US-15 |
| LM-FR-06 | US-13, US-15 |
| LM-FR-07 | US-16 |
| LM-FR-08 | US-01, US-17 |
| LM-V-01 | US-03, US-04 |
| LM-V-02 | US-03, US-04 |
| LM-V-03 | US-06 |
| LM-V-04 | US-07 |
| LM-V-05 | US-01, US-04, US-06, US-11 |
| LM-E-01 | US-06 |
| LM-E-02 | US-08 |
| LM-E-03 | US-09 |
| LM-E-04 | US-10 |
| LM-E-05 | US-14 |
| LM-E-06 | US-15 |
| LM-E-07 | US-12 |
| LM-E-08 | US-16 |
| LM-E-09 | US-02, US-07, US-16 |
