// Every default of the learner page in one place. A visitor's own choices (the Options button) are kept in their
// browser on top of these; "Back to defaults" returns here.
window.gac = window.gac || {};
window.gac.learnerDefaults = {
  // Choices a visitor can change
  tab: "marks",          // first tab: marks, code, commits, branches, pulls
  marks: "one",          // one item at a time, or "all"
  ref: "checked",        // code opens at the marked commit, or "default" for the default branch
  motion: "full",        // full, calm (fades only) or off
  size: "m",             // text and code size: s, m, l
  wrap: "off",           // wrap long lines of code
  numbers: "on",         // line numbers
  // Limits only this file sets
  cacheMinutes: 30,      // how long an answer from GitHub is reused
  commitsPerPage: 30,
  compareBranches: 4,    // branches compared with the default one without a click
  maxFileKb: 600,        // a bigger file opens on GitHub instead
  maxFound: 60,          // files listed by the search
  openDiffLines: 300,    // a longer change stays folded until asked for
};
