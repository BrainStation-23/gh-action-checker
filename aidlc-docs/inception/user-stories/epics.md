# Epics

**BMAD agent:** PO

Epics for Leave Management at Acme Textiles. Requirement IDs come from `modules/hr/projects/project-1/brief.md`.

| ID | Epic | Goal | Requirements | Stories |
|---|---|---|---|---|
| E1 | Auth and seed data | Employees, managers and a Director sign in with seeded accounts; every call is checked for identity and role; Bangla names survive end to end | LM-E-09, LM-V-05 | US-01 to US-02 |
| E2 | Leave types and balances | Managers maintain valid leave types; every employee has a correct yearly balance per type | LM-FR-01, LM-FR-02, LM-V-01, LM-V-02, LM-V-05 | US-03 to US-05 |
| E3 | Apply and cancel | Employees apply for leave, see the working days it will use, track their requests and cancel pending ones; bad requests are refused with clear errors | LM-FR-03, LM-FR-04, LM-V-03, LM-V-04, LM-V-05, LM-E-01, LM-E-02, LM-E-03, LM-E-04, LM-E-07 | US-06 to US-12 |
| E4 | Approval workflow | Managers decide only on their own reports' pending requests, and an approval reduces the balance | LM-FR-05, LM-FR-06, LM-E-05, LM-E-06 | US-13 to US-15 |
| E5 | Letters and web page | An approved request downloads as a letter built from one template; a small web page or Swagger UI exposes every flow | LM-FR-07, LM-FR-08, LM-E-08, LM-E-09 | US-16 to US-17 |

**Decisions applied across epics:** a request that crosses the year end is split by working days across both years' balances and refused if either year is short (LM-E-04); the weekend is Friday and Saturday, set by `WEEKEND_DAYS`; pending requests reserve balance and approval deducts it; roles are Employee, Manager (seeded) and a Director above top-level managers; errors are 422 (field list), 401, 403, 404, 409.
