# The Tracker's Help and the Privacy page (2026-12-15)

On `round/tracker-help`, from local `main`. Claude proposed the wording as 30 numbered items, and Nate approved all of them as written.

## What was built

- **The Help chapter** (`src/lib/help/chapters/Tracker.svelte`) covers adding a wish history, the four tabs in their order, and the share card. Each tab's heading is the tab's own label, so "Wish odds" is now "Odds"; its id is still `wish-odds`.
- **How it works** in the ⋯ menu opens the section about the tab you're on, or the one about adding a history while there is none.
- **Find mine's sentence was out of date:** the export it reads joins the wish history now.
- **The Privacy page** lists the wish history, and the instrument settings each profile keeps, which the list had left out. Clear data doesn't touch the wish history, so the page names Remove history for that. An Odds link made with From history on carries the current pity, guarantee, and counter, and the page says so.
- **The same facts elsewhere:** the FAQ's answers on accounts, moving devices, and share links, the Delete everything warnings, and both search descriptions.
- **The first import asks the browser to keep the site's data** (Claude's proposal), as the first change to a rotation or lineup does. Someone who only uses the Tracker was never asked, and the history may be the only copy of wishes the game no longer shows. Tested in `session.test.ts`.
- **Three pictures,** of the Overview, the Chases, and the Timeline, from an invented history (`scripts/help-shots/wishExport.mjs`), built as a workbook and added through the page's own import.

## Why the Help gives no number of months

How long the game shows past wishes is unsettled: Android Authority says six months, and Snap Hutao's docs say a year. The text says "a limited time". `docs/design/wish-history-plan.md` still says six months.

## Nate's look (2026-12-15)

Nate approved the pictures, and wrote the flavor line from Claude's suggestions: "A watcher's record of falling stars and the intervals between them, drawn with a steady hand. A few are inked in gold."

## Still open

- Japanese and Chinese are Claude's drafts. They name Share card and its two headings in English, as the buttons still are there.

## Where it stands

Merged into local `main` on 2026-12-15, not pushed. Both engines' e2e was green on the finished round (149 passed, 1 skipped).

**Next:** the rest of the list under Leaving beta in `docs/todo.md`.
