# Folders, Docker, secrets and look · verification

Checked on this machine on 2026-12-22.

| Requirement | How it was checked | Result |
|---|---|---|
| CD-1 | Type check, build, every API route after the move | done |
| CD-2 | `git status`: no change of this work under those folders | done |
| CD-3 | `docker inspect`, a write from inside, a foreign Host header | 0.5 CPU, 192 MB with no swap, 64 processes, user 10001; writes refused; foreign Host 400 |
| CD-4 | Answers of the container compared with the site run without Docker | results, guide, how it works, words, documents and a report are the same; the image has empty data folders |
| CD-4 | Memory with 48 requests at a time | 48 MB, 42 processes |
| CD-5 | `make secrets` | no leaks in 64 commits or in the files |
| CD-6 | Results page at 1440 px, before and after | 357 KB before, 359 KB after; 60 frames a second with the dots moving; no long task; layout shift 0.009 |
| CD-6 | Results, learner, how it works, guide and paper at 1440 px and 375 px, in a mix of light, dark, English and Bangla | no sideways scroll |

Not checked: every page in every mix of theme and language, reduced motion, a screen reader, Safari, Firefox, a real
Sync, a known-vulnerability scan of the image. No automated tests were written.
