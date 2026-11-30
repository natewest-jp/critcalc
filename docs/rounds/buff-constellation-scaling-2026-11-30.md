# A buff's constellation value (2026-11-30)

Branch `fix/buff-constellation-scaling`. The first part of the kit follow-up queued in
`docs/rounds/uncurated-kits-2026-11-30.md` §4: `BuffEffect.constellationScaling` had no reader, so a
buff that the game "enhances" at a constellation printed its base value at every level.

## 1. The fix

`atConstellation(effect, cLevel)` (`src/lib/utils/effectCollection.ts`) returns the buff with its
override `value` when the scaling's gate holds definitively, and the effect itself otherwise. It runs
in two places:

- `deriveBuffWindows`' `emit`, on character windows only. That is after every pass keyed on the
  authored object (proc cooldowns, pools, the stat dedupe, faction provenance), so the copy changes
  nothing upstream. Both buff-row projections read the window, so the team bars and the received
  bars both follow.
- TeamBonusesBlock's always-on chips, which format straight from the entry's effects. No buff
  author today is `trigger: passive`, so nothing there changes on screen; it keeps the next one right.

Rejected: resolving at collection, where `normalizeBuffLikeEffect` already clones. The collectors run
per cast and several passes key maps on effect identity (`procReady`, `blockReady`), so a fresh copy
per call would split those clocks. Resolving inside `formatBuffDisplayValue` was rejected too: it has
no constellation level, and threading one through every row projection moves more than the fix needs.

`deriveCapabilities` stores a buff's `value` on its capability entry, but nothing reads that field, so
it stays as authored.

Lint B.14e (`buff-constellation-scaling-invalid`) requires an override `value` and a gate made only of
constellation and ascension leaves, since the window resolves it with the level alone.

Tests: `buffWindows.test.ts` ("constellationScaling replaces the value at its level", team surface,
received surface, a scaling value), written first and failing on the scaled level only. Lint cases in
`characterLint.test.ts` ("buff constellationScaling (B.14e)").

## 2. Every author, measured

Each in a party that meets its other gates, at C0 and at the scaling level:

- **Illuga A1** (six effects): +5% CRIT Rate, +10% Geo CRIT DMG, +50 EM → +10%, +30%, +80 at C6
  (EM with Columbina, for the two-Moonsign gate).
- **Varesa A1** (out of Fiery Passion): ~50% ATK → ~180% ATK at C1.
- **Xianyun A4**: ~200% ATK (cap 9000) → ~400% ATK (cap 18000) at C2.
- **Skirk's burst** at 80 Serpent's Subtlety: +12% → +22% at C2.
- **Linnea C1**: ~75% DEF at C1 → ~150% DEF at C6 (with Columbina, for Lunar-Crystallize).

Gate-checked rather than authored: Vesna's Truth Prevails is a `not(C4)`/C4 pair, written while the
key had no reader; it draws the same bars, so it stands. Alyosha's C6 doubled ATK still doesn't fit
the key, because the doubling needs two Hunter's Precision stacks, not only C6.

## 3. Notes and docs

The curator notes that called the key inert were rewritten (Illuga A1, Skirk's burst and C2, Linnea
C1), and the stated reasons in Alyosha's C6 and Vesna's A4 notes were corrected. No player-facing
caveat named the bug, so no copy changed. `docs/curation/engine-capability-rubric.md` N9 and its trap
bullet, and `docs/curation/caveat-open-items.md` §3, now say it prints.

## 4. Gates

Vitest 3159 passed, svelte-check 0 errors, lint clean, build green, Chrome e2e 73 passed.
