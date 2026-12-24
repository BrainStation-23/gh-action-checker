# HR and CRM team projects · Project 3: Bokul Blooms

The question paper says how to plan, build, test, deploy, present and hand in.

## The brief

Bokul Blooms is a flower shop that earns most of its money decorating weddings and family events: holud nights,
receptions, birthdays, aqiqahs and get-togethers. It has 6 florists, 3 sales staff and 4 delivery riders. Its busiest
months are the wedding season, from November to February. Enquiries sit on staff phones, and overtime is counted in a
notebook.

Last December the shop took two weddings on a day when two florists were on leave. A rider worked fourteen hours, and one
stage was finished after the guests arrived.

## Requirements (12)

**CRM**
1. Customers, with their history of events.
2. Enquiries moving through stages: new, site visit, quotation, won, lost. A lost one has a reason.
3. On each event: its date, its type (day or evening), and how many florists and riders it needs.
4. An owner and a next follow-up date on each open enquiry, and a list of upcoming events.

**HR**
5. Employees, with their role (florist, rider, sales) and login.
6. Leave requests and approval, full day or half day.
7. Check-in and check-out, with overtime worked out from them and shown per person per month.
8. A weekly roster: who works which day and shift. It refuses a person on approved leave and a person in two shifts at
   the same time.

**HR and CRM together**
9. Naming the people for each won event, from those rostered on its date. Nobody is named for two events on the same day.
10. An event shows how many florists and riders are free on its date: those rostered that day, minus those on approved
    leave and those already named for another event that day. A person on half-day leave counts as free for an evening
    event only.
11. An event cannot be marked as won when too few are free, unless the owner overrides it and writes a reason.
12. If leave is approved for a day that already has a won event, and the event becomes short of staff, the event is
    marked "at risk" and the owner and its salesperson get an in-app notice. It is not cancelled.

## Tech specs

| | |
|---|---|
| Roles | owner, sales, florist, rider |
| Main tables | customers, enquiries, events, event\_staff, overrides, employees, roster\_entries, leave\_requests, attendance, notifications |
| Key endpoints | `POST /enquiries`, `PATCH /enquiries/{id}/stage`, `GET /events/{id}/availability`, `POST /events/{id}/staff`, `POST /events/{id}/override`, `POST /leave-requests/{id}/approve`, `POST /attendance/check-in`, `POST /attendance/check-out`, `GET /roster?week=`, `GET /reports/hours?month=` |
| Events | leave approved checks every won event on those dates (requirement 12) |
| Key checks | availability is worked out from the data each time, never stored; only the owner may override, and the reason is required |

These are a starting point: change them if your design needs to, and say why in the SRS.

## You decide

- How many hours past a shift count as overtime, and when the system warns.

## Not in this project

Hiring, performance reviews, payroll, point of sale, stock, online shop and accounting.

## Demo

Replay last December: a second wedding on a short day is stopped, the owner sees why, and a late leave approval marks a
won event "at risk".

## How to submit
Fill in `SUBMISSION.md` (from the starter) with your team's name, repo, project and stack, commit it, and send the repo
link to the trainer. Permitted stack names and examples: `SUBMISSION-FORMAT.md` in the checker repo.
