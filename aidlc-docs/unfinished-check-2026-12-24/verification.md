# A check that never ends: verification

Checked on 2026-12-24. The number of all tests is in `right-facts-2026-12-24/verification.md`: both changes are tested
together.

| What | Result |
|---|---|
| A lint that hangs, then a recheck of lint only | the other checks keep their newest results |
| Five linters done and one hung | the five count, and lint never gets full marks |
| Two done, or logs that came with the repo | no result |
| A result with a check missing | the older result of that check fills it; without one, the learner stays on the list |
| A learner checked on another commit | results of the old commit are not mixed in |
| The names of the logs | read in MegaLinter's source, version 8.8.0 |
| Who the next full run checks | nine HR learners, no CRM learner; it was so before this change |

## Not verified

- The run on GitHub, and the mark it gives.
- Which linter hangs. The ones that read text end within a second on the files of this repo; the three for C# were not
  tried, as they would run a learner's project here.
