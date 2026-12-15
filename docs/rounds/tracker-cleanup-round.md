# The Tracker, cleaned up (2026-12-15)

On `round/tracker-cleanup`, from local `main`. Nate asked for the Overview's outcome colors on Odds' strip, a closer look at every button and switcher, a sweep of the charts' edges, and a shape for the page with no history. Nate also asked what else had been missed. No wording changed.

## What was built

- **Odds' strip** is painted by how the goal's last copy came: won, likely Radiance, or the guarantee (`walkCopies` in `wish.ts`, tested). It is exact on every pull, so it holds for constellations, 4★s, and weapons, where the Overview's way (find the spikes, then name them) doesn't. A win at counter 2 stays gold, by the plan's rule on what the model can say. A legend under the chart uses words the Tracker already has.
- **The tabs** hover with a fill and stand at the band's control height. They were 4px taller than the buttons across from them.
- **From history** sits on a plate like the settings beside it, at their height. The Timeline's zoom buttons fill their plate too.
- **Buttons on slate** (the share card's dialog, the Radiance counter's popover) lift clearly under the pointer. The site's own hover there is about 7 levels out of 255.
- **Edges:** the Timeline's axis numbers started 25px in from the view's edge and the Chases' 14px in, and the Timeline's lines stopped 24px short on the right. All of them now meet the edges the tabs and the legend stand on. On the Overview, the small Timeline runs its caption's full width, and a short history's small Chases start at the left, as the full ones do.
- **No history:** the invitation is a large panel with the tab's chart drawn beside it, and on the Overview, Odds' tile works under it from what Odds is set to.

## Found along the way

- The empty page's buttons lost their face on hover: the panel had no color context, so their hover color was undefined.
- On Odds, the 100% line ran through "soft pity", a level's name touched its own curve, and levels with almost no chance had their labels pushed below the axis, into the strip.

## Knobs

`NoHistory.svelte`: `--nh-row`, `--nh-words`, `--nh-art`, `--nh-art-h`, and `CHASES` (the drawing). `marks.ts`: `AXIS_GAP`. `tracker/+page.svelte`: the lift of a button on slate (`--btn-face-hover`), and the Overview's type sizes, which moved there.

## Held for Nate

- A look in real Safari and on an iPhone.
- Copy, proposed in the report: the weapon strip's legend and the invitation.
- **The faint hover on slate is the whole site's** (Claude's recommendation: take the Tracker's value everywhere, in the round on the rest of the site).
- Odds' plot still stops 12px short on the right, as the Visualizers' do, to keep its last number whole.
