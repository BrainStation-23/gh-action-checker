# Folders, Docker, secrets and look · plan

1. `app/api`, `app/lang`, `app/site.yml` and `app/requirements.txt` move to `codes/backend/`; `app/web` to `codes/frontend/`.
2. `docker/`: `Dockerfile` (pages, packages, runtime), `Dockerfile.dockerignore` (an allowlist), `docker-compose.yml`,
   `.env.example` with the limits. `HOST`, `PORT` and `SYNC` are environment variables; Sync is off in the container
   because it pulls and rewrites files.
3. `Makefile`: `up`, `down`, `logs`, `web`, `api`, `secrets`.
4. `.gitleaks.toml`: the git-ignored `.claude/skills/` holds example keys, so it is skipped.
5. Look: neutral palette, floating bars, summary and mark flow on one sheet, moving dots with a pause button, section
   dock, tinted tiles, paper maker on the right. The dots are one canvas that stops when it is out of view or idle.
