# Linnea and Vodyanitsa on merged gcsim (2026-12-17)

Branch `round/linnea-vodyanitsa-merged`. The day's check-in found both merged into gcsim's main: Vodyanitsa (#3274, 2026-12-14) and Linnea (#2596, 2026-12-16). Nate picked the round, with the rest of Linnea's C1 in it. Read at `f562f01bd`.

## 1. Vodyanitsa

The merged source changed no frame, application, or constant since the head last read, only an event's name. She drops `framesSource: "gcsim-pr"`, and her notes cite the merge. Still open from her ingest: gcsim's Song of Ages Past lasts 1042f (17.37s) with no test cited, where the kit text says 16s; the text stays.

## 2. Linnea's timing

| What                                            | Before    | Now                     |
| ----------------------------------------------- | --------- | ----------------------- |
| First tap to second                             | 20f       | 44f                     |
| Million Ton Crush after the fifth tap           | 56f       | 31f                     |
| Million Ton Crush from the first tap            | 124f      | 123f (the log: 124f)    |
| After the fifth tap: dash or jump · walk · rest | 13–33f    | 70f · 107f · 124f       |
| After the burst: Normal · Skill · walk · swap   | 96f       | 147f · 95f · 119f · 97f |
| Lumi in Super Power appears                     | 36f       | 48f                     |
| Skill cooldown starts, one to four taps         | 1f        | 78f after the last tap  |
| Skill cooldown starts, five taps                | 1f        | 30f after the fifth     |
| Burst's healing ticks                           | 60f apart | 59f apart               |

- **The split of the 124f is settled.** The December 3 round guessed how it divided between the taps and the Crush. gcsim's 44 + 3×16 + 31 gives 123f, a separate count from Nate's log.
- **The log still outranks gcsim for Lumi's own strikes:** her first strike 109f after the press (gcsim 170f), and Standard Power's 137f and 322f (gcsim 48f and 120f).
- **A burst after the taps** now waits for the Crush, so it can't come before it. The old Lumi stops at the burst's press, as gcsim does it, and the new one first strikes 214f after it.
- **Left alone:** gcsim's merged Aimed Shots return an error, so ours keep the PR's earlier count. Its 16f from a tap into Normal Attack is a tap by Normal Attack, which isn't modeled, so `N` keeps 33f. Those three maps stay in the frames audit's list of differences.

Two new fields: `restartsCooldown`, for a later tap that moves the cooldown the first one opened (lint D.61), and `chainStage.windowFromPress`.

## 3. Linnea's C1

- **Million Ton Crush spends up to 5 Field Catalog stacks,** 150% DEF each, up to 10 at C6. The bar prints the total for the stacks held.
- **Heavy Overdrive Hammer spends one** (two at C6). It is Lunar-Crystallize damage too, and gcsim spends on it.
- **A grant refreshes the whole pool's 10s** (`lifetimeRefresh`).
- A strike can carry a name (`summonStrike.strikeName`), which is how C1 tells these two from a Pound.
- The bonus on Lumi's hits is authored as Linnea's own. As a team buff, the Team Builder would have listed it as something she gives the party without Lunar-Crystallize.

**C6's number was wrong, and gcsim disagrees with the text.** We showed 150% DEF for each Lunar-Crystallize. The text raises the increase to "150% of the original value", so 75% becomes 112.5%, and the Crush's 750% becomes 1125%. gcsim multiplies by 1.5 and by the doubled stacks, for 225% and 2250%, with no test cited. The text is authored (Nate agreed, 2026-12-17); an in-game C6 reading would settle it.

**Not modeled:** the stacks granted by Moondrift Harmony, because Harmony itself isn't. The pool runs out sooner here than in game.

## 4. Verification

The code was written before the tests. Five existing tests failed on the new values and were updated. New tests cover the cooldown after one, two, and five taps, a sixth tap, a press after Lumi appears, the Crush's spend and value at C1 and C6, and lint D.61. The four cases replaying Nate's combat logs still pass, unchanged, within their tolerance.
