# The Tracker, cleaned up (2026-12-15)

On `round/tracker-cleanup`, from local `main`. Nate asked for the Overview's outcome colors on Odds' strip, a closer look at every button and switcher, a sweep of the charts' edges, and a shape for the page with no history. Nate also asked what else had been missed.

## What was built

- **Odds' strip** is painted by how the goal's last copy came: won, likely Radiance, or the guarantee (`walkCopies` in `wish.ts`, tested). It is exact on every pull, so it holds for constellations, 4★s, and weapons, where the Overview's way (find the spikes, then name them) doesn't. A win at counter 2 stays gold, by the plan's rule on what the model can say. A legend under the chart uses words the Tracker already has.
- **The tabs** hover with a fill and stand at the band's control height. They were 4px taller than the buttons across from them.
- **From history** stands at the height of the settings beside it.
- **Buttons on slate** (the share card's dialog, the Radiance counter's popover) lift clearly under the pointer. The site's own hover there is about 7 levels out of 255.
- **Edges:** the Timeline's axis numbers started 25px in from the view's edge and the Chases' 14px in, and the Timeline's lines stopped 24px short on the right. All of them now meet the edges the tabs and the legend stand on. On the Overview, the small Timeline runs its caption's full width, and a short history's small Chases start at the left, as the full ones do.
- **No history:** the invitation is a large panel with the tab's chart drawn beside it, and on the Overview, Odds' tile works under it from what Odds is set to.

## Nate's second look (2026-12-15)

- **Odds' tile on the empty page** has a title and a line of its own, in Nate's wording and the invitation's sizes (`--ov-title`), so it reads as the second way in.
- The weapon strip's gold is "Without a Fate Point". The invitation keeps its text, and the line under its button says a file can be dropped there (Nate's wording); a touch screen, where it can't, keeps the old line.

- **The inset hover is a control bar's** (⚓ Nate): a button standing alone takes the plain glass hover. Banner, Highlight, and the 4★s are all settings of one chart, so Claude linked them into one bar, as Odds' are. Zoom and From history are buttons, and stand alone at the bar's height.

- **Wording settled (2026-12-16):** "Fate Point" everywhere, as Help had it, and "Radiance counter" in Odds' line on the empty page, as its control says.

## Found along the way

- The empty page's buttons lost their face on hover: the panel had no color context, so their hover color was undefined.
- On Odds, the 100% line ran through "soft pity", a level's name touched its own curve, and levels with almost no chance had their labels pushed below the axis, into the strip.

## Knobs

`NoHistory.svelte`: `--nh-row`, `--nh-words`, `--nh-art`, `--nh-art-h`, and `CHASES` (the drawing). `marks.ts`: `AXIS_GAP`. `tracker/+page.svelte`: the lift of a button on slate (`--btn-face-hover`), and the Overview's type sizes, which moved there.

## Held for Nate

- A look in real Safari and on an iPhone.
- Japanese and Chinese for the new lines are Claude's drafts.
- **The faint hover on slate is the whole site's** (Claude's recommendation: take the Tracker's value everywhere, in the round on the rest of the site).
- Odds' plot still stops 12px short on the right, as the Visualizers' do, to keep its last number whole.

## Where it stands

On `round/tracker-cleanup`, not merged or pushed. Chrome's e2e is green on the finished round (74 passed, 1 skipped); both engines' run comes before the merge. Pictures of the odd cases are in `scratch/tracker-cleanup-shots/`.

**Next:** Nate's look in Safari and on an iPhone, then the merge into local `main`, then the rest of the list under Leaving beta in `docs/todo.md`.
