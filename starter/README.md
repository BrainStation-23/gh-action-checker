# <Project title>

> Starter kit for a learner's project. Copy everything in this folder into your new repo, then replace this
> README with your own. Your project brief is in the trainer's checker repo:
> `modules/<module>/projects/<project>/brief.md`.

## About
<What you built, for whom, and the stack you chose (language, framework, database) with one line on why.>

## Run it
<How to install, run and test the project locally. With Docker: `docker compose up`.>

---

## How your work is checked

The trainer's checker clones this repo and checks it. Keep the repo **public** and add nothing for the checker.
Results appear on the trainer's scoreboard, one row per learner.

| Check | Passes when |
|---|---|
| AI-DLC (AWS) | `aidlc-docs/` follows AWS AI-DLC: `aidlc-state.md` shows progress, `audit.md` logs your prompts and answers, `inception/requirements/requirements.md` (80+ words), every `[Answer]:` filled, `inception/plans/execution-plan.md`, a design under `inception/application-design/` with an **Architecture** and a **Data model** heading, and `construction/build-and-test/build-and-test-summary.md` |
| Lint | Your code is clean for its language |
| Unit tests | Your tests pass with your stack's usual command, ideally writing a coverage report |
| Security | No secret in the history, no high or critical vulnerable dependency, no risky code pattern |
| Docker | Optional. If you add a `Dockerfile` or `compose.yml`, it must build. Ship `.env.example`, never `.env`. Without Docker you are not marked down |
| Code quality | No serious CodeQL finding, no very complex function, little copy-paste |
| SonarCloud | Only if the trainer turned it on: the quality gate passes |

Design track (UX-UI): also put screens, a prototype or a Figma link file in `design/`.
Service-desk track: write your process (tickets, priorities, SLAs, escalation) in `docs/`, 300+ words.

### Which test command runs

The checker uses your stack's usual command (for example `dotnet test`, `npx ng test`, `npm test`,
`vendor/bin/phpunit`, `go test ./...`, `flutter test`, `./gradlew testDebugUnitTest`). If yours is different,
rename `Makefile.example` to `Makefile` and put your commands under `install:` and `test:`.

### Rules of thumb
- Commit often; the checker can be set to look at your last commit before the deadline.
- Never commit a password, token, key or `.env`. Gitleaks scans the whole history, so a secret stays found even
  after you delete it; if it happens, tell the trainer and rotate the secret.
- Two apps in one repo (for example `api/` and `web/`) are fine: the trainer lists both folders.

## AI-DLC rules

`.aidlc/aidlc-rules/` holds the AWS AI-DLC rules (v0.1.8). Point your AI assistant at
`.aidlc/aidlc-rules/aws-aidlc-rules/core-workflow.md` (for example from `CLAUDE.md`, `AGENTS.md` or your tool's
rules file) and start with "Using AI-DLC, …". It writes its records to `aidlc-docs/`, which the checker reads.
Do not edit the rules; the checker skips this folder.

## Folder layout

```
.aidlc/aidlc-rules/         AWS AI-DLC rules (do not edit)
aidlc-docs/                 AWS AI-DLC records (documentation only, no code)
  aidlc-state.md            stage progress
  audit.md                  every prompt and answer
  inception/
    requirements/           requirements.md, requirement-verification-questions.md
    plans/                  execution-plan.md
    application-design/     application-design.md (Architecture, Data model)
  construction/
    build-and-test/         build-and-test-summary.md
design/                     design track only
docs/                       service-desk track only
Makefile.example            only if your test command is unusual
.gitignore                  starter list; add what your stack needs
```
