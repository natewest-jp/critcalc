# Anastasya's Seals: the engine round (2026-12-23)

Branch `feat/party-seal`. The recordings are in `intro-skills-2026-12-20.md` ("Where Anastasya stands"); this file holds the model built from them, the rulings, and what is left. Her character file doesn't exist yet, so the tests run on a stand-in and nothing on the live site changes.

## The finding

The "party freeze" is not a time freeze. A Seal stops one thing, the swap to a sealed character. Summons, cooldowns, and every other clock run on. So the sim keeps whoever is on field where they are until the Seal ends, and changes nothing else.

## The model (60fps frames)

One clock runs both Seals: a fill that time advances by 1 a frame, cracking at a quarter and three quarters and shattering when full. Replayed against the recordings, every crack and shatter lands within 9 frames.

|               | Love (she seals herself)                                                                     | Honor (she seals her teammates)                                                                     |
| ------------- | -------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------- |
| Starts        | as the swap away from her lands, during To the New World                                     | at the Burst's hit                                                                                  |
| Full at       | 1186                                                                                         | 1422                                                                                                |
| Cut by        | each of the Crown's direct Stellar hits, 21.5; a teammate's, 25, only after the first cracks | each Normal Attack's start: N1 119.5, N2 242.5, N3 232.5, N4 354; N5 317, 39 frames after its start |
| Ends unfilled | when To the New World ends, 1242 after the Burst's hit                                       | 834 after the Burst's hit                                                                           |
| Releases      | Triumph, until 26s after the Burst's hit                                                     | Doom, until 834 after the Burst's hit                                                               |

- **1186 from the swap,** counted from the incoming character taking the field, replaces the earlier "20s, starting 14 frames before the portraits change". It fits run E's cracks better.
- **N5 always finishes the Seal, 39 frames after it starts (⚓ Nate).** They mashed the string right after the Burst, and again with pauses, several runs in all, and every one shattered on N5. A string that starts on the Burst's hit needs about 317 from N5 to do that, so 317 is the least its share can be, and any more would change nothing, since N1 to N4 always come first.
- **One run is unexplained:** N5 didn't shatter the Seal, which shattered by count a second or so later (⚓ Nate, 2026-12-24, correcting an earlier note that it seemed to expire). It is a fluke, or a further mechanic not yet found (Nate). The planner doesn't model it.
- **26s for Triumph's window** is the middle of the runs with steady Crown hits (25.83 to 26.22s).

## Rulings

- **Doom by swapping is not enabled (⚓ Nate).** The planner writes Doom as `E E E`. In game there is a second way: each of the three teammates' portraits carries a frame, selecting one triggers one stage of Doom, and that portrait's frame then goes, so three selections are three stages. It can't be a notation people reuse, because teams differ; three E presses are faster; and nobody will use it in competitive play. So a swap written while Doom is ready is drawn as an ordinary swap, which differs from the game if no E came first. Once E has started stage 1, selecting a teammate swaps them in, in game as here.
- **An E typed before the shatter waits for it** when time alone will fill the Seal before the E's own cooldown and before the 14s run out. Otherwise it waits for its cooldown, as any E.
- **Honor ends when she swaps out** (⚓ Nate, confirmed in game, both after a stage of Doom and with hold E alone). One flag: `terminatesOnSwap` on the state her hold E opens, and the same on what the teammates' Seal releases (`sim/seals.ts`, `begin`).
- **A late Love swap gets a Seal that never shatters** (⚓ Nate, in game, two runs). It ends with To the New World, and her portrait's frame goes with it, so there is no Triumph. The second run's timecodes: the Burst's hit 01:00:03:46, the swap to Odette 19:10 (924 frames on), first cracks 22:41 (211 after the swap, against 210 in the runs with steady Crown hits), and the Seal and the frame gone 24:30, 1244 after the Burst's hit. To the New World is 20.7s, 1242 frames. Triumph's 26s window therefore belongs to a Seal that has shattered.
- **Honor's Normal Attacks are Cryo** (⚓ Nate, and the kit: a separate string of up to 5 with the Blessed Spear that no other infusion overrides, and no Charged Attacks). That is a sibling normal gated on `blessingOfHonor` with `infusion: 'cryo'`. The stand-in has it, and the kit round gives it her real data.
- **A Seal is assumed whatever the party size,** so a notation with Anastasya alone can still use Doom.
- **Direct Stellar hits are marked in the data,** and this round marks Odette's alone (⚓ Nate).

## Built

- **`SealSpec`** on a burst, **`DirectStellarHit`** (`directStellar`) on a cast or a summon's tick, and `endsSealPause` on Doom's third stage. `src/lib/sim/seals.ts` runs them; lint D.63.
- **The shatter is predicted, not polled,** as a stack threshold's fire is. Each cut predicts again. A live Seal can end earlier than predicted, so the wait steps from task to task.
- **The Blessing of Honor's pause** is real: its end moves to the 14s cap plus what was left, then back when Doom's stage 3 lands.
- **Three existing fields grew:** `consumesState` on a skill takes several states (Triumph spends its own gate and ends To the New World), a variant can replace `opensTransientState` (tap and hold open different Blessings), and a summon's `durationExtensions` can add a `delta` on a cast (the Burst's 23.2s on the Crown). A variant's own `summons` now decide whether a cast registers for extensions.
- **`blessingOfLove` is a state** because a gate can't say "not Honor": a state's absence is unresolvable (`evalCondition`).
- **Odette's marks:** her Coda's final hit at 62 (gcsim), and her Dance Double's moves for 20s after it while in Radiance. They reach the Seal's clock alone, not the hit records, so her chart is unchanged.
- **The chart:** a "Sealed" bar on the row of each character who is sealed (⚓ Nate: it was one bar on Anastasya's row at first): her own for Love, and each teammate on the chart, up to three, for Honor. Each bar has its own ice, and they crack and shatter together. It is drawn as ice from Nate's screenshots. Soft blues drift along it with blooms over them, in the manner of the Nightsoul and Moonsign bars (⚓ Nate; the first version's facets read as hatching). The first and second cracks are straight 1px white lines, since every other line is crooked: the ice deepens up to each, light falls off to its right, and a few fine cracks fan out from one point on it. The ice is slightly frostier in each stage. The fine cracks are one mix of lines and Ys at varied slopes, sparse and then dense, dimming from root to tip, and each ends where it meets another (⚓ Nate chose the mix and the straight mark, and approved the rest from Claude's proposal). Tried and dropped: single lines for one stage and Ys for the other, mixed weights, and a dark line beside the mark, which looked like a gap between two bars. The bar stays opaque, because swap connectors pass behind it. It ends in white shards at a shatter, or a plain edge when time runs out. The PNG export draws the same shapes. The knobs are `ICE` in `src/lib/timeline/sealRows.ts`.

## Known differences from the game

- Odette's Dance Double restarts after her Coda in game and doesn't here, so its cuts can land up to a few seconds off.
- Hits on the enemy stretch Anastasya's own timers slightly in game. Not modeled.

## Left for the kit round

- **The engine check comes first.** Three clauses may be beyond the engine:
  - Accolades (first passive, C1, C4): a 20s party buff whose share, for anyone Sealed, is split among the others until 8s after the Seal ends. It shows on the chart, so it opens with a design talk with Nate.
  - C6: in Love, the next swap-in triggers Triumph's hit, whoever comes in; in Honor, the next tap E triggers Doom's stage 3.
  - Her second passive: a stronger Polestar Field, and Stellar Swirl's vortices raised to Level 2. Built: `extraFieldStacks: 1` (`polestar-timing-2026-12-23.md`); the vortices draw nothing.
- Her real data: the Crown's 122.4-frame cadence during the Burst and 120.4 after (the stand-in uses one), how long the Blessing of Love lasts, Accolades, constellations, and frames.
- Direct Stellar hits on the other kits whose text names them: Cyno, Mitya, Qiqi, Sandrone, Valeriy, Vesna, Wriothesley, Yae Miko, and Yumemizuki Mizuki (a text search only; each needs checking).
