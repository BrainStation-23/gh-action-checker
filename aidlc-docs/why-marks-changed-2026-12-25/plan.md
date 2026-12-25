# Why the marks changed: plan

1. The app keeps a bare copy of this repo, as it does of the learners' repos, and reads each version of
   `modules/<module>/site.json` on the main branch.
2. Two neighbouring versions are compared for each learner. The checker's changes are the commits since that learner was
   last checked that touch the files `scripts/state.py` lists, the settings or the module.
3. `/api/past` for all modules, `/api/past/{learner}` with the texts of one learner.
4. A panel on Results, one on the learner's page and on My page.
5. Tests with an invented history: a push, new rules, a changed checker, a second check of the same commit, a first check,
   and a history that cannot be read.
