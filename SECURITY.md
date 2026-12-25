# Security

## What this repo holds

- Public settings only (`config/settings.conf`). No password, token or key is ever in git.
- A few secrets, all optional. `SONAR_TOKEN` lives in **Settings → Secrets and variables → Actions → Secrets**.
  `CODE_HOST_TOKEN`, `TRAINER_KEY`, `ALERT_URL` and `SMTP_URL` of the results app live in `docker/.env`, which git and Docker
  ignore.
- Learner repos are public; the checker clones them read-only and adds nothing to them.
- The earlier static site (`docs/`, GitHub Pages) shows the same names and results as `SCOREBOARD.md`. It has no form, no
  cookie, no outside script or font and no secret. Jobs that run no learner code write its data, and every value is put on the
  page as text, never as HTML. Its pages ask one other address: `avatars.githubusercontent.com`, for the pictures of the
  repos' owners, with no referrer. Without a picture, initials show.

## The results app

| Control | What is there now |
|---|---|
| Reach | listens on 127.0.0.1 only and has no login; on a server a proxy brings HTTPS and the password ([DEPLOY.md](DEPLOY.md)) |
| Names | answers only to this machine's names and those in `ALLOWED_HOSTS`, else 400 |
| Container | not root, read-only root, no capabilities, no new privileges, `/tmp` of 16 MB where nothing can be started, limits on memory, CPU and processes; the repo is mounted read-only |
| Images and packages | base images and Redis by digest; Python packages by hash, npm packages by lock file and without their install scripts. The image is Alpine without pip |
| Learner code | never run and never checked out, neither on the server nor on your machine. Git keeps bare copies, and the app reads files from them as text |
| Pages | code, commits, logs and AI logs from the repos are put on the page as text, never as HTML. A file made to slow a search down is read in seconds |
| Headers | `Content-Security-Policy` (scripts from the site itself only; the code host is the one other place a page may ask; no frames, no plugins), `X-Content-Type-Options: nosniff`, `Referrer-Policy: no-referrer`, `Cross-Origin-Opener-Policy` and `Cross-Origin-Resource-Policy: same-origin`, `Permissions-Policy` without camera, place, microphone, payment and USB. Inline styles are allowed; `Strict-Transport-Security` is left to the proxy |
| Requests that do something | "Read the repos again", Sync and the report of a broken card need the page's own header and an origin of this site, so another site cannot start them. The first runs at most once every `REFRESH_SECONDS`, the last 30 times a minute. A body over 16 kB gets 413; over 200 connections at a time get 503 |
| Files about people | reports, digests, bundles and results are made only for a page that hides nothing: with anything hidden the server answers 403, and `HIDDEN` decides for who does not say. It keeps a name out of a demonstration; it is no sign-in, whoever can open the site can show people again |
| Trainer's part | similar code and notes need `TRAINER_KEY`, sent in a header, never in an address, and compared in constant time; 20 wrong keys a minute, then 429. Without a key it is open on this machine only, and answers 404 as soon as `ALLOWED_HOSTS` is set or a proxy passed the question on ([who gets in](ARCHITECTURE.md#the-trainers-part)) |
| Alerts | go only to the address in `ALERT_URL` and through the server in `SMTP_URL`, and follow no redirect. A message names no learner |
| Token | `CODE_HOST_TOKEN` needs public read access only, and goes to the code host's API alone |
| Borrowed code | the glass lens is a copy in `codes/frontend/src/vendor/`, so its updates are taken by hand; fonts are files of the repo. No page loads a script, style or font from another site |
| API page | lists the settings in force; of the token, the trainer's key and the addresses of Redis and the alerts it says only that they are set. `API_DOCS=off` removes it. Its examples are invented |
| Redis, if chosen | no port outside the containers and no password; only the site reaches it. An address with a password belongs in `docker/.env` |

**What the log never holds:** names and ids of learners and their repos (every line is looked through before it is written,
and an address is written as `/api/.../{id}`), the token, the Redis password. A learner whose results were not read yet is not
known to that filter, one word out of a longer name is not hidden, and neither is a name shorter than three letters.

**Where names are kept:** the saved git history, the search index and the code host's answers hold names from public repos.
The trainers' notes are about people too, and only the volume has them. All of it stays in the volume, in Redis if chosen, or in
`codes/backend/storage/`, which git and Docker ignore.

**Known and open:** CVE-2026-137940 in Pillow 13.0.0, a crash in `ImageMath`. No fixed version was known on 24 December 2026.
The app never calls that part and opens no image from outside.

## How the workflows are kept safe

| Control | Where |
|---|---|
| Least privilege: jobs only read. Three may write `contents`, and they run no learner code: the scoreboard, the new module and the static site's data | `.github/workflows/*.yml` |
| Learner code runs only in jobs with a read-only token and no secrets; checkouts keep no credentials. `SONAR_TOKEN` goes only into the scanner's container, which builds nothing. The one exception is off by default: `SONAR_BUILD_DOTNET=true` builds .NET code in the job that holds the token | `check-all.yml` |
| The push token is passed for the push only and never saved in `.git/config` | all three workflows |
| Form inputs and learner names reach scripts as environment variables, never as shell text | `check-all.yml`, `new-module.yml` |
| Every action is pinned to a full commit SHA. Dependabot proposes updates weekly, for the base images and the app's packages too | `.github/dependabot.yml` |
| Tool images are pinned to versions | `config/settings.conf` |
| Package caches are per learner, so no packages cross over | `check-all.yml` |
| Workflow audit with zizmor; accepted findings are listed with reasons | `.github/zizmor.yml` |
| The local Sync server listens on 127.0.0.1, checks host, origin and a page header, refuses dot-files, and never runs learner code. It pulls saved results only | `scripts/serve.py` |

## Before every push

Gitleaks over the whole history and over the files as they are now ([.gitleaks.toml](.gitleaks.toml) lists the accepted
places, each with its reason):

```bash
make secrets
```

Without Gitleaks on this machine:

```bash
docker run --rm -v "$PWD:/repo" zricethezav/gitleaks:v8.30.1 git /repo --redact --no-banner
docker run --rm -v "$PWD:/repo" zricethezav/gitleaks:v8.30.1 dir /repo --redact --no-banner
```

After a change to a workflow:

```bash
docker run --rm -v "$PWD:/repo" -w /repo ghcr.io/zizmorcore/zizmor:latest --offline .github
```

`pre-commit install`, once, runs Gitleaks, Ruff and actionlint before each commit (`.pre-commit-config.yaml`).

## If a secret leaks

1. Revoke or rotate it at its source first (for SonarCloud: My Account → Security → revoke, then generate a new
   token and update the repo secret). Deleting the file is not enough: it stays in git history.
2. Then remove it from history only with the repo owner's agreement, because rewriting history affects everyone.

## Reporting a problem

Tell the trainer or the repo owner privately, not in an issue. Do not include the secret itself in the report.
