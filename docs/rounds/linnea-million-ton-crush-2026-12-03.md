# Linnea: Continuous Tapping and Million Ton Crush (2026-12-03)

Branch `feat/linnea-million-ton-crush`. Asked by Nate after the 2026-12-03 check-in read gcsim #2596 at `ef9c203a2`: "We counted the hit intervals after it happening, why not simulate it?" He ruled to build it from gcsim's tap timing and our counted 124f, with no recording for now.

## 1. Why it waited

The Lumi round (`summon-tick-gaps-round.md` §1.5, 2026-10-17) left it out as a Phase 1 scoping call: "no notation token says a tap chain." Press chains already existed (Diluc, Keqing, Xianyun), so the real gaps were smaller: a strike cycle could not open on a strike it never repeats, and a tap's Super Power Lumi would have flashed on for 16–20f before the next tap replaced her.

## 2. What the planner now draws

`Linnea E E E E E` is five presses of a skill chain (`chainStage` 0–4, each within 0.6s, gcsim's `skillRecastDur`). The fifth summons Lumi in Ultimate Power: one Million Ton Crush, then Standard Power's Pounds for 25s from that press.

| Instant (from the first press)                     | Source                                                                                       |
| -------------------------------------------------- | -------------------------------------------------------------------------------------------- |
| Presses at 0, 20, 36, 52, 68f                      | The first press's E cancel (20f, `c90bea192`) and three 16f taps (`ef9c203a2`, under review) |
| Million Ton Crush at 124f (2.07s), applies nothing | Nate's `linnea-ultimate` combat log, 2026-10-14; 56f after the fifth press                   |
| First Pound 137f after the Crush, then every 322f  | The same log (2.28s; 5.43, 5.34, 5.40, 5.31s)                                                |
| Pound's second hit 21f after its first             | Super Power's authored gap (log 20–22f)                                                      |

The model lands within 0.07s of every logged strike (`summonTicks.test.ts`). The split of the 124f between the taps and the Crush is the one estimate: gcsim says the Crush lands 31f after the last press, with four presses where the game needs five.

Fewer than five presses: one Super Power Lumi, 36f after the last press. A press before she appears cancels her, as gcsim's `summonLumiSuper` task does (`skillRecastSrc`).

## 3. A burst after the taps

`E E E E E Q` is the natural input, and the base burst re-summons Lumi in Super Power, which would drop the Crush and bring back the Heavies. Kit text and gcsim agree a burst keeps her form (gcsim re-summons her in Standard Power, 96f after the cast; the kit says the burst refreshes her duration). The burst's new variant, "With Lumi", gated on `lumiStandardPower` (opened by the Ultimate Power Lumi for her life), summons only the heal aura. The standing Lumi keeps her Crush (gcsim's Crush task does not check `skillSrc`) and her Pounds.

Left out: her 25s is not refreshed by that burst, and gcsim's re-summon would restart her Pound phase. Neither has an in-game timing, and gcsim's Standard Power numbers disagree with the log (120f against 322f, Pound 48f after the Crush against 137f).

## 4. Engine

- `strikeSequence.repeatFromStep`: the step the cycle returns to after its last (`sim/aura.ts` `scheduleStrikeSequence`, lint E.32).
- `Summon.spawnCancelledByRecast`: a press of a same-label recast before this summon spawns cancels it, in the live chain (`ctx.cancellableSpawns`, superseded at the press) and in finalize (the window removed).
- A recast that replaces a summon with a different summon of the same label now closes the old one's `opensState` at the cut (`ctx.summonOpenedStates`). Before, only a respawn of the same state name closed it.
- `State` gains `lumiStandardPower`, with its capability-text label.

## 5. Data

- `linnea.json`: the first press gains its `chainStage` and `spawnCancelledByRecast`; `_e2`…`_e5` follow it; the burst gains the "With Lumi" variant. C1's Field Catalog grant is held to the first press (gcsim's `c1OnSkill` runs only in `Skill()`), so five presses grant 6 stacks, not 18. A1's RES shred fires on every press and refreshes one window, which ends 25s after the last press, close to gcsim's `a1OnLumi`.
- The skill's caveat ("Not modeled: Continuous Tapping…") was stale and is removed, with its Japanese and Chinese lines.

## 6. Follow-up, the same day (Nate's look)

**The burst re-summons her.** Nate: "I thought Q resummons Lumi and just makes sure she keeps whatever form she was in." The kit text says so, gcsim does so, and his October stopwatch found a burst restarts her. The "With Lumi" variant now re-summons Lumi in Standard Power 96f after the cast (gcsim), her first Pound 214f after the cast (the Super Power deploy delay from the Q log, assumed for Standard Power), then every 322f for 25s. The old Lumi stands until the re-summon, so a Crush due before it still lands. The first version (no re-summon, no refreshed duration) is replaced, and with it the caveat it would have needed.

**Human timing and chains.** With Full animations on, each tap waited out its 44f animation plus the delay, 54f apart, where the game takes the next tap only within 36f: a rotation the game cannot play, which the planner hid because a chain's window counts from the cancel point. The survey of every chain: Diluc, Keqing, and Dehya have windows of 4s or more and are unaffected; Xianyun's 244f Skyladder animation outlasts her 220f window. Now Full animations never applies into a chain's next stage (`chainContinuesInto`, `sim/humanTiming.ts`), and `chainStage.buffersNext` takes no delay either: ⚓ Nate, "I've never experienced it missing an input"; if the game did not store the press, a player would sometimes need more than five taps. Set on Linnea's stages 0–3 and Xianyun's Skyladder 1 and 2. Diluc, Keqing, and Dehya keep the delay as timed presses. It is the first skill transition Human timing treats as buffered. Tests: `src/lib/sim/humanTiming.test.ts` § a chain into its next stage, and the re-summon case in `summonTicks.test.ts` (written after the change). Gates and Chrome e2e (73 passed) are green.

## 7. Still open

1. ⏭ Nate, in game, when convenient (a combat log is enough): `E` ×5 then `Q` at once. Read whether the Crush lands, whether the first Pound after the Q comes 214f (3.57s) after it, and whether any Heavy appears.
2. ⏭ A 60fps recording of the five taps would split the 124f.
3. gcsim `ef9c203a2` restarts the 18s cooldown at the last press. Ours runs from the first press until #2596's review settles (her skill's curator notes say what a refresh would touch).
4. Not modeled: tapping Normal Attack instead of E (the kit allows it), C1's 5-stack spend on the Crush, and C2's CRIT DMG and Moondrift Harmony from it.

## 8. Verification

Vitest (four new tests in `src/lib/sim/summonTicks.test.ts`, written after the change, not failing first), svelte-check, lint, and the production build pass. Chrome e2e: 72 passed, with one failure in `site-chrome.spec.ts` ("the brand holds still…", the scene's image decode); it is the flaky test already in `docs/todo.md` Next, and it passed on retry when run alone. Nothing visual is verified until Nate looks.
