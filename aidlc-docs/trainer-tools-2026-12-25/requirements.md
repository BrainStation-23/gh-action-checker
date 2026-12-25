# Tools for trainers and learners: requirements

## One place for every list

- The icon of a module, the colours of the projects, the icon of what started a run, the rooms of the How page and the
  groups of a result come from the backend's own settings files. The pages keep no copy of them.
- Styles that say the same are written once. The pages look the same before and after.
- The pages' own rules have tests: filters, numbers, addresses, saved choices.

## Similar code

- A trainer sees which two repos of a module hold the same lines, how many, and in which files, side by side.
- Only a learner's own code is compared: no tool folders, lock files, generated files or migrations.
- Lines that many repos of the module share come from a template or a framework and do not count.
- It never changes a mark, and the page says that alike is not the same as copied: a trainer decides.

## My page

- A learner names their repo once. From then on the page shows their result, what to fix first and what each fix gives.
- The page never lists other learners, also not while somebody types.
- It is not private: the site has no login, and the page says so.

## Saved filters

- What is chosen in the filter bar can be kept under a name and opened again with one press.
- It stays in the browser. Nothing about it is sent to the server.

## Notes of trainers

- A trainer writes notes about a learner on the learner's page. They stay on the server, in its volume.
- They are never in a report, a file, the search or the log.

## Alerts

- When a check has ended, when marks have fallen and when a deadline is near, a message goes to a chat or by mail.
- Off until an address is set. A message names no learner.

## Who may see the trainer's part

- On this machine only (no `ALLOWED_HOSTS`): whoever sits at it.
- On a server: only with the key in `TRAINER_KEY`. Without a key there the trainer's part is off.

## What stays as it is

- Every mark, every file that starts a check on GitHub, the look and the speed.
