# Filters, tables, logos and an easy way in: plan

1. Filters: `components/ui/filtering.tsx` and its parts serve results, activity, growth, runs and reports. A value can be
   asked for or left out; the reports' API takes `not.<field>`.
2. Tables: a row is a name line and a tag line; what it is built with has a column of its own; the band stands under the
   marks. On a phone the result, the marks and the way to the report share one line.
3. `components/ui/tech-icons.tsx`: logos in quiet tiles. The one under the pointer grows and its neighbours lean in, by
   transform alone. What has no room is counted, and the callout of the count shows the rest with their names.
4. Logos: 26 technologies and 12 file kinds that had none, and 23 older pictures replaced by the present ones. They come from
   Simple Icons and gilbarbara/logos (CC0), Material Icon Theme, vscode-icons and skill-icons (MIT), and the projects
   themselves. Where a project has no logo, a sign of the app's own set stands for it.
5. A way in: `lib/questions.ts` holds six questions a newcomer asks. The home page shows them over its cards, and the
   search shows them before anything is typed. Each opens the place that answers it.
6. The line on what a page is for is written without technical words, and stands right under the name on the home cards.
   Growth has a card too.
7. Old faults on the way: the list of runs was wider than a phone, a run's sign stood after its name there, and a link to a
   part of a page opened at the top.
