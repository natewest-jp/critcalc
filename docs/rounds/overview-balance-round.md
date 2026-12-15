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
- Averages always show one decimal.
- The Timeline shows more wishes in the same width, with its climbs filled.

## Knobs

At the top of `OverviewView.svelte`'s styles: `--ov-t1` to `--ov-t4`, `--ov-row-gap`, `--ov-col-gap`, `--ov-inset`, `--ov-glass`, `--ov-bar`, and the row floors. In its script: `DENSITY`, `LABEL_GAP`. In `LuckTrack.svelte`: `CAPTIONS`, the width under which the chases' captions drop to their numbers. In `readouts.ts`: `SPIKE`.

## Held for Nate

- The look. If it misses, Nate makes a quick mockup (⚓ Nate).
- Wording, drafted in place, ja and zh in English: "chance your next 5★ is the featured character", "When your next featured 5★ is likely", "{range} pulls", "{chance}% chance by then", "now", "50/50s won, of {total}", and "weapon pity", "standard pity", "Chronicled pity" (which replace round 4's heading and names).
- `tr_ov_counter_full`, `tr_ov_counter_to_full`, `tr_ov_of`, `tr_ov_won`, and `tr_ov_featured_chance` no longer show; remove them with the Overview record's list once Nate keeps this shape.
