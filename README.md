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

| Another way | Do |
|---|---|
| Without Docker, with a Sync button | `make web` once, then `make api`: http://127.0.0.1:8771 (needs `uv` and Node.js) |
| On a server, with a domain, HTTPS and a login | [DEPLOY.md](DEPLOY.md) |
| The checker itself, in a new organisation | [Set up the checker](ARCHITECTURE.md#set-up-the-checker), about 15 minutes in the browser |

## How a commit gets its marks

![The steps: a run starts, the plan finds who has a new commit, the commit is picked, documents, tests, safety and code quality are checked side by side, and the marks are saved in this repo](codes/frontend/public/how.svg)

- A run starts at 18:00 UTC each day, when `main` changes a file in `modules/` or `config/`, or by hand. A learner's push
  does not start one.
- To **pass**: at least 60% of the marks, and no secrets in the git history. The number is one line, `pass:` in
  `config/scoring.yml`; one module can set its own.
- By hand: **Actions → check-all → Run workflow**. `only` takes one name (nothing is saved then), `force` checks everyone.

What each item looks for: [the checks](ARCHITECTURE.md#the-checks). Marks and limits live in `config/`, not in code.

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

`⌘K` or `/` searches all of it: people, pages, the parts of the page on screen, rules, API addresses. Type "pdf" or "excel" and
the results, the question paper or the group's report is saved from there.

What can be read can be saved: results and papers in six formats, reports in nine, in English or Bangla, always UTF-8.

## Add something

Edit in the browser (✏️) or on your computer. Saving under `modules/` or `config/` on `main` starts a run.

### A person

In `modules/<module>/submissions.yml`. The learner sends these lines in `SUBMISSION.md`:

```yaml
submissions:
  - name: Learner One
    repo: learner-one/hr-leave     # must be public
    project: project-1             # a key from module.yml
    stack: node                    # one app at the root
  - name: Learner Two
    repo: learner-two/hr-fleet
    project: project-3
    parts:                         # or several apps in folders
      - { path: api, stack: dotnet }
      - { path: web, stack: angular }
  - name: Learner Three
    repo: learner-three/hr-leave   # the repo they already have in another module
    project: project-1
    stack: node
    ref: feature/crm               # the branch with this module's work
    folder: crm                    # only when it has a folder of its own there
```

Every field and stack name: [SUBMISSION-FORMAT.md](SUBMISSION-FORMAT.md). Give each learner the `starter/` folder and a brief.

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

After it, new commits change nothing. It is optional.

```yaml
lock: 2026-12-22                    # to the end of that day in LOCK_ZONE
lock: 2026-12-22T17:00:00+06:00     # or an exact time
```

| Where | For |
|---|---|
| `modules/<module>/module.yml` | the whole module |
| under one person in `submissions.yml` | that person; this one wins |

The last commit before the lock counts. After the first run past the lock, a later push, a force push, a deleted repo or a
change of the checker itself changes nothing. `LOCK_ZONE` is in `config/settings.conf`.

## What is where

| Folder | Holds |
|---|---|
| `modules/<module>/` | Briefs, people, marks |
| `config/` | The rules: `settings.conf`, `stacks.yml`, `scoring.yml`, `rules.yml`, `guide.yml` |
| `scripts/`, `.github/workflows/` | The checker |
| `starter/` | What learners copy into their repo |
| `codes/backend/`, `codes/frontend/` | The results app: FastAPI and React |
| `codes/backend/resources/config/` | What the app looks for: technologies, AI tools (`ai-tools.yml`), AI logs (`ai-logs.yml`), ways of working with AI (`ai-ways.yml`) |
| `docker/` | Dockerfile, compose file, `.env.example` with every setting of the app |
| `docs/`, `trainer-reports/`, `index.html`, `SCOREBOARD.md` | The earlier static site, and what a run writes |
| `aidlc-docs/` | Requirements, plan and verification of each change |

## Commands

| Command | Does |
|---|---|
| `make up`, `make down`, `make logs` | Starts the container, stops it, follows its log |
| `make dev`, `make dev-down` | Development in Docker: a change to the code shows at once on http://127.0.0.1:8772 |
| `make web`, `make api` | Builds the pages; runs the app without Docker (`PORT=9000 make api` for another port) |
| `make test`, `make types`, `make lint` | Tests, strict types and that every answer of the API is what the pages expect, the rules of SonarLint and Ruff, unused code |
| `make index`, `make enums`, `make api-examples` | Writes the search index, the lists for the pages, the examples of the API page |
| `make secrets` | Looks for secrets in the history and the files |

`make help` prints them all.

## Read on

| You want to | Read |
|---|---|
| Change the checker or the app, or fix a red run | [ARCHITECTURE.md](ARCHITECTURE.md), [when something is wrong](ARCHITECTURE.md#when-something-is-wrong) |
| Run the app on a server | [DEPLOY.md](DEPLOY.md) |
| Know what is safe and why | [SECURITY.md](SECURITY.md) |
| Fill in a submission | [SUBMISSION-FORMAT.md](SUBMISSION-FORMAT.md) |

## বাংলায় সংক্ষেপে

**কী করে:** শিক্ষার্থীদের public repo নিজে নিজে চেক করে ১০০-তে নম্বর দেয়। চেক চলে GitHub-এ, তাই আলাদা server বা টাকা লাগে না।

**অ্যাপ চালু:** `make up`, তারপর http://127.0.0.1:8770। নম্বর, commit, কোড, AI-এর ব্যবহার, run আর রিপোর্ট সব বাংলা ও ইংরেজিতে।

**কখন চেক হয়:** প্রতিদিন রাত ১২টায় (বাংলাদেশ সময়), `modules/` বা `config/` বদলালে, অথবা Actions → check-all → Run workflow চাপলে। নতুন commit না থাকলে আগের নম্বরই থাকে।

| কাজ | কোথায় |
|---|---|
| শিক্ষার্থী যোগ | `modules/<module>/submissions.yml`: নাম, repo, project, stack |
| নতুন মডিউল | Actions → new-module → Run workflow |
| শেষ তারিখ | `module.yml`-এ `lock: 2026-12-22`; একজনের জন্য আলাদা হলে তার নামের নিচে একই লাইন |
| নিয়ম বা নম্বর বদল | `config/settings.conf` আর `config/scoring.yml` |

**পাস করতে লাগবে:** অন্তত ৬০% নম্বর, আর git history-তে কোনো secret না থাকা। কত শতাংশ লাগবে তা `config/scoring.yml`-এর `pass:` লাইনে।

**শিক্ষার্থী কী করবে:** `starter/` কপি করে public repo খুলবে, BMAD আর AI-DLC দিয়ে কাজ করবে, `SUBMISSION.md` ভরে শেষ তারিখের আগে push করবে।

**সমস্যা হলে:** [ARCHITECTURE.md-এর এই টেবিল](ARCHITECTURE.md#when-something-is-wrong) দেখুন।
