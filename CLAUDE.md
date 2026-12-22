# GitHub Action Checker

Checks learners' public repos with GitHub Actions and publishes the marks. Overview: `README.md`, `ARCHITECTURE.md`.

## AI-DLC

- Follow `.aidlc/aidlc-rules/aws-aidlc-rules/core-workflow.md`; load rule details from
  `.aidlc/aidlc-rules/aws-aidlc-rule-details/` for the current phase only.
- Each change gets `aidlc-docs/<change>-<yyyy-mm-dd>/` with `requirements.md`, `plan.md` and `verification.md`.
- Questions go in those files with an `[Answer]:` tag. Say what was verified and what was not.

## Rules

- A change to `scripts/*.py`, `config/stacks.yml`, `config/rules.yml` or `check-all.yml` makes every learner be checked
  again, and a push to `modules/**` or `config/**` starts a run. Warn before either.
- Never commit or push unasked. Commit messages start with a type (`feat:`, `fix:`, `docs:`).
- Never run learner code on this machine.
- `docs/` is plain JavaScript with no build. The app is `codes/backend/` (FastAPI) and `codes/frontend/` (React); its
  words live in `codes/backend/resources/lang/`, and `bn.json` has the same keys as `en.json`.
- Everything Docker lives in `docker/`: ports on 127.0.0.1, images by digest, every container with CPU, memory and
  process limits.
- Skills live in `.claude/skills/`, on each machine only: git and Docker ignore them.
