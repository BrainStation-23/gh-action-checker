# Which commit brought it: plan

1. `RepoRef` also carries the places the last check named: CodeQL's first places for each rule, and the file and line in
   the details of the marks.
2. A new part of a repo, `/api/repos/{learner}/origins`: `git blame` of those lines only, in the version that was marked.
   Changes of white space and lines moved inside a file are looked through.
3. A panel in the Marks tab: one row for each commit, its places under it.
4. Tests with an invented repo: several commits, a moved line, a file that is gone, a secret in an older commit, and a
   learner with no such place.
