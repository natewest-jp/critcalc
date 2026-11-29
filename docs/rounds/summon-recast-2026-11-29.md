# What a recast does to a standing summon (2026-11-29)

**Status: ✅ built** on `fix/summon-recast`. Nate, testing the Flins Lunar-Charged sample for the Reddit video, saw Columbina's Gravity Ripple draw doubled tick marks after a recast of her E. Nate: run the fix now, sweep the corpus for the same bug, and check Cryo Traveler (whose interval crystals fire in Stellar Swirl teams, not under Radiance: Stellar-Conduct).

## The bug

A summon with no recast rule (no `terminatesOn: 'recast'`) spawned a second life beside the first on a recast, and both chains ticked. Columbina's `E … E` drew two Ripple series 0.65s apart and fed the gauge two Hydro applications per 1.95s until the first life's 25s ran out. The default is right only where the game lets two stand side by side, and gcsim says which kits do.

## What gcsim does (at 41bfe4915), per kit that can recast a standing summon

The sweep took every summon without a recast rule that a cast can reach while it stands: a cooldown shorter than the duration, or a skill summon a Sacrificial weapon of the holder's weapon type can reset. Each was measured in the parser and read in gcsim.

- **Refresh in place, the cadence runs on.** Columbina (`skill.go`: "skill cast won't interrupt skill ticks if skill already active"), Citlali (`tryEnterOpalFireState` returns early while Opal Fire is active; `EnterTimedBlessing` resets the 20s), Raiden's Eye (`AddAttackMod(skillKey, 1500)`, one key), Xingqiu's Rain Swords (`orbital.go`: "start a new orbital or extended if already active").
- **Replace.** Furina's Salon and Singer (`lastSummonSrc`, stamped at the spawn), Escoffier's Mek (`skillSrc`, stamped at the cast), Chiori's Tamoto (`createDoll`: "kill existing doll"), Cryo Traveler's Frostpierce Star (`skillSrc`, at the cast, which is the spawn), Nilou's Tranquility Aura (`auraSrc`).
- **A standing cap.** Yae's Sesshou Sakura (three; `popOldestKitsune` at the fourth), Zhongli's Stone Stele (`Constructs.New(con, num == maxStele)`; one, two from C1).
- **Both stand, as we had it.** Mona's Phantom (its ticks are queued with no source check), Aino's burst (independent tasks), Amber's Baron Bunny (two bunnies).
- **Already right:** every summon with `terminatesOn` (Fischl, Ineffa, Odette, Lauma, Emilie, Albedo, Linnea, Mitya, Dehya, Ningguang, Jahoda, Durin, Mavuika).
- **Unsettled: Ganyu's Ice Lotus.** gcsim has no lotus object, only its damage, so it cannot say whether a Sacrificial Bow recast leaves two. Left as is, for Nate's in-game knowledge.

## What we built

- **`Summon.refreshesOnRecast`**: a spawn while a life stands makes no second life. The standing life's end moves to the new spawn's natural end, and its ticks keep their first cadence. Finalize extends the window (and its `naturalEnd`); the live chain returns before scheduling after moving the life's `refreshedUntil`, which its `endNow` reads, so ticks, procs, and polls follow.
- **`Summon.standingCap`** with **`standingCapModifiers`** (a `flat` count, read like `durationModifiers`; Zhongli's C1 is `+1` gated on C1): a spawn past the cap retires the oldest standing life at that spawn. Each capped life gets its own generation; the retirement goes through `summonChainSupersededAt`, and a capped life is current until retired. One reader for both paths, `standingCapOf` (`sim/summons.ts`).
- **`ctx.summonLives`**: the standing lives of refreshed and capped summons, the live chain's twin of finalize's window lists.
- **Data.** `refreshesOnRecast` on Columbina, Citlali, Raiden's Eye, and Xingqiu's Rain Swords; `terminatesOn: 'recast'` on Furina's two summons, Escoffier, Chiori (both forms), Cryo Traveler, and Nilou; `standingCap` on Yae (3) and Zhongli (1, C1 +1). Each with a curator note citing the Go.
- **Lint D.22d** (`summon-recast-rule`): at most one of the three rules per summon, `refreshesOnRecast` literally true, `standingCap` a whole number of at least 1, no modifiers without a cap.

## Tests

`sim/summonRecast.test.ts`: Columbina's Ripple is one window from the first spawn to 25s after the recast's, its markers every 117f from the first spawn, and the gauge fed exactly those ticks plus the recast's own hit; Citlali, Raiden, and Xingqiu are one window each; Furina, Escoffier, Chiori, Cryo Traveler, and Nilou cut at the new spawn with no old-chain tick or application past it; Furina's recast after an Arkhe flip replaces the Singer; Yae's fourth retires the first; Zhongli holds one at C0 and two at C1; and the Flins sample with a Columbina recast draws one Ripple. `notationParser.ir.test.ts`'s summon oracle learned the three rules, including the recast cut on Furina's shared Arkhe window. `characterLint.test.ts` covers D.22d.

## One divergence

⚠️ Escoffier: gcsim stamps the Mek's source at the cast and we cut at the new spawn, 23f later, so an old-Mek tick inside those 23f lands in ours alone (about one recast in five, at the ~118f cadence). `terminatesOn: 'skill'` would cut at the cast, but lint D.22b keeps the host's own kind for a sibling with a differently named summon. Recorded on the summon.

## What to look at

In the Flins sample with a second Columbina E late in the rotation, the Gravity Ripple row is one bar, with one stub every 1.95s from its start, and no pair of stubs 0.65s apart; the bar runs to 25s after the second E. Furina with two E's 20s apart: the Salon row is two bars that meet, and the first bar's stubs stop where the second begins. Yae with four totems: the first bar ends where the fourth starts. Zhongli recasting at C0: the first stele ends where the second appears; at C1 both run their 30s. Everything else is unchanged.
