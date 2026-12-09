# Personas

**BMAD agent:** PM

AI-DLC stage: User Stories.

Acme Textiles is a fictional garment maker with 120 employees. Leave today is tracked on paper and in chat messages.

## Rubina Akter, Employee (machine operator, Bangla-speaking)
- **Goals:** Ask for leave in a few taps, know how many days she has left, and get a letter she can show at the bank or embassy.
- **Frustrations:** She never knows her balance, requests get lost in chat, and she cannot tell whether a Friday and Saturday count as leave days. Her name is often printed wrongly in Bangla.
- **Uses the system for:** Signing in, applying for leave (LM-FR-03), seeing own requests and balances, cancelling a pending request (LM-FR-04), and downloading the letter of an approved request (LM-FR-07). Sees only her own data; other people's ids answer 404.

## Kamal Hossain, Manager (production supervisor with 8 direct reports)
- **Goals:** Decide quickly and fairly, and keep the line staffed.
- **Frustrations:** Requests arrive verbally, he cannot see who already has leave booked, and he is unsure whether an employee still has days left.
- **Uses the system for:** Listing and deciding requests of his own reports with a comment (LM-FR-05), and creating, editing and listing leave types (LM-FR-01). He also applies for his own leave as an employee; his own request goes to his manager and he can never approve it (LM-E-05).

## Nadia Rahman, HR Officer / Admin (seeded actor)
- **Goals:** Correct balances for 120 people and one clear leave policy.
- **Frustrations:** Manual spreadsheets, disputes over how days were counted, and year-end corrections.
- **Uses the system for:** Nadia is created by seed data; there is no sign-up and no separate HR role in the MVP. She is seeded as a Manager, so she maintains leave types (LM-FR-01) and her seeded balances set the yearly entitlement (LM-FR-02). She also verifies the seed data, the weekend setting (WEEKEND_DAYS) and the year-end rule in the SRS. HR-specific screens (reports, balance adjustment) are out of scope.

## Farhana Ahmed, Director (seeded top approver)
- **Goals:** Keep the approval chain complete so that no one approves their own leave.
- **Frustrations:** Top managers have nobody above them to approve their leave.
- **Uses the system for:** Seeded with the Manager role and no manager of her own. She is the manager of every top-level manager, so she approves their requests. She applies as an employee only if the seed gives her balances; she is never her own approver.
