# People can be hidden: plan

1. The server lists the words that tell who a person is, in the `site` answer (`modules/site/people.py`). A word that the
   site uses itself is left out.
2. `lib/secrets.ts` learns branches, commit numbers and titles from each answer as it arrives, and says of a text whether
   it tells who a person is.
3. `lib/veil.ts` marks each such text before it is drawn; `styles/veil.css` blurs it. A new page needs nothing for this.
   Commit authors are marked by hand (`data-tells`), as the code host may name someone who is not on the list.
4. `lib/cover.ts` writes a learner's id, a branch, a commit and a search in an address as a code that can be read back.
   Links already sent still work. The code keeps an address from being read on a screen; it is no encryption.
5. `app/settings.tsx`: the menu in the bar. A sample at its top shows what others see; under it are people, colours and
   language. The search has the same action. Under the switch each kind has its own.
6. Blur that ends softly, with no edge round a face; showing and hiding pass over the page as one wave, by opacity alone.
7. `searchable` in `lib/veil.ts` empties a blurred text before a search sees it; the reports' API takes `unseen=<kind>` and does
   not look in those columns. The search window says that hidden people are left out.
8. One old fault on the way: a long branch name made the student report wider than a phone.
