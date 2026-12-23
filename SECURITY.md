# Security

## What this repo holds

- Public settings only (`config/settings.conf`). No password, token or key is ever written in a file.
- The one optional secret, `SONAR_TOKEN`, lives in **Settings → Secrets and variables → Actions → Secrets**.
- Learner repos are public; the checker clones them read-only and adds nothing to them.
- The results site (`docs/`, GitHub Pages) shows the same names and results as `SCOREBOARD.md`. It is static: no
  form, no cookie, no outside script or font, no secret. Its data is written only by the scoreboard job, which runs
  no learner code, and every value is put on the page as text, never as HTML.
- The only outside request a page makes is for learners' pictures: `avatars.githubusercontent.com/<owner>`, the
  owner of the learner's public repo, with no referrer. If it fails or the account has no picture, initials show.

## The results app

| Control | What is there now |
|---|---|
| Reach | listens on 127.0.0.1 only and has no login; on a server a proxy brings HTTPS and the password ([DEPLOY.md](DEPLOY.md)) |
| Names | answers only to this machine's names and those in `ALLOWED_HOSTS`, else 400 |
| Container | not root, read-only root, no capabilities, no new privileges, `/tmp` of 16 MB where nothing can be started, limits on memory, CPU and processes; the repo is mounted read-only |
| Images and packages | base images and Redis by digest; Python packages by hash, npm packages by lock file and without their install scripts. The image is Alpine without pip; Dependabot proposes updates weekly |
| Learner code | never run and never checked out, on no person's machine and not on the server. Git keeps bare copies; the app reads files from them as text. Learner code runs only on GitHub's runners |
| Pages | code, commits, logs and AI logs from the repos are put on the page as text, never as HTML. A file made to slow a search down is read in seconds |
| Headers | `Content-Security-Policy` (scripts from the site itself only; the code host is the one other place a page may ask; no frames, no plugins), `X-Content-Type-Options: nosniff`, `Referrer-Policy: no-referrer`, `Cross-Origin-Opener-Policy` and `Cross-Origin-Resource-Policy: same-origin`, `Permissions-Policy` without camera, place, microphone, payment and USB. Inline styles are allowed; `Strict-Transport-Security` is left to the proxy |
| Requests that do something | "Read the repos again", Sync and the report of a broken card need the page's own header and an origin of this site, so another site cannot start them. The first runs at most once every `REFRESH_SECONDS`, the last 30 times a minute. A body over 16 kB gets 413; over 200 connections at a time get 503 |
| Token | `CODE_HOST_TOKEN` is optional and needs public read access only. It lives in `docker/.env`, which git and Docker ignore, and goes to the code host's API alone |
| Borrowed code | the glass lens is a copy in `codes/frontend/src/vendor/`, so its updates are taken by hand; fonts are files of the repo. No page loads a script, style or font from another site |
| API page | lists the settings in force; of the token and the Redis address it says only that they are set. `API_DOCS=off` removes it. Its examples are invented |
| Redis, if chosen | no port outside the containers and no password; only the site reaches it. An address with a password belongs in `docker/.env` |

**What the log never holds:** names and ids of learners and their repos (every line is looked through before it is written,
and an address is written as `/api/.../{id}`), the token, the Redis password. A learner whose results were not read yet is not
known to that filter, one word out of a longer name is not hidden, and neither is a name shorter than three letters.

**Where names are kept:** the saved git history, the search index and the code host's answers hold names from public repos.
They stay in the volume, in Redis if chosen, or in `codes/backend/storage/`, which git and Docker ignore.

**Known and open:** CVE-2026-137940 in Pillow 13.0.0, a crash in `ImageMath`. No fixed version was known on 24 December 2026.
The app never calls that part and opens no image from outside.

## How the workflows are kept safe

| Control | Where |
|---|---|
| Least privilege: every job reads only; the scoreboard job and the new-module job may write `contents` | `.github/workflows/*.yml` |
| Learner code runs only in jobs with a read-only token and no secrets; checkouts keep no credentials | `check-all.yml` |
| The push token is passed for the push only and never saved in `.git/config` | `check-all.yml`, `new-module.yml` |
| Form inputs and learner names reach scripts as environment variables, never as shell text | both workflows |
| Every action is pinned to a full commit SHA; Dependabot proposes updates weekly, for the images and packages too | `.github/dependabot.yml` |
| Tool images are pinned to versions | `config/settings.conf` |
| Package caches are per learner | `check-all.yml` |
| Workflow audit with zizmor; accepted findings are listed with reasons | `.github/zizmor.yml` |
| The local Sync server listens on 127.0.0.1, checks host, origin and a page header, refuses dot-files, and never runs learner code | `scripts/serve.py` |

## Before every push

Gitleaks over the whole history and over the files as they are now ([.gitleaks.toml](.gitleaks.toml) lists the accepted
places, each with its reason):

```bash
make secrets
```

Without a local Gitleaks, and for the workflows:

```bash
docker run --rm -v "$PWD:/repo" zricethezav/gitleaks:v8.30.1 git /repo --redact --no-banner
```
```bash
docker run --rm -v "$PWD:/repo" -w /repo ghcr.io/zizmorcore/zizmor:latest --offline .github
```

Or install the hooks once: `pre-commit install` (see `.pre-commit-config.yaml`).

## If a secret leaks

1. Revoke or rotate it at its source first (for SonarCloud: My Account → Security → revoke, then generate a new
   token and update the repo secret). Deleting the file is not enough: it stays in git history.
2. Then remove it from history only with the repo owner's agreement, because rewriting history affects everyone.

## Reporting a problem

Tell the trainer or the repo owner privately, not in an issue. Do not include the secret itself in the report.
