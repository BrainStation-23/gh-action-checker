# HR module · Problem statements

Three stories, one per level. Each hides the requirements, validation rules and edge cases of its brief
(`projects/project-N/brief.md`); finding them is part of the requirement analysis. All companies and people are
invented.

---

## Project 1 (Junior) · Leave Management

### "The Spreadsheet That Lied"

Acme Textiles has 120 employees and one HR officer, Nadia. For years, leave requests arrived on paper slips, and
every Friday Nadia copied them into a spreadsheet.

Last month the spreadsheet lied. Rahim from the dyeing unit applied for annual leave from Thursday to Saturday. The
spreadsheet counted the weekend and took three days from his balance instead of one. Two weeks later, Farzana's
manager approved two overlapping requests for the same week, because nobody noticed the first one ended on the day
the second began. Karim asked for four days when he had only three left; his manager approved anyway, and nobody
checked.

The final straw was a letter. The approval letter Nadia printed for an employee began "Dear {{name}}". The template
had a typo, and the letter went out like that.

The managing director has had enough. She wants a small system:
- employees apply for leave and see their balance before they submit;
- managers approve or reject only their own team's requests, and never their own;
- balances are always right, with weekends not counted;
- an approved request produces a proper letter, even when the employee's name is written in Bangla.

She also asked a question Nadia could not answer: *"What happens when someone applies from 28 December to
3 January?"* You decide, and you write your answer down.

**Your task:** build the Leave Management system for Acme Textiles in about two hours with your AI assistant.
Every rule above must hold even when someone tries to break it, and every rule needs a test that proves it.

---

## Project 2 (Mid) · Recruitment

### "Two Hundred CVs and a Missing Engineer"

Acme Digital, a growing software company in Dhaka, posted a backend engineer opening on a public board. The post
said "apply by 15 March". Applications kept arriving on 20 March, on 2 April and even in May, because nobody
remembered to take the post down.

The recruiter, Tanvir, now has 200 CVs in his inbox. Some are images renamed to `.pdf`; one is an empty file. Seven
people applied twice with the same email, once in capitals and once without. When the hiring manager asked for
"candidates with three to five years of experience who scored at least 4 in the interview", Tanvir spent the
afternoon scrolling.

Then things got worse:
- A candidate was moved straight from "Applied" to "Hired" by mistake, skipping every interview.
- Two recruiters updated the same candidate at the same minute, and one change silently vanished.
- An interviewer was booked for two interviews, at 10:00 and at 10:30, on the same morning.
- The company needed two engineers; four people received offers.
- A contract hire's offer letter promised a permanent employee's probation clause and no contract term at all.

The CTO wants a recruitment system:
- job posts go live, close on their deadline (Dhaka time), and close themselves once the openings are filled;
- candidates find jobs by searching and filtering on keyword, department, location, type and salary range;
- recruiters filter applicants instead of scrolling;
- candidates move through the pipeline only in allowed steps;
- interviews never clash;
- offer letters pick the right clauses for the candidate's employment type and grade.

**Your task:** build the Recruitment system for Acme Digital in about three hours with your AI assistant. Search
must survive anything a user types, Bangla text and `' OR 1=1 --` included. Every rule needs a test that proves it.

---

## Project 3 (Senior) · Fleet Management with Rule-Based Letters and a Mobile API

### "The Truck That Should Not Have Left"

Acme Logistics runs 80 trucks and 110 drivers for three client companies from one depot in Gazipur. One Monday
morning, truck DHA-11-2045 left for Chattogram with a driver whose licence had expired nine days earlier. The
truck's insurance had expired too. Nobody knew: the expiry dates lived in a notebook.

The highway police stopped the truck at Comilla. The fine was the smallest problem; the client threatened to end
the contract.

The HR manager, Shirin, says drivers were supposed to get a warning letter a month before their licence expired.
But letters are written by hand, so some drivers got three warnings in one week and others none. Half the drivers
prefer Bangla, and the letters were always in English.

The drivers have their own complaint. The phone app they use to start and end trips loses signal on the highway.
When the network returns, the app sends the request again and the system records two trips. One driver's trip
shows an end odometer lower than the start. Another driver had two trips open at once.

The operations director wants a platform:
- **No unsafe trip starts.** An expired licence, registration or insurance blocks assignment and trip start,
  judged by Bangladesh time, even at midnight.
- **Reliable trips on a bad network.** Drivers start and end trips through a versioned mobile API, and a retry
  never creates a second trip.
- **Rules HR can change without code.** HR writes rules such as "licence expires within 30 days → send a warning
  letter" and tests them with a dry run before switching them on.
- **The right letter, once.** Letters go out in the driver's own language, never twice within the cool-down, and
  are retried when the mail server is down.
- **No crossing between companies.** One client company never sees another's trucks, trips or letters.
- **Safe templates.** A template containing `{{7*7}}` prints exactly that and never runs as code.

**Your task:** build the platform's backend and mobile API for Acme Logistics in about three hours with your AI
assistant. Decide what "expires today" means, write it down, and prove every rule with a test.

---

## How to submit

Pick one story, build it in your own **public** repo from the `starter/` folder, then fill in `SUBMISSION.md`:

```yaml
  - name: <your name>
    repo: <owner/name>
    project: <project-1 | project-2 | project-3>
    track: code
    stack: <a permitted name>        # or parts: for apps in folders
```

| Story | Project key | Must include |
|---|---|---|
| The Spreadsheet That Lied | `project-1` | Back end with REST API and database |
| Two Hundred CVs and a Missing Engineer | `project-2` | Back end with REST API and database, public job pages, HR screen |
| The Truck That Should Not Have Left | `project-3` | Back end with REST API and versioned mobile API; no app |

Permitted stack names: `node`, `react`, `vue`, `angular`, `react-native`, `dotnet`, `php`, `go`, `rust`, `python`,
`java`, `kotlin`, `android`, `ios`, `flutter`, `playwright`, `cypress`, `static`, plus everyday spellings such as
`laravel`, `django`, `spring-boot`, `nextjs`, `expo`. The full list with examples is in `SUBMISSION-FORMAT.md`.
