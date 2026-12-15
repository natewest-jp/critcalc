# The Overview, organized (2026-12-15)

On `round/overview-balance`, stacked on `round/banner-now`. The current design is the plan's §6.

## What was wrong

Claude's read of Nate's screenshot, which Nate agreed with on every point: nothing led, since five figures were nearly one size; the largest said the least (a pity of 1) while the news, that the next 5★ should be featured, was small and said three times; pity and luck were each split across tiles; the top row was hollow; the Chases came last; and the Timeline took a lot of room for four thin lines.

Nate added: most of the screen was boxes again; text of equal importance should be equal in size; and the order of the questions, which puts the two charts last.

## What changed

- **One sheet of glass** where there were six, around the first question. Alignment does the work the boxes did.
- **Two figure sizes.** The figures no longer scale with their own tile, which is what made equals differ; all four type sizes follow the view's width.
- **`landings` and `nextFeaturedPmf`** (`readouts.ts`, tests written failing first). A spike is every pull at least 15% as likely as its peak, measured on its own outcome (the 50/50 won, or lost and then held), so the long flat run before soft pity never counts as part of it. At 10% the flat run leaked into the second spike; at 25% the range left out too much of the chance.
- The guarantee is a figure now: the chance the next 5★ is featured. "Guaranteed", "Likely Radiance", or "50/50" stands under it with the counter, once. The counter's sentences are gone.
- The Timeline shows more wishes in the same width, with its climbs filled.

## Knobs

At the top of `OverviewView.svelte`'s styles: `--ov-t1` to `--ov-t4`, `--ov-row-gap`, `--ov-col-gap`, `--ov-inset`, `--ov-glass`, `--ov-bar`, and the row floors. In its script: `DENSITY`, `LABEL_GAP`. In `LuckTrack.svelte`: `CAPTIONS`, the width under which the chases' captions drop to their numbers. In `readouts.ts`: `SPIKE`.

## Nate's refinements (2026-12-15)

Nate approved the round's wording as drafted, and named these:

- **The ticks** went unnoticed, with their explanation in a line under the tracks. The word now stands at the tick, "62.3 expected", in the shape of the chases' captions ("3 shortest chase"), and the line is gone. How to do it was left to Claude.
- **The 50/50s' fill** is one rounded bar, so its gold end matches the other tracks.
- **The chases' faces** have a 1px border and are 24px across, from 26.
- **The other banners' pity** stands right under Now in one column. The desk layout didn't change.
- **The small Timeline's 5★s** are ringed avatars; its 4★s stay dots. `liftClear` (`lift.ts`, tested) keeps overlapping ones apart, in both Timelines.
- The strings no longer shown are removed: this record's list, the Overview's, history-views' list, and two unlisted ones nothing used (`tr_chase_open_held`, `tr_next_five`).

- **Whole numbers in luck** (⚓ Nate): every figure and tick rounds to the nearest wish. A decimal claimed more than a few dozen 5★s can say, and left the 50/50s' figure looking lonely. The fills and ticks stay at the exact values, so a figure and its tick can read the same number and still stand apart.
- **The chases' captions** could collide on a phone, or at any width with two chases of close length. `placeEnds` (`captions.ts`, tested over every width and distance) slides them apart, then sets the words over the numbers, then drops the words; faces that would overlap are nudged apart.

Knobs: in `LuckTrack.svelte`, `FACE_R`; in `marks.ts`, `AVATAR_R.overview`; in `OverviewView.svelte`, the pull toward Now (`.ov-others`' `margin-top`).

## Held for Nate

- The look of the refinements.
- ja and zh show the English "expected" for now.

## Before merging

- Gates and Chrome e2e (74 passed, 1 skipped) are green with the refinements and the strings gone. Both engines, a look in real Safari, and the earlier branches' lists come first. Nothing is merged or pushed.
