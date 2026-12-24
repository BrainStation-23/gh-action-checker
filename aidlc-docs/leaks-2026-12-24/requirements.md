# Bugs, unfinished work, memory and CPU leaks: requirements

## Ask (2026-12-24)

Look through the server and the pages for bugs, unfinished work, and memory or CPU that is never given back. Mend it.

## Requirements

1. What the server keeps in memory stays under the limit its setting names, whatever is asked.
2. Nothing is kept of a repo or a learner that left the list.
3. A page that was left holds no elements, listeners or timers.
4. A page nobody touches costs next to nothing.
5. Part of the data gone costs only the card that needs it.
6. No behaviour that a reader sees changes otherwise.

## Questions

None.
