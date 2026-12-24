# Start and test each project its own way: plan

| Part | Where |
|---|---|
| Words such as the test command in `stacks.yml` are filled in from the files of the part | `scripts/stack_commands.py`, `config/stacks.yml` |
| The app object of a FastAPI, Starlette or Flask project, and what serves it | `scripts/python_app.py` |
| Which services of a compose file are the project's own; each that publishes a port must answer | `scripts/compose_files.py` |
| A project without such a file is started part by part | `scripts/part_runs.py`, from `architecture_check.py` |
| A command that ran no test earns nothing | `scripts/test_check.py`, `test_report.py` |
| `.gitignore` has to cover `.env`; folders of AI tools are named as advice, and only a committed one costs the mark | `scripts/` and the guide |
| A name in `only` or `except` also means a repo of its own, `gitleaks (web)` | `scripts/scoring.py`, `lib/results.ts` |

A push of this has every learner checked again, and starts a run by itself, as `config/` is part of it.

## Left for a decision

- The linter for styles fails nine learners. It is as strict as its own defaults.
- Semgrep counts an action named by a tag, not by a commit, as a risk. Two learners lose marks for it.
- The headings a README must have are matched by their words. Two learners use other words.
