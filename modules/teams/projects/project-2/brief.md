# HR and CRM team projects · Project 2: Sutoli Tees

The question paper says how to plan, build, test, deploy, present and hand in.

## The brief

Sutoli Tees sells plain and printed T-shirts in its shop and online. Its biggest orders are from companies that want
100 to 500 tees in mixed sizes and colours. It has 5 sales staff (2 of them senior) and 6 print operators, who work two
shifts: 10:00–16:00 and 16:00–22:00. Leads are shared in a group chat, attendance is a paper register, and targets are in
a spreadsheet.

Last month a 300-piece lead went to a salesperson who was on leave. The client waited six days and ordered elsewhere.

## Requirements (12)

**CRM**
1. Customers, with their history.
2. Leads with the quantity, sizes, colours and deadline.
3. Stages: new, contacted, quotation, won, lost. A lost one has a reason.
4. A report of won, open and lost leads per salesperson, with how fast each lead was first contacted.

**HR**
5. Employees, with their role, seniority and login.
6. Leave requests and approval, counted in working days.
7. Check-in and check-out.
8. The two shifts and a weekly roster: who works which day and shift. It refuses a person on approved leave and a person
   in two shifts at the same time.

**HR and CRM together**
9. A new lead goes only to a salesperson who is rostered for the current shift, checked in and not on approved leave. A
   lead of 100 pieces or more goes only to a senior salesperson. Among those, the one with the fewest open leads gets it;
   on a tie, the one who has waited longest since their last lead. The salesperson gets an in-app notice.
10. If nobody eligible is checked in, the lead waits and the sales manager gets an in-app notice; it is given out at the
    next check-in. A salesperson who has checked out counts as away, even if their shift has not ended.
11. A lead not moved to "contacted" within 2 working hours goes to the next eligible salesperson, and the manager is told.
    The clock counts only shift hours on working days: a lead that arrives at 21:30 on a Thursday is due at 11:30 on
    Sunday.
12. Each salesperson has a monthly target on their employee record, and sees their won revenue against it at any time.

## Tech specs

| | |
|---|---|
| Roles | owner, sales manager, salesperson, operator |
| Main tables | customers, leads, lead\_owner\_history, employees, shifts, roster\_entries, leave\_requests, attendance, targets, notifications |
| Key endpoints | `POST /leads`, `PATCH /leads/{id}/stage`, `POST /leave-requests`, `POST /leave-requests/{id}/approve`, `POST /attendance/check-in`, `POST /attendance/check-out`, `GET /roster?week=`, `POST /roster-entries`, `GET /targets/me`, `GET /reports/leads?month=` |
| Background job | runs every minute: moves leads past their 2-hour deadline (requirement 11) |
| Key checks | a lead is assigned inside a lock, so two leads at the same moment never break the fewest-open rule; one owner per open lead |

These are a starting point: change them if your design needs to, and say why in the SRS.

## You decide

- Whether the target counts won leads or confirmed orders.

## Not in this project

Hiring, performance reviews, payroll, printing work, point of sale, stock, online shop, accounting and commissions.

## Demo

Replay last month's story: a senior salesperson is on leave, the other checks in, and the 300-piece lead goes to the one
at work. Then a lead left uncontacted moves on after 2 working hours.

## How to submit
Fill in `SUBMISSION.md` (from the starter) with your team's name, repo, project and stack, commit it, and send the repo
link to the trainer. Permitted stack names and examples: `SUBMISSION-FORMAT.md` in the checker repo.
