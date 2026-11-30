# PR-sourced frames, refreshed (2026-11-30)

Branch `data/gcsim-pr-frames-refresh`, stacked on `fix/buff-constellation-scaling`. The second part of
the kit follow-up queued in `docs/rounds/uncurated-kits-2026-11-30.md` §4: three characters whose
frames came from gcsim pull requests that have since moved, closed, or merged. The clone was
fast-forwarded to `cc504297b` first, and each PR head was read on a side branch in the clone, which
is back on `main`.

## 1. Illuga: merged, so the tag goes

Both writers against main change nothing (8 of 8 FrameMaps, 3 of 3 schedules), so the only edit is
removing `meta.framesSource` (absent means merged main, as Iansan and Alyosha read). Three notes said
"unmerged" and were corrected. One said gcsim has no oracle for Aedon, his C2 strike; main now has it
(`cons.go`: one count per Nightingale's Song stack the burst spends, a single-target 1U Geo strike every
7th, 50f later). Authoring it still needs a threshold on a draining pool, which `onStack` doesn't
cover, so it stays a note.

## 2. Linnea: #2596 at `c90bea192`

The PR is open, CHANGES_REQUESTED, with a head commit titled "NOMERGE!: don't merge me!" that
gathers the requested changes. Read against it:

- **Cast frames, written.** Caramielle's September recount, which the earlier round held back while
  Lumi's cadence was disputed. The cadence has since been settled from Nate's combat log, which times
  Lumi, not the cast, so nothing stands against the recount now. N1's hitmark is 15 (was 17), N3 runs
  47 with its hitmark at the end (was 43 and 27), the skill is InitAbilSlice(44) with swap at 13 (was
  every cancel at 20), and the burst is a flat 96 (was 108–110). On screen: her E hands off sooner,
  and her Q is about 12f shorter.
- **The burst heal, re-authored.** Commit 6c688a010 ("incorrect linnea burst healing tick count and
  target") makes it 12 ticks, 60f apart from 60f after the 96f initial heal, to the active character,
  which fills the talent's 12s Healing Duration. We had April's 5 ticks every 2s from 97f. Measured
  after the edit: ticks at 96, then 156 to 816 in 60f steps, matching gcsim's 13 heals exactly. On
  screen: the heal aura's lane shows twice as many ticks.
- **Lumi, untouched.** This head still carries September's cadence (Q's first strike 218f, E's 158f),
  which the log already overrules (214f and 105–113f). `summonTicks.test.ts` still replays the logs.
- **Not authored: the skill recast.** It is still `InitAbilSlice(10) // ?`, and the reviewer (Nov 29)
  says the recast chain matches none of the recorded cancels.
- **No effect on us: C1's consumption.** The review moved it from one stack per contributor to one per
  Lunar-Crystallize hit. Our C1 doesn't consume Field Catalog at all, which was true before this round
  and is a gap of its own (§4).

## 3. Nefer: #3285, over #3045

#2587 (what our frames came from) closed in September, its author saying it was shared, not meant
to merge. Two open PRs replace it:

- **#3045** ("Nefer try 2", head `4932d0e7c`, Nov 5): its checklist leaves Frames, hitlag, and
  hitboxes unchecked. Its one review is mostly code style. A tester reports that gcsim's frames test
  fails on it, because N4's animation (51) is shorter than its walk recovery (63), and offers two
  Phantasm cancel fixes on top.
- **#3285** ("Add Nefer", head `c0d0ea1b9`, Nov 23): the only one whose checklist claims Frames,
  hitlag, hitboxes, and poise. Four rounds of review in three days, all on mechanics and style: Verdant
  Dew bookkeeping, a Slither-gated A1, a charge hold that a dash can cut short, and code placement. It
  needs #3284 (a config function for starting Moonridge Dew) to run its test config, not to build.

#3285 it is. Read against it, our maps keep #2587's hitmarks and cancels except N4, whose animation
becomes 63 (its N1 restart stays 51), and every map gains its walk key. The burst's two hits move
from 26 and 46 to 101 and 145. The writer leaves the second without `units` because the shared
counter blocks it; the source says Durability 25, so it keeps its 1U. The `gcsim-pr` tag stays.

The reviewer's charge-hold note bears on us only if a hold charge is ever authored; ours is the basic
Charged Attack.

## 4. Found on the way

- Linnea's C1 never spends Field Catalog, so its +75% DEF bonus (150% at C6) draws on every
  Lunar-Crystallize while any stack stands, not one per stack.
- Jahoda's skill map shows as a new disagreement in the report (anim 42 against gcsim's 48). It is
  the flask round's deliberate re-press timing (`docs/rounds/jahoda-flask-2026-11-27.md`), not drift.

## 5. Bookkeeping

`docs/checkin/state.json` records the heads read (Linnea `c90bea192`, Nefer `c0d0ea1b9` and
`4932d0e7c`) and the audit at `cc504297b`. `audit-gcsim-prs.mjs` now reports every watched head as
seen and no stale tags. The clone's new branches are listed in `docs/design/gcsim-checkout-state.md`.

## 6. Gates

Vitest 3159 passed, svelte-check 0 errors, lint clean, build green, Chrome e2e 73 passed.
