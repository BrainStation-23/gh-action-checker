# Bugs, memory and CPU leaks: verification

Checked on 2026-12-24 against the running container with the real data.

| What | Before | After |
|---|---|---|
| Memory held by 12 MB worth of small answers | 79 MB | 6 MB |
| The same: large answers | 18 MB | 12 MB |
| Memory held by run logs (limit 8 MB) | 29 MB | 6 MB |
| Container after thousands of different questions | 129 MB after 5 rounds | 118 MB after 3 rounds, the last two alike |

- Threads and open files of the server do not grow. The container's limit is 192 MB.
- Nine pages opened and left, seven rounds: elements (15957) and listeners (586) stay the same, memory 11 to 12 MB.
- Main thread while nobody touches a page: 0 to 27 ms per second.
- A part that breaks, falls silent, answers garbage or is gone costs only its own card, and the log line carries the
  number of the request.

Not checked: days of running, Safari and Firefox.
