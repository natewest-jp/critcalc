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

## Find mine's questions

The old interview asked about every 5★ until one counter was left. Simulated on the new model (4,000 players at a random moment; taps to finish):

| The player                | Old questions                   | New questions                     |
| ------------------------- | ------------------------------- | --------------------------------- |
| remembers every animation | median 11                       | median 4                          |
| remembers about half      | not run                         | median 6                          |
| remembers none            | median 22, and 31% never finish | median 7, and 12% never reach 90% |

- **One answer per featured 5★**, not per 5★: lost first, or won with Radiance, without it, or not sure which. A loss and its guarantee are one answer, so nobody has to tell a guarantee from a win, and the animation needs no question of its own.
- **An estimate from the first answer**, which the player can take at any point. It starts from where the counter sits in the long run. After five answers it is off by about 1.2 points on the next 50/50, on average, with every animation remembered, and 1.7 with none.
- **It stops at 90%**, not at certainty. The counter it names is right about 97% of the time with every animation remembered, and 96% with none.
- Considered and not taken: asking only how long ago the last Radiance was. It is the shortest way in for a player who remembers it, and one tap on "with Capturing Radiance" does the same here.

## Knobs

`WishInstrument.svelte`: `MAYBE` (how likely a value must be for its chip to light). `wish.ts`: `COUNTER_SURE` (when a spread is read as one number). `ChasesView.svelte`: `STRIP_H`, `STRIP_GAP`.

## Held for Nate

- The wording: the survey's lines are drafts on the branch. Help and What's new still describe the old model, and their wording is proposed, not landed. Help's pictures are retaken once it is settled.
- A look at the survey, the open counter's chips, and the part-filled strips, in real Safari and on an iPhone.
- Japanese and Chinese for the new lines are Claude's drafts.
