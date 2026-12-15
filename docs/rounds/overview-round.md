# The Tracker's Overview: round 3 (2026-12-15)

Round 3 of `docs/design/wish-history-plan.md`, on `round/overview`, stacked on `round/history-views`. All new wording is drafted and held for Nate; ja and zh carry English stand-ins for the drafts.

## The readouts (`tracker/lib/readouts.ts`, tested first)

- **The next 5★** (`nextFive`): guaranteed, likely Radiance at a full counter, or a 50/50. At counter 3 the tile used to read "50/50", contradicting Odds' own chart.
- **Luck** (`luck`): average pity per 5★ against the character banner's mean from `dropPmf` (62.3, `MODEL_PITY`), and 50/50s lost against the losses the model expects along the history's own path: an even chance before 5.0, then (1 − the Radiance chance at the counter going in) / 2. Conditioning on the counter each 50/50 met, rather than a flat 45%, keeps a history that filled its counter from being scored against losses it couldn't have had.
- The first 5★'s pity counts from the export's first wish, so an export that starts mid-pity understates it. Gap detection (§5, round 8) is where that gets said.

## The Overview (`tracker/lib/OverviewView.svelte`)

- The first of four tabs, and where the tool opens for every profile; the last-view memory is gone. An Odds `?i=` link still opens Odds.
- **Tiles** (glass, `.panel`, kickers and `.readout-head`): Now, Luck (two figures, side by side), Pulled (5★ faces with constellations from this history, and the span). Three columns from 64rem of the view, two from 40rem, one below.
- **Small charts,** each a button to its view: Odds is where the next 5★ lands, a pmf from the current pity with a gold mark at it; Chases is the last ten columns, bust on bar; Timeline is the last 200 wishes' pity with 5★ dots in their kind's color. Knob: `MINI` (counts and height).
- **No history:** the import invitation, then a line that Odds works without one and an Open Odds button.
- **The column** (`TrackerAside.svelte`) drops Now and the 50/50 record: the feed has the box's height, and Odds' From history sits under its headline. The column is absent on the Overview.

## Held for Nate

- The drafts (the report lists them), and the look.
- `fiftyFiftyRecord`'s average wishes per featured 5★ and its string (`tr_record_average`) no longer show anywhere; remove once Nate keeps the Overview without it.
- Odds' column is now its headline and From history over empty slate.

## Before merging

- Gates and Chrome e2e (74) green at the Overview commit. Both engines, a look in real Safari, and the history-views branch's own list (its record) first.
