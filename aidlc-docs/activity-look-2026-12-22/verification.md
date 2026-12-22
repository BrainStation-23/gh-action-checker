# Git activity, AI tools and the shared look · verification

| Check | Result |
|---|---|
| `make test` | 10 tests pass |
| `make types` | mypy strict: no issues in 19 files; tsc strict: clean |
| `make enums-check` | generated TypeScript matches the Python lists |
| Words | English and Bangla have the same 503 keys, none missing |
| `make secrets` | no leaks |
| Real repos | 9 of 9 read, in a clean container in about 20 s |
| Container | healthy; 44 MB of 192 MB; image 274 MB (171 MB before git was added) |
| Scroll, 1440 px | results: median 16.7 ms, p95 17.5 ms; git and AI page: 16.7 and 17.2 |
| Layout shift | git and AI page: 0.009 |
| 375 px | no sideways scroll on results, git and AI, learner activity, how, guide and paper |
| Themes | light and dark looked at on desktop and phone sizes |
| Untouched | `scripts/`, `config/`, workflows |

Not checked: Safari, Firefox, a screen reader, a real Sync, an image vulnerability scan.

Limits: an AI tool that leaves nothing in the repo cannot be seen. Languages, files and lines come from the checked commit,
so a repo whose work is on another branch looks small there, while its commits count every branch.
