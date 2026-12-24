# HR and CRM team projects · Project 1: Boipara Books

The question paper says how to plan, build, test, deploy, present and hand in.

## The brief

Boipara Books sells books, stationery and gifts in its shop and online. Its biggest orders come from schools that buy
textbooks for a whole class each term. It has 2 sales staff, 3 cashiers and 2 store staff, and runs a stall at a
two-week book fair every year. Today it keeps everything in notebooks and email.

In January a school asked for 300 class-six textbooks. Its salesperson went on leave for a week, nobody else knew, and
the school bought elsewhere. At last year's book fair, schools left their details at the stall and nobody called them
back.

## Requirements (12)

**CRM**
1. Customers, with their type (school, shop, person) and their history of orders and contacts.
2. Enquiries moving through stages: new, quotation, won, lost. A lost one has a reason.
3. An owner and a next follow-up date on each open enquiry. Follow-ups two working days late are listed for the manager.
4. A monthly report of won, open and lost enquiries per salesperson.

**HR**
5. Employees, with their department, role and login. A salesperson can be marked as trained for school accounts.
6. Leave requests and approval, counted in working days against a yearly balance.
7. Check-in and check-out.
8. A weekly roster: who works which day and shift, including the book fair stall. It refuses a person on approved leave
   and a person in two shifts at the same time.

**HR and CRM together**
9. When a salesperson's leave is approved, their open orders move to a colleague who is checked in and has the fewest
   open orders. A school order moves only to a colleague trained for school accounts. The colleague gets an in-app
   notice and a follow-up for each order, due the next working day.
10. An enquiry entered at the book fair stall goes to the person rostered at the stall at that moment.
11. If nobody eligible is checked in, the orders wait without an owner and the shop owner gets an in-app notice. They move
    at the next check-in of an eligible colleague.
12. If the leave is cancelled after the orders have moved, they stay with the colleague, and the history of who held each
    order is kept.

## Tech specs

| | |
|---|---|
| Roles | owner, manager, salesperson, staff |
| Main tables | customers, enquiries, enquiry\_owner\_history, follow\_ups, employees, leave\_requests, attendance, roster\_entries, notifications |
| Key endpoints | `POST /enquiries`, `PATCH /enquiries/{id}/stage`, `POST /leave-requests`, `POST /leave-requests/{id}/approve`, `POST /leave-requests/{id}/cancel`, `POST /attendance/check-in`, `GET /roster?week=`, `POST /roster-entries`, `GET /reports/enquiries?month=` |
| Events | leave approved and check-in each run the reassignment (requirements 9 and 11) in one transaction |
| Key checks | one owner per open enquiry; a roster entry never overlaps another or approved leave; leave never exceeds the balance |

These are a starting point: change them if your design needs to, and say why in the SRS.

## You decide

- How many open orders one person may hold before the next one goes to the manager instead.

## Not in this project

Hiring, performance reviews, payroll, half-day leave, monthly hours reports, point of sale, stock, online shop and
accounting.

## Demo

Replay the January story: the leave is approved, and the school's order lands with a trained colleague, who calls the
school the next working day. Then a book fair enquiry goes to the person at the stall.

## How to submit
Fill in `SUBMISSION.md` (from the starter) with your team's name, repo, project and stack, commit it, and send the repo
link to the trainer. Permitted stack names and examples: `SUBMISSION-FORMAT.md` in the checker repo.
