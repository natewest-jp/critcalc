# Vodyanitsa's A1: a longer Radiance: Stellar Swirl (2026-11-30)

Branch `feat/vodyanitsa-radiance-swirl`, stacked on `data/gcsim-pr-frames-refresh`. The third part
of the kit follow-up queued in `docs/rounds/uncurated-kits-2026-11-30.md` §1 and §4: "nearby party
members who enter the Radiance: Stellar Swirl state while Song of Ages Past is in effect will have
the Radiance: Stellar Swirl state extended by 4s."

## 1. What gcsim does (PR #3274, head `42ae2e986`)

`a1OnSkill` sets `Flags.Custom[RadianceSwirlBonusDurKey] = 240` at the press and a task clears it at
the status's end, unless a newer press came first. `queueStellarSwirl` gives every party member
`AddStatus(RadianceSwirlKey, 8*60 + bonus)` at each swirl. So the length is decided at the swirl, one
flag (never a sum), on the whole party, and a later swirl replaces the status: the latest swirl
decides when Radiance ends.

Two readers here needed it, not one. The engine's own Radiance check (`stellarRadianceAt`, which
decides whether a beam carries gauge in Radiance) and the buffs that last as long as the Radiance
does. gcsim reads the status for Qiqi's Swirl branch (`getRadiance()`), and Vesna's Truth Prevails is
headed "Radiance: Stellar Swirl" in her kit. We authored all seven as 8s from a team swirl.

## 2. The shape

- **`Summon.extendsSwirlRadiance`** (seconds, lint D.59), on Vodyanitsa's Horn of Spring's Call, whose
  life is Song of Ages Past's (16s, 25s at C2). The live summon scheduler registers each life as an
  extender: from its spawn to its live end, or the spawn that supersedes it.
- **`ReactionEvent.radianceEnd`**: a Stellar Swirl event's Radiance end, decided at the swirl
  (`swirlRadianceEndAt`, `sim/fields.ts`). `ctx.stellarSwirls` replaces `ctx.stellarSwirlTimes`, so
  `stellarRadianceAt` asks the latest swirl.
- **`lastsForSwirlRadiance`** (lint B.14f) on the seven buffs: the reaction pooler in
  `deriveBuffWindows` spans the swirl's effective Radiance instead of `duration`.
- **`effectiveSwirlRadianceEnds`**: windows are unioned downstream, and with mixed lengths a union can
  overshoot the latest-decides span (a 12s swirl late in the Song, then an 8s one after it). One pass
  from the back clips each end to the next swirl's when that swirl lands inside it, so the union is the
  status's span.

Rejected: reading the extension off Vodyanitsa's skill casts directly. It would name a character
where the data can name the summon, and the summon already carries the Song's life with its C2
modifier.

## 3. Measured

The party Vodyanitsa, Vesna, Xingqiu, Qiqi (Qiqi supplies the Cryo; Stellar Swirl is Cryo-only here):

- `Qiqi E > Vodyanitsa E > Vesna E`: the swirl at 130f opens Radiance to 850f (12s), and Qiqi's and
  Vesna's bars run 12s.
- `Qiqi E > Vesna E` and `Vodyanitsa E ~17s > Qiqi E > Vesna E`: 8s, as before.

The clipping case needs a second swirl within 4s of a Song swirl yet after the Song ends, which no
natural rotation lands reliably, so it is a hand-built stream in `fields.test.ts`.

## 4. Tests

`buffWindows.test.ts` ("Radiance: Stellar Swirl under Song of Ages Past", the corpus cases above),
`fields.test.ts` ("Radiance: Stellar Swirl — its length and its replacement": 8s and 12s, the largest
extension, latest-decides, the clip), lint cases in `characterLint.test.ts` ("swirl Radiance (B.14f,
D.59)"). Not written failing-first: the engine came first. Seeded-negative instead, each mutation turning
its test red: the pooler ignoring the Radiance end, the extension ignored, the clip removed.

## 5. Still not modeled

A1's Wandering Vortex half (the engine has no Stellar Vortex), as before. Vodyanitsa's A1 note is
rewritten; no player-facing text named the +4s, so no copy changed.

## 6. Gates

Vitest 3168 passed, svelte-check 0 errors, lint clean, build green, e2e on both engines 147 passed.
