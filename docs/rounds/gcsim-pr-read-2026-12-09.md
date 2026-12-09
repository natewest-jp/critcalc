# gcsim PR heads read (2026-12-09)

Branch `chore/gcsim-pr-read-2026-12-09`. The Next item queued the same day: three PRs our frames come
from moved between 2026-12-07 and 2026-12-09. Each head was fetched into the clone as its own branch
(`pr-2596-7dd`, `pr-3285-4ee`, `pr-3274-8f6`) and diffed against the head last read. The clone stays
on `main`. The finding: no frame or data change for any of the three, so the writers were not re-run.

## 1. Linnea: #2596, `ef9c203a2` → `7dd8e33ce`

Ten commits by the author, answering the 2026-11-29 review. The review is still CHANGES_REQUESTED: a
second reviewer (2026-12-04) asks for the recast status to be set on the first press too.

- **Burst heal: gcsim now matches us.** The DEF ratio and the flat amount were swapped in gcsim's
  `config.yml`. Our heal already reads 288% DEF plus a flat 1694.95 at talent level 10.
- **C6's Field Catalog grant on the skill: gcsim now matches us.** `c1OnSkill` grants 18 at C6 (it
  granted 6). Ours is the grant's `constellationScaling`.
- **C1's spending: no change for us.** The spend moved from the Moondrift Harmony event to each
  Lunar-Crystallize reaction hit, plus Lumi's direct Lunar-Crystallize hits as before. We already
  spend one per Lunar-Crystallize (two at C6). Lumi's hits still spend nothing here, which is the
  Next item "The rest of Linnea's C1".
- **C2: not modeled.** The fix lets each Hydro or Geo member get the CRIT DMG buff (one non-matching
  member used to cancel it for everyone). Our C2 authors nothing; its note says why.
- **The skill, left alone.** The recast window goes from 0.6s to 0.8s, marked in the source
  `// FIXME: placeholder for missing framedata`. Lumi's spawn waits on the same constant, and the
  cooldown now starts when she appears or on the last recast, rather than 30f after the press. A
  recast's earliest queue moves from its E cancel to its swap cancel. Our window (0.6s) and Lumi's
  first strike (109f after the press) come from Nate's combat log, and a 48f spawn would put the
  strike at 121f, outside the log's 105–113f. So her skill keeps its values until the review settles,
  as her skill's `_curatorNotes` already say.
- **Hitboxes:** three circles of radius 3, 4, and 5 on the primary target. The tools model one
  opponent, so nothing to draw.

## 2. Nefer: #3285, `c0d0ea1b9` → `4ee0d7d7d`

One commit, "fix review issues 1". No frame values changed: the moved lines are code being relocated
from `nefer.go` to `asc.go` and `charge.go`. The mechanic changes are all in parts we don't model
(her skill's and A4's notes list them):

- A4's Verdant Dew rate bonus now also needs Slither, as the kit text says.
- A new `early_cancel` charge parameter drops Phantasm Performance's second Nefer hit (and C6's
  conversion of it).
- C1's bonus moves into the Shade hits' multiplier rather than a flat EM add (damage only).
- Verdant Dew generation resets its partial count on a full Dew instead of carrying the remainder.

#3045 did not move.

## 3. Vodyanitsa: #3274, `42ae2e986` → `8f619fb78`

One commit, a nil-pointer fix. A1 now retypes the Stellar Vortex it finds on the field instead of a
stored pointer to the last one. The behavior is the same with one vortex out, which is the case the
source assumes and the one we draw.

## 4. Bookkeeping

`docs/checkin/state.json` records the three heads. Linnea's skill gets a dated note for this head.
`audit-gcsim-prs.mjs` now reports every watched head as seen.
