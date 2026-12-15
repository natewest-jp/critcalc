# Every banner's Now: round 4 (2026-12-15)

Round 4 of `docs/design/wish-history-plan.md` §5, on `round/banner-now`, stacked on `round/overview`.

## The readout (`otherBanners` in `tracker/lib/readouts.ts`, tested first)

- Each other banner the player has wished on, in order: weapon, standard, Chronicled. Each gives its pity, its hard pity, and the pulls left. A banner with no wishes is left out; so is the beginners' banner, which ends after 20.
- **Hard pity** is 90 on the standard and Chronicled banners and 77 on the weapon banner, where the game promises 80. 77 is the wish the odds reach 100%, and it is what Odds uses, so the two views agree. Sources: `docs/library/game/wish-mechanics.md`.
- **Pity only.** What the next 5★ will be on the weapon and Chronicled banners turns on Fate Points, which the export doesn't hold (plan §4.7). The weapon banner's featured guarantee waits for the exact 50/50s (round 6), which read losses from the archive.
- With wishes missing from the history, the count can pass hard pity. The figure shows the count and says one pull is left; naming the gap is round 8's.
- The pity count is `pityAfter` in `history.ts`, shared with Odds' From history.

## The tile (`OverviewView.svelte`)

- One tile with a row to a banner, not a tile each: three more squares would have brought back the threes Nate had asked to lose. Each row has the figure, the banner, the pulls to hard pity, and a track that ends at hard pity. It has no tick, because a tick is the model's expectation everywhere else on the Overview.
- It sits beside the hero, under the wishes, and takes three columns from wishes per featured 5★. With no other banners, the tile is gone and the layout is as it was.
- At 1280 the narrower tile made the shortest and longest chases' captions collide, so between 60rem and 90rem its figure and label give way (`--ov-feat-head`, `--ov-feat-fig`).
- Knob: `--ov-bar`, the track's thickness.

The tile was recut the same day with the whole Overview (`overview-balance-round.md`), which also replaced the wording below.

## Held for Nate

- Wording, drafted in place: "Pity on the other banners", "Weapon", "Standard", "Chronicled". ja and zh carry English stand-ins.
- The look, then the Overview's organizing and balance as a whole.

## Before merging

- The Overview record's own list.
