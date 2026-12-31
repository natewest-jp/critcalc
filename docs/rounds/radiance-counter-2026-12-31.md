# The Radiance counter, on OneBST's revised model (2026-12-31)

On `feat/radiance-counter-v2`. OneBST published a revised counter for Capturing Radiance on 2026-12-27, fitted to 100 million pulls. Nate asked how it compares with the one the site used, for it to be adopted if it is more accurate, for OneBST and the video to be credited, and for a fresh look at Find mine's questions now that the counter has more values.

The model, the evidence, and what is still open: `docs/library/game/capturing-radiance.md`.

## The rulings

- **Replaced, not offered beside it** (⚓ Nate, on Claude's recommendation; Nate first had a second model in mind). The old model is a coarser reading of the same thing by the same author, and one history would show two different counters.
- "Don't know" stays, and stays on the official 55%.

## What was built

- **The model** (`wish.ts`): 0 to 9, +3, −2, back to 3. The walk now carries only what a 5★ changes and takes pity as the gap since the last one. Ten counter values had made it 169ms for C6; it takes 29ms at most, where the old one took 64ms, and with no counter set it agrees with the old walk to 14 decimals.
- **An open counter.** A win at 6, 7, or 8 may have been a Radiance, and an export doesn't say. `replay` keeps a spread over the values, and the odds take all of it. On screen a spread is its number at 90% or more, "6 or 9" between two, and "about 6" when wider (`counterText.ts`).
- **The strips** in the Chases and the Overview keep their look: three strips of three points, so a loss is a whole strip.
- **Saved counters and old links** (share state v4) convert 0, 1, 2, 3 to 0, 3, 6, 9.
- **5.0's first evening in America.** The replay counted from August 28 and read the American server's 5.0 wishes of August 27 as 4.8's. It counts from 15:00 on the 27th now, when 4.8's banners had closed on every server.

## Find mine: a line of 5★s, in a sidebar of its own

**The first pass** (built, then replaced the same day) asked one question per featured 5★, newest first: lost first, or won with Radiance, without it, or not sure which. It was short, but Nate found it hard to use: the questions went back in time while each answer read forward ("Lost the 50/50 first, then guaranteed").

**What replaced it** (⚓ Nate's ideas: a line that counts back, showing what each answer would mean under the pointer, and the banners' own characters to choose from). A player says only who they got. A featured 5★ with a standard one just before it was the guarantee, and one with another featured 5★ before it won its 50/50; the line shows it (`radianceLine.ts`, `RadiancePanel.svelte`).

- **Only a win asks about the animation**, and only where it can have been a Radiance. "Not sure" is the answer until another is given.
- **The banners narrow the choice.** The list opens at the banner last picked from. Reruns need no question: the counter depends on the order, not on which banner it was.
- **A line that reaches 5.0** asks whether the first 5★ was guaranteed by a loss before 5.0. Not sure weighs the two the same.
- **Every answer sets the counter**, so the chart follows. An estimate needs no button, except to come back to it after setting the counter by hand.
- **The line is kept in the profile** (`wish-line`, beside `wish`), so the next 5★ is one more entry. A copied link leaves it out, and Defaults leaves it alone.
- **The sidebar** (⚓ Nate, over three passes). It stands beside the control row and the chart, headed by two plain tabs, **Radiance counter** and **From history**, and is always open. First it was as tall as the Chases' panel and opened from a button. Then the two tabs opened it themselves, and Nate found one click that both chose a tab and opened the sidebar hard to learn. Always open, a tab is only a tab, and Find mine is in view for a player with no export. The chart is about 390px narrower for it.
- **The lit tab is whose numbers the chart uses**, and each tab shows its own counter.
- **Both sets of numbers are kept.** From history used to write over the player's own pity, guarantee, and counter. They are set aside now (`own` in the share state) and come back with their tab. A change made by hand while on the history's numbers becomes the player's own, from the history's with that one change.
- With no history, From history holds the import. The weapon banner has no Radiance and so no sidebar: From history is a switch in its control row. The 4★s have neither, since the history never set anything for them.
- **Below 1024px it follows the chart**, as the history panel follows the Chases. Its list keeps one height there, so the answers hold still under a finger. A drawer was built and taken out again.

Taps to finish, measured on the code of each (20,000 players at a random moment). It finishes at 90%, not at certainty:

| The player                | Old questions                   | The first pass             | The line                    |
| ------------------------- | ------------------------------- | -------------------------- | --------------------------- |
| remembers every animation | median 11                       | median 4                   | median 8                    |
| remembers about half      | not run                         | median 6                   | median 9                    |
| remembers none            | median 22, and 31% never finish | median 7, 12% never finish | median 10, 12% never finish |

The line takes more taps, each easier to answer. When it finishes, the counter it names is right 96 to 98% of the time.

## The note under the counter

On `feat/radiance-counter-note`. For a while, a line under the counter says that it goes up to 9 instead of 3, with a link to OneBST's video (⚓ Nate's idea; the wording is Claude's, approved by Nate). It is on both tabs, since a counter read from a history changed too. It comes down at the end of January 2027 (`docs/todo.md`).

## Knobs

`RadiancePanel.svelte`: `MAYBE` (how likely a value must be for its chip to light). `wish.ts`: `COUNTER_SURE` (when a spread is read as one number). `ChasesView.svelte`: `STRIP_H`, `STRIP_GAP`. The sidebar's width and its gap to the chart are `--wi-side-w` and `--wi-side-gap` (`WishInstrument.svelte`); its column widths and the picker's height are custom properties on `.rl`.

## Help's pictures

Retaken with the wording Nate approved. The Odds picture is taken where the sidebar follows the chart, and runs down to the counter. `capture.mjs` waited for every image on the page, and the picker's lazy portraits never load until they are scrolled to, so it now waits only for those that are showing.

## Left open

- Japanese and Chinese for the new lines are Claude's drafts, for the reviews in `docs/todo.md`.
