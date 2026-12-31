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
- **The sidebar** (⚓ Nate, whose second pass this is; the first was as tall as the Chases' panel). It starts under the control row, at its right end, and the two buttons that open it are its head: **Radiance counter** and **From history**. Opening it narrows the chart and moves nothing in the row. Below 1024px it is the planner's drawer, taken out of `ToolColumns` as `AsideSheet.svelte`, with the tabs for its head.
- **The lit tab is whose numbers the chart uses**, and each tab shows its own counter. Radiance counter always opens its view. From history only turns the chart while the sidebar is closed, and opens on a second click, so a player can go back to their history without opening anything (⚓ Nate asked for that; the rule is Claude's).
- **Both sets of numbers are kept.** From history used to write over the player's own pity, guarantee, and counter. They are set aside now (`own` in the share state) and come back with their tab. A change made by hand while on the history's numbers becomes the player's own, from the history's with that one change.
- With no history, From history holds the import. The weapon banner has no Radiance, so From history is a switch there, and the 4★s have neither, since the history never set anything for them.
- It fits a 1366×768 window with nothing to scroll but its lists; at 1280×720 it scrolls a little.

Taps to finish, measured on the code of each (20,000 players at a random moment). It finishes at 90%, not at certainty:

| The player                | Old questions                   | The first pass             | The line                    |
| ------------------------- | ------------------------------- | -------------------------- | --------------------------- |
| remembers every animation | median 11                       | median 4                   | median 8                    |
| remembers about half      | not run                         | median 6                   | median 9                    |
| remembers none            | median 22, and 31% never finish | median 7, 12% never finish | median 10, 12% never finish |

The line takes more taps, each easier to answer. When it finishes, the counter it names is right 96 to 98% of the time.

## Knobs

`RadiancePanel.svelte`: `MAYBE` (how likely a value must be for its chip to light). `wish.ts`: `COUNTER_SURE` (when a spread is read as one number). `ChasesView.svelte`: `STRIP_H`, `STRIP_GAP`. The sidebar's width and its gap to the chart are `--wi-side-w` and `--wi-side-gap` (`WishInstrument.svelte`); its column widths and the picker's height are custom properties on `.rl`.

## Held for Nate

- The wording: the panel's lines are drafts on the branch. Help and What's new still describe the old model, and their wording is proposed, not landed. Help's pictures are retaken once it is settled.
- A look at the panel, its drawer on a phone, the open counter's chips, and the part-filled strips, in real Safari and on an iPhone.
- Japanese and Chinese for the new lines are Claude's drafts.
