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

## How the workflows are kept safe

| Control | Where |
|---|---|
| Least privilege: every job reads only; the scoreboard job and the new-module job may write `contents` | `.github/workflows/*.yml` |
| Learner code runs only in jobs with a read-only token and no secrets; checkouts keep no credentials | `check-all.yml` |
| The push token is passed for the push only and never saved in `.git/config` | `check-all.yml`, `new-module.yml` |
| Form inputs and learner names reach scripts as environment variables, never as shell text | both workflows |
| Every action is pinned to a full commit SHA; Dependabot proposes updates weekly | `.github/dependabot.yml` |
| Tool images are pinned to versions | `config/settings.conf` |
| Package caches are per learner | `check-all.yml` |
| Workflow audit with zizmor; accepted findings are listed with reasons | `.github/zizmor.yml` |
| The local Sync server listens on 127.0.0.1, checks host, origin and a page header, refuses dot-files, and never runs learner code | `scripts/serve.py` |

## Before every push

```bash
docker run --rm -v "$PWD:/repo" zricethezav/gitleaks:v8.30.1 git /repo --no-banner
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
