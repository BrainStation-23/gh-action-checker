# Which commit was checked last, and when: plan

1. `made`: git says when the checked commit was put there, by the clock the lock date is held against.
2. `updated`: the time the marks were counted, or the earlier time of the learner's own result file when the last run left
   it alone. In a fresh copy all files are new, so everyone has the time of the last count. The scripts of the checker stay
   as they are: a change there would have everyone checked again.
3. `/api/results` carries both, and a column "Last check" shows them. The logos beside it give up two places.
4. `ai-tools.yml` and `ai-insight.yml` name the logos, six more tools and eight more makers. The logos are from
   `@lobehub/icons-static-svg` 1.107.0 (MIT), kept in `public/logos`. Puku and Aider have none there and keep a plain sign.
5. `/api/tech` carries who makes each model and the best proof of each tool and model. The list of names in `signs.ts` goes.
6. A line of `.gitignore` is told as the commit that is read has it; before, another branch could give its line number.
7. Check: a script that knows nothing of the app's rules looks for every name in every commit and file of every branch.
