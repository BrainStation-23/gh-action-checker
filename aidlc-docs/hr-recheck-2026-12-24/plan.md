# HR checked again: plan

1. `modules/hr/module.yml`: `active: true`.
2. `modules/hr/submissions.yml`: `recheck:` with every check by name for all nine. `recheck: true` had already run for four
   of them, and a list runs once. SonarCloud is left out, as it is off.
3. Push, which starts `check-all`.
