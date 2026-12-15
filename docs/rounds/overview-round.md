# The Tracker's Overview: round 3 (2026-12-15)

Round 3 of `docs/design/wish-history-plan.md`, on `round/overview`, stacked on `round/history-views`. Nate approved every wording of the round for now (2026-12-15); ja and zh still carry English stand-ins for the new strings.

## The readouts (`tracker/lib/readouts.ts`, tested first)

- **The next 5★** (`nextFive`): guaranteed, likely Radiance at a full counter, or a 50/50. At counter 3 the tile used to read "50/50", contradicting Odds' own chart.
- **Luck** (`luck`): average pity per 5★ against the character banner's mean from `dropPmf` (62.3, `MODEL_PITY`), and 50/50s lost against the losses the model expects along the history's own path: an even chance before 5.0, then (1 − the Radiance chance at the counter going in) / 2. Conditioning on the counter each 50/50 met, rather than a flat 45%, keeps a history that filled its counter from being scored against losses it couldn't have had.
- The first 5★'s pity counts from the export's first wish, so an export that starts mid-pity understates it. Gap detection (§5, round 8) is where that gets said.

## The Overview (`tracker/lib/OverviewView.svelte`)

- The first of four tabs, and where the tool opens for every profile; the last-view memory is gone. An Odds `?i=` link still opens Odds.
- **Tiles** (the first cut, replaced below): glass section boxes for Now, Luck, and Pulled (5★ faces with constellations).
- **Small charts,** each a button to its view: Odds is where the next 5★ lands, a pmf from the current pity with a gold mark at it; Chases is the last ten columns, bust on bar; Timeline is the last 200 wishes' pity with 5★ dots in their kind's color. Knob: `MINI` (counts and height).
- **No history:** the import invitation, then a line that Odds works without one and an Open Odds button.
- **The column** (`TrackerAside.svelte`) drops Now and the 50/50 record: the feed has the box's height, and Odds' From history sits under its headline. The column is absent on the Overview.

## The second cut, after Nate's look (2026-12-15)

Nate's read: the avatar wall spent space on what players already know, the average wishes per featured 5★ deserved it more, each stat should be a small square rather than a section box, and the view should stand on night with fainter glass.

- **One stat to a square** of sheer glass (`--ov-glass`, `--glass-sheer`), grouped under kickers on night: Now (pity, the next 5★ with the model's chance it's featured, the counter), Luck (average pity per 5★, wishes per featured 5★, 50/50s lost), and History (5★s with the span, the quickest and longest chases with who and when). Knobs: `--ov-sq`, `--ov-glass`, `--ov-gap`, `--ov-group-gap`.
- **New readouts, tested first:** `MODEL_CHASE`, the model's long-run wishes per featured 5★, read off the counter's steady state chase by chase (90.3, which is `MODEL_PITY` × 1.45, since the counter model loses the official 45%); `chaseExtremes`; `nextFeatured`, which takes the counter 5.0 set when the history has none since, because the next wish is made today.
- **The small charts stand on night;** their glass comes up under the pointer.
- **On a phone,** two squares to a row, and a group's odd last square takes the row.
- Considered and left for Nate: the 4★s' average pity against the model, the likely Radiance count, the longest run of lost 50/50s, and the share of 5★s before soft pity.

## The third cut: a bento (2026-12-15)

Nate's read of the squares: a step, but it left vast dead space on a large screen, everything came in threes, the numbers could be much bigger, "The model expects" repeated three times, the record chases wanted one tile, the 50/50s should count wins, and a plain total of wishes was missing. He also pointed out the kicker had left the tool surfaces; checked, it survives only inside grounds (the Planner inspector, the Builder's cards), never on night.

- **A twelve-column bento** that stretches its rows to the tool's height on a desk (`--ov-row-stats`, `--ov-row-feat`, `--ov-row-charts` are the floors), six columns below it, two on a phone. Each tile is an inline-size container; figures are sized in `cqi` between a floor and a ceiling.
- **Now is the hero** and carries Odds' curve (one question), so there are two charts, not three. The Chases and the Timeline show as many as their width holds (`DENSITY`); a short history's columns widen up to `chaseColMax` rather than leave the tile half empty. The Timeline's 4★s are violet dots.
- **The luck figures are tracks** (`LuckTrack.svelte`): the player's fill, the model's tick with its number, and one legend line. The 50/50s won split into Radiance and plain wins. Wishes per featured 5★ carries the shortest and longest chases as faces on its track.
- **The wishes tile** counts every banner (`logTotals`, tested first), with the span and the 5★s.
- Knobs: `--ov-gap`, `--ov-glass`, the row floors, `DENSITY`, and in `LuckTrack.svelte`, `BAR`, `REACH`, `FACE_R`.

## Where we stopped (2026-12-15), to resume

Nate's read of the bento: much better, and close to a good dashboard; what's left is organizing and visual balance, in a fresh session. Claude's recommendation, given to Nate: build round 4 (every banner's Now) first, because the Now tile is one per banner and the bento's balance depends on what it holds; then refine the layout with its full content. Nothing is merged or pushed.

## Held for Nate

- The look: organizing and balance, after round 4.
- ja and zh lines for the new strings.
- `tr_now`, `tr_summary`, `tr_record`, `tr_record_won`, and `tr_record_lost` no longer show anywhere (beside round 2's held list); remove once Nate keeps this shape.
- Odds' column is now its headline and From history over empty slate.

## Before merging

- Gates and Chrome e2e (74) green at the Overview commit. Both engines, a look in real Safari, and the history-views branch's own list (its record) first.
