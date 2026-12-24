# People can be hidden: requirements

- Names and pictures of people are blurred, so the app can be demonstrated without showing who anyone is.
- The reader can hide and show them.
- The control is in a settings menu in the bar at the top, designed with care.
- Commit numbers are hidden too, and anything else that can tell who a person is.
- The dates in the git history and the names of branches can be hidden as well. What is hidden can be chosen, by the reader
  and by whoever runs the app.

Decided here, as nothing was said about it:

- Hidden is how the app starts. A name shown by mistake cannot be taken back. The choice is kept in the browser.
- These tell who a person is: accounts, repo names, employee codes, commit authors, commit numbers, titles of commits and
  pull requests, and branches with a name of their own. A search on the code host finds the repo by each of them.
- The address and the title of the browser's tab are covered as well.
- A link that leads to a person's repo does not open while people are hidden, and says why.
- There are four kinds: people, branches, commits and dates (`Veil` in `app/enums.py`). `HIDDEN` in the environment names the
  kinds a new reader starts with, or `off`. A kind written wrong hides everything, never too little.
- While people are hidden no search finds them: a match would tell what is under the blur. That holds for the search window,
  the results, the reports, the lists of a filter, the branches and the log of a job.
- No coloured ring stands around a face. The place on the scale and the callout say whether someone passed.
- Marks and the files of a repo stay in view, as they are what a demonstration shows. A name inside a file is blurred.
