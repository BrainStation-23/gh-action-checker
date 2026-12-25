# GitHub Action Checker

Checks each learner's public repo on free GitHub Actions and gives it marks out of 100. A small web app shows the marks,
the git history and the use of AI, in English and Bangla.

![The parts: GitHub Actions clones the learners' repos, checks them by the rules in this repo and saves the marks here; the results app reads the marks and the git history and shows them in the browser](codes/frontend/public/app.svg)

Learner code runs only on GitHub's machines, never on yours.

## Start it

```bash
make up
```

Open http://127.0.0.1:8770. It needs Docker and `make`.

Without Docker, and with a Sync button: `make web` once, then `make api`, and open http://127.0.0.1:8771. This needs `uv` and
Node.js.

## How a commit gets its marks

![The steps: a run starts, the plan finds who has a new commit, the commit is picked, documents, tests, safety and code quality are checked side by side, and the marks are saved in this repo](codes/frontend/public/how.svg)

- A run starts when `main` changes a file in `modules/` or `config/`, or by hand. A weekly run is written in
  `check-all.yml` and switched off for now. A learner's push does not start one. Only learners with a new commit or new rules are checked again.
- By hand: **Actions → check-all → Run workflow**. `only` takes one name (nothing is saved then), `force` checks everyone.
- To **pass**: at least 60% of the marks, and no secrets in the git history. The percent is the line `pass:` in
  `config/scoring.yml`; a module can set its own.

What each item looks for: [the checks](ARCHITECTURE.md#the-checks). Marks and limits are
[settings](ARCHITECTURE.md#settings-and-rules) in `config/`, not code.

## The pages

| Page | Answers |
|---|---|
| Home | Where is everything, how is the group doing, what was pushed last? |
| Results | Who passed, what stops the most people, who built with what, and what is the average of each module and of all together? |
| A learner | What to fix first; the code, commits, branches, runs, pull requests and AI use |
| Git and AI | Who works when, in which languages, with which AI tools, and do the claims match the repo? |
| Growth | How did a repo grow, commit by commit? |
| Runs | What is running now, what failed, and what does its log say? |
| Reports | 13 tables in nine file formats, and two drawn reports: the whole group, or one person |
| How it works, Guide, Paper | A run as a map, the learner's guide, the question paper |
| API | Every address, with a Run button and files for Postman, Insomnia and Bruno |

`⌘K` or `/` searches all of it. Results and papers can be saved in six formats, reports in nine, in English or Bangla.

## Add something

Edit on GitHub or on your computer. Saving under `modules/` or `config/` on `main` starts a run.

### A person

In `modules/<module>/submissions.yml`. The learner sends these lines in `SUBMISSION.md`:

```yaml
submissions:
  - name: Learner One
    repo: learner-one/hr-leave     # must be public
    project: project-1             # a key from module.yml
    stack: node                    # one app at the root; parts: for several
```

Every field and stack name, several apps in one repo, and a second module in the same repo:
[SUBMISSION-FORMAT.md](SUBMISSION-FORMAT.md). Give each learner the `starter/` folder and a brief.

### A module

**Actions → new-module → Run workflow**, then fill in the key, title, week and number of projects. Or:

```bash
python3 scripts/new_module.py sales "Sales module" --week "Week 2" --deactivate-others
```

Then write the briefs and list the people.

### A project

One line in `modules/<module>/module.yml`, a brief in `projects/project-4/brief.md`, and its story in `guide.yml`:

```yaml
projects:
  project-4: { title: "Stock count" }
```

### A stack

One entry in `config/stacks.yml`. Everyone is checked again after it, except where the lock date has passed.

```yaml
bun:
  aliases: [bunjs]
  tools: [node]
  codeql: javascript-typescript
  lint_flavor: javascript
  install: npm install -g bun && bun install
  test: bun test --coverage
  run: bun run start              # listens on $PORT
```

## Set a lock date

Optional. The last commit before the lock counts, and nothing pushed later changes the marks
([details](ARCHITECTURE.md#the-lock)).

```yaml
lock: 2026-12-22                    # to the end of that day in LOCK_ZONE (config/settings.conf)
lock: 2026-12-22T17:00:00+06:00     # or an exact time
```

In `modules/<module>/module.yml` it holds for the whole module. Under one person in `submissions.yml` it holds for that
person, and wins.

## Commands

| Command | Does |
|---|---|
| `make up`, `make down`, `make logs` | Starts the container, stops it, follows its log |
| `make dev`, `make dev-down` | Development in Docker: a change to the code shows at once on http://127.0.0.1:8772 |
| `make web`, `make api` | Builds the pages; runs the app without Docker (`make api PORT=9000` for another port) |
| `make test`, `make types`, `make lint` | Tests; strict types and the shape of every API answer; lint and unused code |
| `make index`, `make enums`, `make api-examples` | Writes the search index, the lists for the pages, the examples of the API page |
| `make alert` | Sends one test message to the chat or the mail that is set ([alerts](ARCHITECTURE.md#the-trainers-part)) |
| `make secrets` | Looks for secrets in the history and the files |

## Read on

| You want to | Read |
|---|---|
| Fill in a submission | [SUBMISSION-FORMAT.md](SUBMISSION-FORMAT.md) |
| Fix a red run | [When something is wrong](ARCHITECTURE.md#when-something-is-wrong) |
| Find a file, or change the checker or the app | [ARCHITECTURE.md](ARCHITECTURE.md) |
| Run the app on a server, with a domain, HTTPS and a login | [DEPLOY.md](DEPLOY.md) |
| Set up the checker in a new organisation | [Set up the checker](ARCHITECTURE.md#set-up-the-checker), about 15 minutes in the browser |
| Know what is safe and why | [SECURITY.md](SECURITY.md) |

## বাংলায় সংক্ষেপে

**কী করে:** শিক্ষার্থীদের public repo নিজে নিজে চেক করে ১০০-তে নম্বর দেয়। চেক চলে GitHub-এ, তাই আলাদা server বা টাকা লাগে না।

**অ্যাপ চালু:** `make up`, তারপর http://127.0.0.1:8770। নম্বর, commit, কোড, AI-এর ব্যবহার, run আর রিপোর্ট সব বাংলা ও ইংরেজিতে।

**কখন চেক হয়:** `modules/` বা `config/` বদলালে, অথবা Actions → check-all → Run workflow চাপলে। সপ্তাহে একবার নিজে নিজে চেক হওয়ার লাইন `check-all.yml`-এ লেখা আছে, আপাতত বন্ধ। নতুন commit না থাকলে আগের নম্বরই থাকে।

| কাজ | কোথায় |
|---|---|
| শিক্ষার্থী যোগ | `modules/<module>/submissions.yml`: নাম, repo, project, stack |
| নতুন মডিউল | Actions → new-module → Run workflow |
| শেষ তারিখ | `module.yml`-এ `lock: 2026-12-22`; একজনের জন্য আলাদা হলে তার নামের নিচে একই লাইন |
| নিয়ম বা নম্বর বদল | `config/settings.conf` আর `config/scoring.yml` |

**পাস করতে লাগবে:** অন্তত ৬০% নম্বর, আর git history-তে কোনো secret না থাকা। কত শতাংশ লাগবে তা `config/scoring.yml`-এর `pass:` লাইনে।

**শিক্ষার্থী কী করবে:** `starter/` কপি করে public repo খুলবে, BMAD আর AI-DLC দিয়ে কাজ করবে, `SUBMISSION.md` ভরে শেষ তারিখের আগে push করবে।

**সমস্যা হলে:** [ARCHITECTURE.md-এর এই টেবিল](ARCHITECTURE.md#when-something-is-wrong) দেখুন।
