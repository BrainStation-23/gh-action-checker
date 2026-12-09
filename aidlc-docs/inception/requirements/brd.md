# Business Requirements Document (BRD)

**BMAD agent:** Analyst

The business view: why the system is needed and how success is measured. No technical detail here.

## Business problem
Acme Textiles has 120 employees. Leave is tracked in a spreadsheet kept by Nadia, the HR officer. The spreadsheet has failed in four ways: it counted weekends, so a leave from Thursday to Saturday used 3 days instead of 1; two overlapping requests were both approved because the first ended on the day the second began; a manager approved 4 days for an employee who had 3 left; and the approval letter printed "Dear {{name}}" instead of the employee's name because of a template typo. Employees cannot see their balance before asking, managers can approve anything, and Nadia spends time correcting numbers and settling disputes. Wrong balances cause disputes about pay and unpaid leave and reduce trust in HR. One question was never answered: what happens to leave from 28 December to 3 January.

## Business objectives
| ID | Objective | Measure of success |
|---|---|---|
| BO-01 | Balances are always correct | 0 balance corrections by HR in the first 3 months; weekends never counted |
| BO-02 | Nobody can take more leave than they have | 0 requests approved above the available balance |
| BO-03 | No double-booked leave | 0 overlapping approved requests for one employee |
| BO-04 | Employees know their balance before they apply | 100% of applications show days used and remaining balance first |
| BO-05 | Only the right person decides | 100% of decisions made by the employee's own manager, never by the employee |
| BO-06 | Faster decisions | Median time from request to decision under 1 working day |
| BO-07 | Professional approval letters | 100% of letters free of template codes; Bangla names printed correctly |
| BO-08 | Less HR effort | Nadia spends under 1 hour a week on leave admin |

## Stakeholders
| Stakeholder | Needs | Decision power |
|---|---|---|
| Managing Director | Trustworthy numbers, control over who approves | Approves the project and the rules |
| Nadia, HR officer | Maintain leave types, fewer disputes | Approves leave types and policy rules |
| Managers | Clear list of their team's requests, quick decision | Approve or reject own team's requests |
| Employees | Apply easily, see balance, get a letter | Use the system |
| Director/HR | Decide on the top-level manager's own leave | Approves that manager's requests |

## Current process (as-is)
An employee asks a manager by message or in person. The manager agrees verbally or by note. Nadia writes the dates in the spreadsheet and subtracts days by hand, counting weekends. Nobody checks overlaps or the balance. For an approved leave Nadia fills in a letter template by hand, which sometimes shows an unfilled code. Employees ask Nadia for their balance.

```mermaid
flowchart TD
    A[Employee asks manager] --> B[Manager agrees by message]
    B --> C[Nadia updates spreadsheet by hand]
    C --> D[Days counted including weekends]
    D --> E[Letter filled by hand]
    E --> F[Disputes when balance is wrong]
```

## Future process (to-be)
The employee signs in, chooses a leave type and dates, and sees the working days (weekends not counted) and the remaining balance before submitting. The request is refused when it overlaps another request, has no working days, or exceeds the available balance. The employee's own manager sees the request and approves or rejects it with a comment; nobody can decide their own request. On approval the balance is reduced and the employee can download a letter. The employee can cancel a request that is still pending.

```mermaid
flowchart TD
    A[Employee sees balance and applies] --> B{Rules pass?}
    B -- No --> C[Clear refusal reason]
    B -- Yes --> D[Pending request]
    D --> E{Own manager decides}
    E -- Reject with comment --> F[Balance unchanged]
    E -- Approve with comment --> G[Balance reduced]
    G --> H[Employee downloads letter]
    D --> I[Employee cancels pending]
    I --> F
```

## Business rules
| ID | Rule |
|---|---|
| LM-BR-01 | Only working days are counted; Friday and Saturday are the weekend (to be confirmed with HR) and are never deducted. |
| LM-BR-02 | A request with no working days is refused. |
| LM-BR-03 | Each employee has a yearly balance per leave type, set from the days per year of the type. |
| LM-BR-04 | Days available = balance minus days in the employee's pending requests. A request may use up to exactly the days available, never more. |
| LM-BR-05 | The balance is reduced when the request is approved, not before. |
| LM-BR-06 | Pending and approved requests of one employee may not share any day, including the first and last day. |
| LM-BR-07 | A leave starting date cannot be in the past, judged by the date in Bangladesh (Asia/Dhaka). |
| LM-BR-08 | A leave crossing the year end is split: working days are taken from each calendar year's balance, and the request is refused if either year's balance is short. |
| LM-BR-09 | Each employee has exactly one manager; only that manager decides their requests. |
| LM-BR-10 | Nobody approves or rejects their own request. The top-level manager's requests are decided by the Director/HR. |
| LM-BR-11 | A decision is made once. Only pending requests can be approved, rejected or cancelled. |
| LM-BR-12 | A decision carries a comment from the manager. |
| LM-BR-13 | An approved request gives a letter from one company template; the letter never shows unfilled template codes and prints names in any script, including Bangla. |
| LM-BR-14 | Leave type names are unique ignoring case and spaces; days per year is a whole number from 1 to 365. |
| LM-BR-15 | An employee sees only their own requests and balances. |
| LM-BR-16 | Public holidays, half days, carry forward and attendance are not handled in this release. |

## Constraints, assumptions and dependencies
- Weekend days (Friday and Saturday) are an assumption to confirm with Nadia; the rule can be changed by configuration.
- Public holidays count as working days until a holiday calendar is added.
- Employee, manager and leave type data are loaded by the company at start; no self sign-up.
- Delivery within about 2 hours of AI-assisted work for the training project; no email notifications.
- Dependency: HR provides the list of employees, managers and yearly days per leave type.

## Approval
| Name (role) | Decision | Date |
|---|---|---|
| Managing Director | Pending review | 2026-12-09 |
| Nadia (HR officer) | Pending review: confirm weekend days | 2026-12-09 |
