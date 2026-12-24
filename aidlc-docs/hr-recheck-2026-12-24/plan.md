# HR checked again: plan

1. `modules/hr/module.yml`: `active: true`.
2. `modules/hr/submissions.yml`: `recheck:` with every check by name for all nine. `recheck: true` had already run for four
   of them, and a list runs once. SonarCloud is left out, as it is off.
3. Push, which starts `check-all`.
4. That learner gets `ref: hr-project` and `recheck: true`; the lock stays.
5. The learner whose lint ran out of time gets `recheck: [lint]`.
