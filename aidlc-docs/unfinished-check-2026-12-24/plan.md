# A check that never ends: plan

1. `scripts/state.py`: `with_earlier` closes the gaps of a run, `is_whole` tells whether a result has all its parts.
2. `scripts/scoreboard.py`: the gaps are closed before the marks are made; a run with a gap is saved without a fingerprint.
3. `scripts/scan_tools.py`: after a stop, read the log each linter writes when it is done, and add one part without a
   result. A report folder that came with the repo is removed first.
4. `codes/backend/tests/test_unfinished.py`: every rule above.
5. `app/modules/reports/query.py`: one function split, as the lint rule on branches failed on it.
