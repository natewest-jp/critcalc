# Intro skills: the right answer, before the engine round (2026-12-20)

↻ **The term is "entry skill"** (⚓ Nate, 2026-12-20, after the build; glossary §1). "Intro Skill" is Wuthering Waves' official name for the same mechanic. This record keeps its file name, and "intro skill" below is the word it was written in; the code, the rules and the site say "entry skill" (`SkillAbility.entrySkill`, lint D.62 `entry-skill-shape`, `src/lib/sim/entrySkills.test.ts`).

The first of the Version 7.3 engine rounds (`docs/todo.md`, Now item 1). An intro skill is a cast the game makes on its own when a character is swapped in and a condition is met. Neither 7.3 kit is in gcsim (main checked at `8ae42e264`, 2026-12-17, with no open PR), so the right answer comes from Nate's in-game tests, recorded here before any code (`ingest-character` Stage 1b). This file gathers the data. The build plan and its results get added here when the round runs.

## Sources

- Kit text: Yatta (`gi.yatta.moe/api/v2/en/avatar/10000147`, Danica; `…/10000149`, Anastasya). Yatta only links the kit's tooltip notes (`N1147…`, `N1149…`), so their text comes from lunaris.moe (`api.lunaris.moe/data/7.3.0/en/char/{id}.json`, `hyperlinks`).
- Fandom's Scouring Anchor and To the New World pages, read through Chrome because the wiki refuses automated fetches: gauge, ICD and poise tables.
- Nate's measurements in the character trials, which he can always reach. A trial's tutorial stage has a passive enemy that never attacks. It staggers only slightly when hit and is never launched, so under an attack with large effects it shows no readable reaction.
- ⚠️ Yatta numbers constellations from 0, so its `constellation.1` is C2.

## The kits

### Danica: Will to Protect (an intro skill)

- lunaris: "A special Elemental Skill used when Danica is switched in from off-field with maximum Will to Cleanse." It does Stellar-Conduct damage (122.11% at talent level 10) at 0U with no ICD (Fandom), resets the Storm Anchor's duration (25s), creates the Royal Aegis shield, and puts her in Maid: Royal Guard form. The Aegis lasts until she leaves that form.
- It has its own 16s cooldown. Scouring Anchor (her E) has 18s.
- Will to Cleanse holds up to 100. Off field, she gains 50 each time the active character's Electro or Cryo attack hits, at most once every 0.1s, and only while the Storm Anchor is out. Two partner hits fill it: Nate has seen it full on the frame of the second hit, and the two can come from the same teammate. Will resets to 0 when the Anchor expires (Nate).
- The Anchor's coordinated attack hits about 8 frames after the attack that triggers it (Nate, 2026-12-21). He remembers Kaeya's Burst icicles triggering it.
- C2 (Yatta's `constellation.1`): "Danica can immediately use the special Elemental Skill Will to Protect when she enters combat", then Cleansing Edict for 6s. Not yet tested.

### Anastasya: Palestar Edict: Triumph (an intro skill)

- lunaris: triggered by switching Anastasya in, within a limited time after her own Seal ends. It does Stellar-Conduct or Stellar Glimmer damage at 0U with no ICD, in one hit (Nate's trial and the game's data, which has one Triumph value; Fandom's two was likely a Crown tick landing with it). Its condition is a state that the Seal round (the next engine round) creates, so it is authored there against this round's shape.

### Not intro skills

- **Palestar Edict: Doom.** Selecting a teammate whose Seal just ended "triggers this special Elemental Skill instead of switching them in". There is no swap, and Anastasya acts. Pressing E also advances its three stages. It belongs to the Seal round, as stages of her E, with selecting a teammate as a second key for the same stage.
- **Anastasya C6, Blessing of Love.** "The next time another character is switched onto the field, an effect equivalent to Palestar Edict: Triumph will be triggered." This is damage on someone else's swap-in: a proc, not a cast. It goes in the kit round.

## Measured: Danica's Will to Protect (Nate, trial, 2026-12-20)

Recorded at 60fps on an iPad, by the method in `docs/curation/frame-counting.md`. Each count is frames from the first frame Danica is on screen. Earliest inputs were found by pressing as fast as possible, with no macros.

| What                                     | Frames    |
| ---------------------------------------- | --------- |
| The hit                                  | 41        |
| The damage number appears                | 45        |
| Energy particles appear                  | 45        |
| The Aegis's icon appears                 | 0         |
| Earliest Burst (Q)                       | 61        |
| Party icons un-gray (swap run, dash run) | 74, 75    |
| Earliest swap seen                       | 77        |
| Earliest dash (D) seen                   | 79        |
| Earliest Normal Attack (N) seen          | 84        |
| Earliest jump                            | not timed |

- **It always fires** when Will is full and its cooldown is ready. It cannot be skipped or cancelled. While its cooldown runs, she comes in normally.
- **No input buffers during it.** Nate's note: swap at 77 against dash at 79 may be his pressing missing a couple of frames, if the two are usually equal.
- **The hit is 41 (Nate's stills of frames 40 to 45, and his gap counts).** A bright ring opens around the enemy at 41, the scene washes white from 42, and the damage number appears at 45. The enemy's HP bar rising from 42 was the camera following Danica's falling attack, not the enemy, and the light hides any hit flash or hitlag. Across twelve elemental hits by the three trial characters, Nate counted 2 to 7 frames from the element's icon appearing on the enemy to the damage number (7, 3, 6, 5, 5, 2, 3, 4, 4, 4, 3, 6; median 4). The number at 45 minus the typical 4 is 41, the frame of the impact ring. The two readings agree, and the doubt left is about 3 frames either way, so a live-stage recording isn't worth Nate's time.
- **The cancels, against the party icons.** The icons un-grayed at 74 in the swap run and 75 in the dash run, and the actions started 3 and 4 frames later. With KQM's 2-frame input lag, a frame-perfect swap would start at 76 and a frame-perfect dash at 77, so the presses were 1 and 2 frames late. Swap and dash look equal within the one frame the two ungray counts disagree by.
  ↻ 2026-12-21: the party icons gate only the swap (Scouring Anchor's on-field counts, below), so the dash's distance from the ungray frame says nothing about how late it was pressed.
- **The swap waits for the whole cast.** The earliest swap is 77 frames, longer than the usual one-second swap cooldown.
- **Her E keeps its own clock.** Will to Protect does not touch Scouring Anchor's cooldown. In later rotations the E press can be skipped, since Will to Protect resets the Anchor, and then E is ready straight after the intro.
- **The Aegis.** Its icon above the health bar showed for 24.98s. The shield and the Storm Anchor both faded visually at about 25.12s.
- **The ready cue.** When Will is full and Will to Protect is off cooldown, Danica's party portrait gets a purple glow.
- **The energy loop.** Particles come from Will to Protect itself, which is how her rotation skips the E after the first one. Nothing in the data stores particle counts or models energy, so the count was not taken.

### Measured: Will to Protect's cancels with the hit missing (Nate, trial, 2026-12-21)

Swapped in away from the enemy, from her first frame on screen (0), mashed:

| What               | With the hit (2026-12-20) | Hit missing |
| ------------------ | ------------------------- | ----------- |
| Burst              | 61                        | 62          |
| Dash               | 79                        | 74          |
| Party icons ungray | 74, 75                    | 76          |
| Swap               | 77                        | 79          |
| Jump               | not timed                 | 86          |
| Normal Attack      | 84                        | not timed   |

- The dash is 5 frames sooner with no hit, the hitlag each Storm Anchor hit has, so Will to Protect's hit likely freezes her for 5 frames too, hidden by its light (Claude's read). The hit-missing counts are the ones the planner takes.
- The swap follows the icons in both runs, 3 frames after them; the icons themselves sit within 2 frames run to run.

### Claude's reads of the measurements (to confirm in the build)

- **The Aegis lasts 25s (1500 frames)** from the swap: the kit's Storm Anchor duration, and the form ends with the Anchor. The icon's 24.98s agrees within a frame or two of hand timing. The extra ~0.14s is the fade-out, which plays after the effect has ended. The icon is the game's own clock, the fade isn't.
- The Aegis and the Anchor reset both start at the cast's first frame, not at the hit, because the icon appears then and both fade together.
- The 61-frame Burst against 76 to 84 for the rest is ordinary per-action cancel data (a `FrameMap`: `anim` plus overrides). It suggests the cast's animation ends near 61, with the other actions cancelling later.

## Observed: Danica's on-field mode (Nate, trial, 2026-12-21)

How the mode plays, from Nate's second recording. Its frames and cancels are counted separately.

- **E opens the on-field state,** and up to five Will to Purge can be cast in it. The fifth ends the state early, both the Storm Anchor and Maid: Cleaner form. Otherwise the Anchor and the state last the whole 25s.
- **Purge is cast with E, and Scouring Anchor's cooldown runs on underneath it.** After the opening E, the skill button shows its 18s cooldown counting down. When Will is full, the button turns into Will to Purge's icon and hides the count. Right after a Purge it shows the count again, which kept running all along (Nate's screenshots: 17.5, then the Purge icon, then 14.0). A Purge neither waits for the cooldown nor restarts it.
- **Will from her Normal Attacks:** 25 for each attack, so a full string from N1 to N4 reaches 100 and Will to Purge is ready. The fill keeps its place across anything in between: swapping out, other actions, then attacking again picks up where it left off, so two attacks, a swap, then two more (`N2 > swap > N2` in notation) also reach 100.
- **The Burst fills Will on entering Cleaner form, not at the cast.** In Nate's recording a Burst after the opening E left the E button unlit; a full string then readied Purge, and right after that Purge the button showed another ready with no attack between. The kit's Radiance: Stellar-Conduct clause says the same: for 20s after the Burst, Cleaner form fills Will to its maximum, and the first Purge is what enters Cleaner (Claude's read). A Polestar Field was up.
- **She cannot Charged Attack or plunge in Cleaner form** (Nate checked).
- **Each Purge shortens the string:** after the first it starts at N2 (N2 to N4), after the second at N3 (N3 and N4), after the third only N4 is left. Further Purges shorten it no more, so N4 can be repeated alone.
- **The passive's stacks (Time to Clean House) keep the shorter strings refilling:** each stack adds 25 Will per attack, up to 3 stacks. Per attack, Will is 25 plus 25 for each Purge so far, up to 100:
  - After one Purge: 50 per attack, so N2 and N3 fill it, and N4 can be skipped.
  - After two: 75 per attack, so N3 and N4 fill it. Will over 100 is not carried over.
  - After three or more: 100 per attack, so N4 alone fills it.
- **Will counts per attack, not per hit.** N3 hits twice but adds its Will once, the passive's 25 included, although the passive says "when they hit an opponent".
- **To check (Nate, next session):**
  - Whether the shortened string survives a swap out and back in (Nate expects it does).
  - What happens when Will fills off field during the state: a teammate's Electro or Cryo hits add 50 each while she is off field, so does Will to Protect then fire on her swap-in and end the state?
  - Whether the Anchor attacks while she is off field in Cleaner form, and whether that fills Will.
  - The Burst outside Radiance: Stellar-Conduct (no Polestar Field): does it fill Will at all? And inside it, does Will refill after every Purge for the 20s, or once?
  - Whether Purge's hit has hitlag after all: Nate saw her hair and legs still moving at the hit, but Will to Protect's hit turned out to freeze for about 5 frames. Purge's cancels, all of them, away from the enemy settle it.
  - Purge while she is in Royal Guard form: does the Aegis go when she switches to Cleaner?
  - Whose damage fills Will and triggers the coordinated attack, since the kit names the active character's attacks: Kaeya's Burst icicles while Lisa is on field, and Lisa's Lightning Rose while Kaeya is on field, each with the on-field character standing still.
  - E again during the state, once its 18s cooldown is back. Nate saw it refresh the Anchor, where the kit says it "will not refresh the existing Storm Anchor's duration", so time it: does the Anchor end 25s after the first E or the second? The Chinese and Japanese kit text is as general as the English. Two readings fit: the sentence means Purge, and a second E restarts everything (Nate's theory); or a second E restarts the loop but leaves the Anchor's timer running from the first E, so the state ends about 7s after it (25s less the 18s cooldown). Will to Protect resets the Anchor by its own description, so the sentence is not a rule for every cast from the button. Nate expects it restarts everything (Will at 0, the string from N1, the Purge count). A check: a couple of attacks before the cooldown ends, E, then a couple more, and see whether Will is full.

### Measured: Scouring Anchor on field (Nate, trial, 2026-12-21)

Counted from the frame Danica appears on screen pulling out the anchor (0). One run each; every cancel was mashed.

| What                                     | Frame |
| ---------------------------------------- | ----- |
| The hit                                  | 22    |
| Earliest Normal Attack                   | 41    |
| Earliest Burst                           | 41    |
| Earliest dash                            | 42    |
| Party icons ungray                       | 45    |
| Earliest jump                            | 46    |
| Earliest swap                            | 47    |
| The camera starts back (left to run out) | 55    |

- Nate reads 55 as the cast's own natural end.
- Normal Attack, Burst, and dash all start before the party icons ungray. Only the swap starts at the ungray frame plus 2, so the icons gate the swap and not every action.

### Measured: Will to Purge (Nate, trial, 2026-12-21)

From the frame she starts moving (0):

| What                                       | Frame |
| ------------------------------------------ | ----- |
| The hit (Stellar damage only)              | 42    |
| Party icons ungray (the earliest swap + 2) | 75    |
| The anchor starts to fade (natural end)    | 81    |

- One hit, of Stellar damage only, probably with no element. Its frame is read from the glow on the enemy, which a Stellar hit shows too (`docs/curation/frame-counting.md`).
- **Attack speed does not touch it:** Purges cast after more than one Purge had the same frames. The passive's attack speed reaches only her Normal Attacks, as gcsim's rule applies it.
- Next recording: Purge into dash, jump, swap, and Burst; and the Burst into Purge, since the Burst fills Will.

### Measured: the Burst on field (Nate, trial, 2026-12-21)

From the frame the camera changes (0):

| What                                       | Frame |
| ------------------------------------------ | ----- |
| Party icons ungray (the earliest swap + 2) | 101   |
| Hit 1: Electro and Stellar                 | 102   |
| Hit 2: Electro                             | 111   |
| Hit 3: Electro                             | 119   |
| Hit 4: Electro                             | 132   |
| Hit 5: Electro and Stellar                 | 163   |
| The chains start to fade (natural end)     | 200   |

- Every hit is read from the glow on the enemy, which kept showing after the Cryo aura was used up, in the Polestar Field.
- Five hits, with Stellar-Conduct damage on the first and fifth, as the kit's Radiance: Stellar-Conduct clause says, so she was in that state for this run.
- The swap opens a frame before the first hit. Whether the Burst keeps hitting after a swap at 103 is not yet checked (next recording).

### Measured: Normal Attacks, standard and with the Storm Anchor (Nate, trial, 2026-12-21)

One run each, against the enemy, so every hit froze the animation. Nate's frames, from N1's start (0):

- **Standard:** N1 hits 19, frozen to 28 · N2 starts 43, hits 63, frozen to 73 · N3 starts 83, hits 107, frozen to 116, hits 135, frozen to 144 · N4 starts 155, hits 197, frozen to 205.
- **With the Storm Anchor (before any Purge):** N1 hits 17, frozen to 22 · N2 starts 36, hits 56, frozen to 61 · N3 starts 72, hits 102, frozen to 107, hits 120, frozen to 125 · N4 starts 139, hits 181, frozen to 186 · Will to Purge starts 214.

The planner models no hitlag, so the frames it takes are these less each earlier hit's frozen frames (Claude's arithmetic), counted from each attack's start:

| What           | Standard   | Storm Anchor |
| -------------- | ---------- | ------------ |
| N1 hit         | 19         | 17           |
| N1 → N2        | 34         | 31           |
| N2 hit         | 20         | 20           |
| N2 → N3        | 30         | 31           |
| N3 hits        | 24, 43     | 30, 43       |
| N3 → N4        | 54         | 57           |
| N4 hit         | 42         | 42           |
| N4 → Purge     | not timed  | 70           |
| Hitlag per hit | 9 (N2: 10) | 5            |

- With hitlag out, the two strings are close to one animation: the Storm Anchor's are faster on screen mostly because each hit freezes for 5 frames, not 9. The passive's 20% attack speed comes only after a Purge, and this string came before the first, so it does not explain the difference (Claude's read). A post-Purge string is where it should show.
- Nothing was timed after the standard N4.

### Measured: Normal Attacks after one Will to Purge (Nate, trial, 2026-12-21)

One run against the enemy, N to N mashed. Nate's frames, from N2's start (0), the string's first attack after a Purge: N2 hits 18, frozen to 23 · N3 starts 35, hits 61, frozen to 66, hits 77, frozen to 82 · N4 starts 93, hits 128, frozen to 133 · Will to Purge starts at 138 or 147 (Nate is unsure; to record again, mashed harder).

Hitlag-free (Claude's arithmetic), beside the Storm Anchor string before any Purge:

| What       | Before any Purge | After one Purge | Ratio      |
| ---------- | ---------------- | --------------- | ---------- |
| N2 hit     | 20               | 18              | 0.90       |
| N2 → N3    | 31               | 30              | 0.97       |
| N3 hits    | 30, 43           | 26, 37          | 0.87, 0.86 |
| N3 → N4    | 57               | 48              | 0.84       |
| N4 hit     | 42               | 35              | 0.83       |
| N4 → Purge | 70               | 40 or 49        |            |

- The passive's 20% attack speed shows: at 1 ÷ 1.2 = 0.83, N3 → N4 and N4's hit match it, and N3's hits come close. N2 changes least, perhaps because after a Purge it opens the string from a standstill, where before any Purge it was counted after N1 (Claude's read).
- Next recording: N4 then Purge, mashed, both before any Purge and after one, since the 70 may not have been mashed hard either.

### Measured: Normal Attacks after two and three Purges (Nate, trial, 2026-12-21)

One run each against the enemy, N to N mashed, from the string's first attack (0). The Purge after each was left out, since Nate was unsure he pressed it fast enough.

- **After two Purges:** N3 hits 22, frozen to 27, hits 36, frozen to 41 · N4 starts 47, hits 78, frozen to 83.
- **After three Purges:** N4 hits 27, frozen to 32.

Hitlag-free (Claude's arithmetic): after two Purges, N3 hits at 22 and 31, N3 → N4 is 37, and N4 hits at 31; after three, N4 hits at 27.

**The passive's attack speed stacks, 20% for each Purge up to three (Claude's read).** Time to Clean House says its effects stack up to 3 times, and the frames scale with it:

| What             | Before any Purge | 1 Purge | 2 Purges | 3 Purges |
| ---------------- | ---------------- | ------- | -------- | -------- |
| N3 hits          | 30, 43           | 26, 37  | 22, 31   |          |
| N4 hit           | 42               | 35      | 31       | 27       |
| N4 hit predicted |                  | 35      | 30       | 26       |

The prediction is the hit before any Purge ÷ (1 + 0.2 × Purges). N3's hits after two Purges predict 21 and 31. Everything lands within a frame or two, so the openers time like the same attacks mid-string; N2's after one Purge (18 against 17) is the furthest off. The gaps between attacks fit less well: N2 → N3 after one Purge is 30 against 26 predicted, and N3 → N4 after two is 37 against 41. Tonight's fully mashed combo should show whether that is the pressing or the game. The planner models no attack speed, so the kit round needs these per-Purge frames as measured.

**gcsim's attack-speed rule fits as well (Claude's check).** gcsim keeps one frame table per attack and scales it by the character's attack speed (`AtkSpdAdjust`, `internal/frames/frames.go`): the frames lose min(s, 0.1 + (s − 0.1) ÷ 2) of themselves, with s capped at 0.6. For Danica's 20%, 40%, and 60% that is 15%, 25%, and 35% fewer frames. Against the hitlag-free counts it predicts every hit within 2 frames (N3 after one Purge exactly), as close as the simpler ÷ (1 + s) above, so the kit round uses gcsim's rule. Of the gaps between attacks, the one counted mid-string fits (N3 → N4 after one Purge, 48 against 49). The two that miss both leave the string's first attack: N2 → N3 after one Purge (30 against 27) and N3 → N4 after two (37 against 43). An opener may chain differently from the same attack mid-string; the looping combo below shows each attack mid-string at every speed.

### What to record, given the rule (Claude's plan, 2026-12-21)

With one table scaled by attack speed, each attack's cancel into Purge is needed once, at any speed, and a few at more than one speed check the scaling. Four mashed combos cover it, each from a fresh E:

1. `Danica E N4 sE N3 sE N2 sE N1 sE` (Nate's): Purge after N4 at all four speeds, and each Purge into the next attack.
2. `Danica E N8 sE N6 sE N4 sE N2 sE` (Nate's): every loop back to the string's start, at each speed, and each attack mid-string.
3. `Danica E N4 sE N2 sE N2 sE N1 sE` (Nate's): the shortest route to five Purges, with Purge after N3 at 20%.
4. `Danica E N5 sE N4 sE N3 sE N1 sE` (Claude's): Purge after N1 at 0%, after N2 at 20%, and after N3 at 40%, the attacks the others never end on.

Purge after N2 or N3 at 0% then follows from the rule. A string the player overfills (`N5 sE`) ends on an attack that one of these measured.

### Measured: the string looping after each Purge (Nate, trial, 2026-12-21)

`Danica E N4 sE N4 sE N4 sE N4 sE`, mashed throughout, against the enemy. Each run counts from a Purge's first frame (0). Nate's frames:

- **After one Purge:** N2 starts 76, hits 94, frozen to 99 · N3 starts 110, hits 136, frozen to 141, hits 151, frozen to 156 · N4 starts 167, hits 202, frozen to 207 · N2 starts 246, hits 264, frozen to 269.
- **After two Purges:** N3 starts 86, hits 108, frozen to 113, hits 122, frozen to 127 · N4 starts 133, hits 164, frozen to 169 · N3 starts 202, hits 225, frozen to 230, hits 239, frozen to 244.
- **After three Purges:** N4 starts 79, hits 106, frozen to 111 · N4 starts 135, hits 163, frozen to 168.

Hitlag-free (Claude's arithmetic):

| What                 | 1 Purge (20%) | 2 Purges (40%) | 3 Purges (60%) |
| -------------------- | ------------- | -------------- | -------------- |
| Purge → first attack | 76            | 86             | 79             |
| Opener's hits        | N2: 18        | N3: 22, 31     | N4: 27         |
| N2 → N3              | 29            |                |                |
| N3 hits              | 26, 36        |                |                |
| N3 → N4              | 47            | 37             |                |
| N4 hit               | 35            | 31             |                |
| N4 → the loop start  | 74 (N2)       | 64 (N3)        | 51 (N4)        |
| Hits after the loop  | N2: 18        | N3: 23, 32     | N4: 28         |

- Every hit repeats the earlier runs within a frame, and so do N3 → N4 (47 against 48, 37 against 37) and N2 → N3 (29 against 30).
- The loop gaps shrink with attack speed: 74 and 64 both point to about 85 before any Purge, for which gcsim's rule gives 73 and 64. N4 → N4 at 60% is 51 where that base gives 56 (gcsim) or 53 (÷ 1.6); one run, to repeat.
- The attack after a loop hits like the opener after a Purge, so the string's start times the same either way.
- Purge into the first attack is 76 (into N2), 86 (into N3), and 79 (into N4), where Purge's own frames don't change and its hit has no hitlag. Nate mashed from inside Purge's animation and is confident of each start, so Purge's earliest cancel may depend on which attack follows it (Nate's read). gcsim's frame tables give one cancel per kind of next action, not per attack, so if this holds it needs its own shape. Tonight's combos repeat it.

### Notation (proposed, Claude's recommendation)

- **Will to Purge is `sE`,** KQM's special Elemental Skill: the one a state puts on the E button in place of the ordinary one, as with Varka. A plain `E` also lands on Purge while it is on the button, as Varka's does.
- **`N` stays a count,** as KQM writes it: the engine picks the animations from where her Purges leave the string, so after three Purges `N4` is four N4 swings. Nate's combo reads: `Danica E N4 sE N3 sE N2 sE N1 sE`.
- **The string loops from its shortened start (Nate, 2026-12-21):** after one Purge, a fourth attack starts it again at N2 (`N4` is N2, N3, N4, N2); after two, at N3; after three, every attack is N4.

## Measured: Anastasya's Seal, Triumph, and Doom (Nate, trial, 2026-12-20)

Recorded at 60fps on an iPad, by the method in `docs/curation/frame-counting.md`. The trial is C0 (trials always are), with Odette, Yae Miko, and Qiqi; Yae's Electro makes the Stellar-Conduct reactions. The tutorial enemy is an Electro slime, and a Cryo-tinted surface appears on it on the frame each Cryo hit lands, so every hitmark below was read directly.

### The Seal

- **It shows on the portrait:** a block of ice over the sealed character's party portrait, the same for her own Seal (Love) and her teammates' (Honor). As the Seal wears down, the ice shows two levels of cracks before it breaks.
- **Love: her Seal starts on the swap-out.** When it ends: "Measured: Love's length" below.
- **Love: pressing her sealed portrait does nothing** (Nate, 2026-12-21).
- **Honor: the three teammates are sealed on the Burst's hit,** frame 115 of The Evernight Yields to Dawn, not at the cast. In a normal four-person party that is always the other three. All three seal and unseal together.
- **Honor, first run:** the Seal ended after N1 to N3 (one, two, and one hits, as the data has them), 30 frames after N3's hit and before N4 began. Every attack hit. The attacks were spaced out on purpose, so time passing counted too.
- While her teammates are sealed, Anastasya can dash and jump as usual.

### Triumph

- **It always fires** when she is swapped in during the window, as Danica's Will to Protect does.
- **One hit, on frame 24,** counted from the frame the party portraits change. Anastasya herself first appears on screen on frame 24, the same frame as the hit, so the portrait change is the count's start. The damage number appears on frame 30. It is direct Stellar damage only.
- **The window shows on her portrait** as a frame around it, subtler than Danica's purple glow. The same frame marks a teammate whose Doom is ready.
- ↻ Superseded by "Triumph's cancels" below: the dash can start at 27. **Swap and dash after it: both on frame 59,** the frame the party icons ungrayed, which is the end of the 1.0s swap cooldown. Nate mashed dash from the start and compared it with the icons only on playback, so 59 is the earliest dash the game allowed, and it started with no ungrayed frame before it.

### Doom (pressed with E)

Counted from each stage's start. Each count is at least how long the stage's animation needs. The presses were close together and may have buffered, so a stage may hold briefly between them.

| Stage | Frames | Hits                                    |
| ----- | ------ | --------------------------------------- |
| 1     | 39     | Cryo at 2, 8, 14, 20, 26; Stellar at 32 |
| 2     | 45     | Stellar at 24                           |
| 3     | 95     | Stellar at 76                           |

- Stage 1's five Cryo hits and one Stellar hit match the data (Doom 1-Hit Cryo ×5, then 1-Hit Stellar), as do stages 2 and 3, one hit each.
- Anastasya stays on field, and the teammates never come in. E is not on cooldown for any of it. Once stage 3 has finished, swaps work as usual.
- Only E was tested. Selecting a teammate is the game's other way to cast a stage.

### Claude's reads (to check in the next recording)

↻ Checked 2026-12-21: the first read was wrong (Honor's Seal steps on each Normal Attack's start; see "Measured: the Honor Seal's first run"), the second was right for Love, and the third is still open.

- **The Honor Seal is a timer that Normal Attacks shorten,** not a hit count. N3's hit likely left about 0.5s, which then ran out. From the Burst's hit, each attack's frame, and the unseal frame, one run gives one equation: 14s = elapsed time + the number of cuts × the size of a cut. A run without attacks checks the 14s. Nate agrees.
- **The cracks probably show the time left,** and the Crown's own hits may shorten her Love Seal: during To the New World the Crown adds an instance "considered Stellar-Conduct reaction DMG" every 2s, and the kit counts Stellar Glimmer damage from any nearby party member. Then her Seal would shorten itself with nobody attacking.
- **Triumph's dash cancel lands where the swap cooldown ends.** A dash doesn't wait on the swap cooldown, so the mashed dash at 59 is the cast's own cancel, and it ends on the same frame as the 1.0s cooldown. Whether that is coincidence or the game's design doesn't change the count. Danica's icons ungrayed at 74, later than 1.0s, so there the cast set both.

### Her animation speed (a community note, 2026-12-22)

A community post on 7.3 says Anastasya's animations were sped up by about 19.2% from the beta: six N3 with two E took about 10.75s on field before and about 9.5s now, and N3 with a dash about 1.29s before and 1.08s now. Every count here comes from the live game, so it already includes any such speed. The Love Seal's timings are unaffected, since she is off field for all of them. ⚠️ When gcsim adds her, check whether its frames predate the change (Claude's read).

### Doom by swap (⚓ Nate 2026-12-20: talked about later, once the counts are settled)

Nate's view: players will press E three times rather than select three teammates, so the planner models E, and her kit can note the swap option. The open point: in game, selecting a teammate in the window casts a stage instead of swapping, so a swap written there can't be drawn as an ordinary swap.

### Measured: Love's length (Nate, trial, 2026-12-21)

Burst, swap to Qiqi, stand still. Nate read the times in seconds from the player, because the spans are long; frames are those × 60. A time read this way can be off by a few hundredths of a second, so where a reading turns on a few hundredths, it gets a frame count instead (Nate, 2026-12-21). All counts start from the swap-out. The Crown's hits don't freeze anyone (Anastasya is off field), so there is no hitlag to take out.

| Run                                       | First cracks | Second cracks | Shatter        | Crown starts to fade |
| ----------------------------------------- | ------------ | ------------- | -------------- | -------------------- |
| A: the Crown in range, hitting every time | 3.50s (210f) | 10.57s (634f) | 14.43s (866f)  | 40.92s               |
| B: the Crown out of range after two trios | 3.50s (210f) | 13.34s (800f) | 18.28s (1097f) | 40.51s               |

- Stage lengths: A 3.50, 7.07, 3.86s; B 3.50, 9.84, 4.94s.
- **The Crown's hits** (Nate, from the glow): while the Burst lasts they come in trios, a Cryo hit and then two direct Stellar hits. Each Cryo hit also triggers Stellar-Conduct, because the slime is Electro. Counted from the Cryo hit, the Stellar hits land on frames 6 and 20, every trio (Nate counted it more than once). A trio starts every 2.04s on average (about 122 frames).
- **The three hits are three kit lines** (lunaris 7.3.0): the Crown's own two instances, the second made Stellar Glimmer damage by Radiance: Stellar Glimmer, and during To the New World "1 additional instance of AoE Cryo DMG that is considered Stellar-Conduct reaction DMG". So the frame-20 hit is the Burst's, and with the Burst over each Crown attack is a Cryo hit and one Stellar hit.
- **Run A's hits** (seconds from the swap-out): the Cryo hits fell at 0.06, 2.09, 4.14, 6.17, 8.23, 10.24, 12.30, and 14.35s. The seal shattered at 14.43s, between the eighth Cryo hit and its first Stellar hit. The second cracks came one frame before a frame-20 hit.
- **Run B's hits:** two trios, with Cryo hits at 0.08 and 2.10s, both in stage 1. So stage 1 took the same six hits in both runs, and stages 2 and 3 took none in run B.

Hits before each crack, by kind (C the Cryo hit, S1 the frame-6 Stellar hit, S2 the frame-20 Stellar hit):

| Run and point    | Time   | C   | S1  | S2  |
| ---------------- | ------ | --- | --- | --- |
| A, first cracks  | 3.50s  | 2   | 2   | 2   |
| A, second cracks | 10.57s | 6   | 6   | 5   |
| A, shatter       | 14.43s | 8   | 7   | 7   |
| B, every point   |        | 2   | 2   | 2   |

- ↻ **Superseded by run C, below:** which of the Crown's hits carry the cut is open again, and this reading now fits worst. As written before run C: **the Crown's own two hits shorten the Love Seal, about 0.35s (21 frames) each, and the Burst's added hit does not (Nate's idea).** Treat the Seal as one timer with the cracks at fixed points on it. A crack's time plus its cuts × the cut must then match between the runs. Counting C and S1: at the second cracks, 10.57s + 12 cuts = 13.34s + 4 cuts, so a cut is 0.346s; at the shatter, 14.43s + 15 cuts = 18.28s + 4 cuts, so a cut is 0.350s. These agree closely. The other readings agree less well: S1 and S2 give 0.396s and 0.385s, every hit gives 0.252s and 0.241s, and C and S2 give 0.396s and 0.350s. If each time is good to a few hundredths, only C and S2 is ruled out outright; the other two are less likely, not excluded. A run with a different mix of hits decides it.
- ↻ An earlier version of this entry read the cut as the two Stellar hits. It miscounted the hits by stage, assuming whole trios at the second cracks, and the miscount happened to match Nate's reading. It also said stage 1 ignores the hits, which was wrong: both runs took the same hits there (Nate's point).
- **The cracks show the time left,** which bears out Claude's first read. With no hits, the Seal would run about 19.7s: first cracks at about 4.90s, second at about 14.74s, shatter at about 19.68s, so the cracks fall a quarter and three quarters of the way.
- **The kit gives the Seal 20s:** "The initial Sealing duration matches the duration of the corresponding Elemental Burst", and To the New World lasts 20s. The 0.32s (about 19 frames) between 20s and 19.68s suggests the Seal starts that much before Qiqi appears, at the swap's input or Anastasya leaving. Tonight's run without hits tests it: a shatter about 19.68s after Qiqi appears fits.
- **The Burst's added hit outlives the shatter (Nate, run A).** Full trios went on at 16.38 and 18.42s after the swap-out, then pairs only from 20.46s until the Crown faded, so the Burst ended between 18.75 and 20.79s. The Burst and the Seal both start at 20s, but only the Seal is cut: run A's cuts before the shatter add up to about 5.1–5.3s under every reading still standing, so the uncut Seal would have ended at about 19.6–19.7s, inside that window (Claude's read).

**The casts before the swap** (Nate; seconds on the recording, run A then run B):

| Moment                        | Run A | Run B |
| ----------------------------- | ----- | ----- |
| E pressed: the stance changes | 3.44  | 34.70 |
| The Crown appears             | 3.71  | 35.00 |
| The Burst starts              | 4.07  | 35.29 |
| The Burst hits                | 5.75  | –     |
| Swap to Qiqi                  | 6.02  | 37.27 |
| The Crown starts to fade      | 46.94 | 77.78 |

- In run A the E's hit landed with the Crown's appearance, 16 frames after the stance change (18 in run B, out of range). The Burst hit 101 frames after it started. Neither count was mashed, so neither is a cancel.
- ⚠️ **The Crown lasted about 3s longer than the kit says.** The kit gives the Crown 20s, paused during To the New World's 20s, so from appearing to ending it should take about 40s. It took 43.23s in run A and 42.78s in run B. The fade's start is also 0.38–0.45s apart between the runs whichever moment it is counted from (the E, the Crown, the Burst, or the swap), so it isn't fixed to any of them. The fade may be a soft cue, so tonight's run notes both the fade's start and the Crown's last frame.
- **To confirm:** a run with no Crown hits at all, expected to crack at about 4.90s and 14.74s and shatter at about 19.68s, noting the E, the Burst, the Crown's fade, and its last frame too.

#### Run C: a blind test with Qiqi's Herald of Frost (Nate, trial, 2026-12-21)

Read in DaVinci Resolve, which gives each frame's timecode (`hh:mm:ss:ff`, 60 frames a second), so these are exact frames. From here on every result comes in that form. Qiqi's E first, then Anastasya's E and Burst, then a swap to Yae Miko. Nate sent the hits first and kept the crack times back, so the readings below predict them blind.

- Anastasya's E starts at 33:03 and hits at 33:19 (16 frames, as in run A). The Burst starts at 36:26 and hits at 38:10 (104 frames). The swap to Yae is 38:18.
- Two Crown hits fell during the Burst's animation, hidden by it; Nate's best guess is 37:40 (Cryo) and 37:46 (Stellar). There is no third hit, as there shouldn't be: the Burst hadn't landed.
- The Crown's trios after the swap, by their Cryo hit: 39:42, 41:44, 43:48, 45:51, 47:54, 49:56, 51:58, every 122 to 124 frames. The Stellar hits came 6 and 20 frames after the Cryo, with two exceptions Nate rechecked. The first trio's third hit, first listed at 39:56, was a Herald hit; the third hit is likely 40:02, hard to see on a slime already glowing from the Herald. The fifth trio's hits really are at 47:54, 47:59, and 48:13 (5 and 19 frames), but its Cryo glow went from nothing to strong where others start fainter, so the hit is likely 47:53 with the glow falling just past a frame's edge (Nate's guess).
- Qiqi's Herald hits (Cryo, which triggers Stellar-Conduct on the Electro slime): 38:15 (3 frames before the swap), 38:55, 39:56, 40:03, 42:04 (on or a frame beside the second trio's third hit), 45:29, and 46:30. The Herald expired at 47:52.
- The Burst's hit (38:10) and the Herald's first hit (38:15) land before the swap but after the 19 frames before it where the Seal may start. If the Seal starts there and they count, each prediction below comes about 21 frames sooner.

**Claude's predictions, before the crack times** (each reading fitted on runs A and B, counted from the swap, assuming Yae stood still; each is good to a few frames):

| Reading                          | Cut    | First cracks | Second cracks | Shatter |
| -------------------------------- | ------ | ------------ | ------------- | ------- |
| The Crown's Cryo and 1st Stellar | 0.349s | 41:50        | 49:34         | 53:06   |
| The same, plus Qiqi's hits       | 0.349s | 41:44        | 47:59         | 51:58   |
| The Crown's two Stellar hits     | 0.389s | 42:04        | 49:18         | 52:43   |
| Every Crown hit                  | 0.244s | 42:03        | 49:25         | 52:57   |
| Every hit, Qiqi's too            | 0.244s | 41:49        | 48:13         | 52:04   |

- A prediction that lands on a hit's frame means that hit's cut tips the Seal over, so a crack appearing on a hit's frame would itself show that hits cut the Seal.
- The main question this run answers is whether a teammate's hits count, as the kit says they should ("Stellar Glimmer reaction DMG dealt by any nearby party member"). Second, which of the Crown's own hits count.

**The answer** (Nate): first cracks 42:03, second cracks 49:32, shatter 53:08.

| Reading (as predicted, blind)    | First cracks | Second cracks | Shatter  |
| -------------------------------- | ------------ | ------------- | -------- |
| The Crown's Cryo and 1st Stellar | 13 early     | 2 late        | 2 early  |
| The same, plus Qiqi's hits       | 19 early     | 93 early      | 70 early |
| The Crown's two Stellar hits     | 1 late       | 14 early      | 25 early |
| Every Crown hit                  | exact        | 7 early       | 11 early |
| Every hit, Qiqi's too            | 14 early     | 79 early      | 64 early |

No reading predicted all three, so the blind test settles one question and reopens another.

- **Qiqi's Herald hits do not cut the Love Seal.** Both readings that count them miss by more than a second, and refitting can't rescue them (38 frames off at best). The kit says "Stellar Glimmer reaction DMG dealt by any nearby party member" cuts it, and the Herald's Cryo triggers Stellar-Conduct on the Electro slime. So either only damage the game counts as Stellar Glimmer (the Crown's converted and added instances) cuts it and a triggered reaction doesn't, or only Anastasya's own hits do. The Herald's hits do trigger Stellar-Conduct: its text and damage number show beside each Cryo hit, separate from it, just as with the Crown's Cryo hit (Nate).
- **Each Crown trio cuts about 0.69–0.70s (about 42 frames).** Every Crown-only reading agrees on this; they differ only in how the cut is spread across the trio's 20 frames.
- **Which hits in the trio carry it is open again.** Refitted on all three runs (Claude, after the answer, so no longer blind), every Crown hit at 0.230s (14 frames) fits all nine cracks within a frame, the two Stellar hits at 0.348s within two frames, and the Cryo and 1st Stellar hits at 0.320s only within eight. Runs A and B were read in seconds, good to a frame or two, so the first two can't be told apart yet. The Stellar-hits reading matches the Herald result in one rule: only damage counted as Stellar Glimmer cuts.
- **The uncut Seal, refitted:** first cracks about 4.89s, second about 14.72s, shatter about 19.67s after the swap, a quarter and three quarters of the way.
- **Nate's bet: only direct Stellar Glimmer damage cuts the Love Seal,** meaning damage the game counts as Stellar Glimmer (the Crown's two Stellar hits), not a reaction a Cryo hit triggers. The next run tests it with a teammate's direct Stellar hits, from Odette's E: under the bet they cut, and under "every Crown hit" they don't.
- For the planner, the two standing readings differ by at most a few frames over a whole Seal, because the Crown's hits always come as whole trios while the Burst lasts.

#### Run D: a blind test with Odette's E (Nate, trial, 2026-12-22)

Timecodes in Resolve, `01:00:ss:ff` (shown as `ss:ff`). Anastasya's E, her Burst near the slime, a swap to Odette, and two presses of Odette's E. Nate sent the hits first and held back the cracks, the shatter, and the portrait frame.

- **Casts:** Anastasya's E starts 12:09 and hits 12:25 (16 frames, as in runs A and C). The Burst starts 12:55 and hits 14:37 (102 frames, as in run A). The swap is 14:53.
- **The Crown's trios** (Cryo, Stellar, Stellar): 14:48, 14:53, 15:06 (the Stellar hit on the swap frame) · 16:49, 16:55, 17:07 · 18:52, 18:58, 19:12 · and every 122 or 123 frames after, through 29:04, 29:10, 29:24. The first two trios' last hit is 18 frames after their Cryo hit, not 20.
- **One Crown Stellar hit at 18:03**, off the trios' cadence, on the same frame as Odette's first Dance Double hit.
- **Odette's direct Stellar hits:** her second E's nuke at 17:07, then the Dance Double at 18:03, 19:54, 22:01, 23:50, 25:56, 27:47, and on. Her Cryo hits (15:48, 16:16, 16:25, 16:33, and each Dance Double's) trigger Stellar-Conduct, which run C showed doesn't cut.
- **Mashing (Nate mashed E into Burst into swap):** E to Burst took 46 frames, against 37 in run A and 36 in run B, so it was not the earliest. Burst to swap took 118, against 117 in run A, 118 in run B, and 112 in run C, so the earliest is 112 or less.

**Claude's predictions, before the answer.** Each reading is refitted on runs A, B, and C, where both standing readings fit all nine cracks within a frame. Hits are counted from the swap frame on, and the hit at 18:03 is taken as Odette's, not the Crown's.

| Reading                                        | Cut    | First cracks | Second cracks | Shatter |
| ---------------------------------------------- | ------ | ------------ | ------------- | ------- |
| Every Crown hit                                | 13.7 f | 18:37        | 25:41         | 29:24   |
| The Crown's two Stellar hits                   | 20.7 f | 18:23        | 25:26         | 29:21   |
| Crown's Stellar hits and Odette's (Nate's bet) | 20.7 f | 18:02        | 24:24         | 27:37   |
| Every Crown hit and Odette's Stellar hits      | 13.7 f | 18:09        | 25:00         | 28:21   |

- If the Stellar hit on the swap frame (14:53) doesn't count, the first two readings come later: 18:50, 25:55, 29:29, and 18:43, 25:47, 29:24.
- If 18:03 is a Crown hit, the first two come sooner: 18:23, 25:27, 29:16, and 18:03, 25:19, 29:10.
- The Crown's Cryo and first Stellar hits, the reading that fit runs A to C only within eight frames, gives 18:49, 25:53, 29:31.

**The answer** (Nate): first cracks 18:22, second cracks 24:53, shatter 27:46, the portrait frame gone 40:43, and the Crown's fade begins 56:00.

| Reading (as predicted, blind)                  | First cracks | Second cracks | Shatter |
| ---------------------------------------------- | ------------ | ------------- | ------- |
| Every Crown hit                                | 15 late      | 48 late       | 98 late |
| The Crown's two Stellar hits                   | 1 late       | 33 late       | 95 late |
| Crown's Stellar hits and Odette's (Nate's bet) | 20 early     | 29 early      | 9 early |
| Every Crown hit and Odette's Stellar hits      | 13 early     | 7 late        | 35 late |

No reading predicted all three.

- **Odette's hits cut the Love Seal,** so a teammate's damage can. The Crown-only readings shatter about 1.6s late.
- **Her first two Stellar hits didn't cut.** The first cracks fit the Crown's Stellar hits alone (one frame off), with no room for a cut from her nuke (17:07) or her first Dance Double hit (18:03).
- **Her later Dance Double hits fit** (Claude, after the answer, so no longer blind). The Crown's Stellar hits at 20.7 frames, plus each of Odette's Dance Double hits from the second one on (19:54) at about 24 frames, predict 18:23, 24:54, and 27:47: each a frame from the answer. The shatter lands on her Dance Double's hit at 27:47, as Nate saw. The cut is fitted to two cracks, so it is a lead, not a measurement. At the Crown's own 20.7 frames, the same hits give 25:05 and 27:58, 12 frames late.
- ↻ **Not the damage type:** all three of Odette's hits (17:07, 18:03, 19:54) were direct Stellar damage (Nate), so a rule of only Stellar Glimmer cutting doesn't explain the first two.
- **Nate's idea: a teammate's direct Stellar hits cut only after the first cracks.** In this run it picks the same hits as the fit above, because her first Stellar hit after 18:22 is 19:54, so it fits as well. Stage 1 can't simply ignore every cut, because the Crown's hits cut there: runs A and B cracked at 210 frames with six hits, and run C at 225 with five. Still open: why a teammate's cut (about 24 frames) would be larger than the Crown's (20.7). The test is Odette's E held back until after the first cracks. Under Nate's idea her nuke and first Dance Double hit then cut. If they still don't, it's something about her first two hits.
- **The portrait frame went 25.83s after the swap,** against 25.70s in run A and 25.30s in run B. **The Crown's fade began 41.12s after the swap,** against 40.92s and 40.51s. So both moved later together again, by about the same amount, here 0.53s and 0.61s after run B. The Crown hit throughout runs A and D and only briefly in run B, which keeps the hitlag reading in play.

#### Run E: no hits at all (Nate, trial, 2026-12-22)

Anastasya's E starts 04:55, the Burst starts 05:35, and the swap to Qiqi is 07:30, at the domain's far edge, so nothing hit. The portrait frame went 32:38, and the Crown's fade began 47:52.

- **Mashing:** E to Burst took 40 frames (36 in run B) and Burst to swap 115 (112 in run C), so neither was the earliest.
- **The portrait frame went 25.13s after the swap, and the Crown's fade began 40.37s after it,** the earliest of all four runs (run B 25.30s and 40.51s, run A 25.70s and 40.92s, run D 25.83s and 41.12s). The more the Crown hit, the later both came: none here, two trios in run B, and the whole Burst in runs A and D. This supports the reading that her timers stretch with her hits' hitlag (Claude's read).

**Claude's predictions, before the answer.** Both standing readings put the uncut points at the same frames after the swap (291.5–292, 880–881, and 1177–1178), so with no hits they agree: **first cracks 12:22, second cracks 22:11, shatter 27:08,** each good to a frame or two. The shatter is 19.63s after the swap, so if the Seal is the kit's 20s, it starts 22 frames before the swap's cue.

- If hits stretch the Seal's clock as they seem to stretch the portrait frame and the Crown, then runs A to C were stretched by their hits, and an uncut Seal comes sooner than this, by up to about 10 frames at each crack (run B's stretch against this run: 0.17s on the portrait frame).

**The answer** (Nate): first cracks 12:27, second cracks 22:20, shatter 27:16. That's 297, 890, and 1186 frames after the swap: 5, 9, and 8 frames later than predicted, so hits don't stretch the Seal.

- ↻ **Disproved by run F, below:** the Seal lasts what is left of the Burst when she leaves (Claude's read, after the answer). The Burst's hit would land about 102 frames after its start (runs A and D), at 07:17, 13 frames before the swap. Twenty seconds from that hit is 1187 frames after the swap, and the shatter came at 1186. The kit says as much: "The initial Sealing duration matches the duration of the corresponding Elemental Burst".
- **The cracks sit at a quarter and three quarters of that length:** 1187 ÷ 4 = 296.75 and × 3 = 890.25, against 297 and 890.
- **The earlier fit was a fixed length from the swap,** so it averaged runs whose Bursts hit 8 to 16 frames before their swaps. That is why the prediction was a little early.
- **Refitted on this rule** (Claude, after the answer): each run's Seal is 1200 frames less the frames from the Burst's hit to the swap, with cracks at a quarter and three quarters. One number is fitted, the cut, where the earlier fit had four. The Crown's two Stellar hits at 21.7 frames each fit all twelve cracks of runs A, B, C, and E within 3 frames. Every Crown hit at 14.5 frames fits as well, so this run doesn't separate those two.
- **The Odette run separates them.** Counting her Dance Double hits from 19:54 on, the Stellar-hits reading fits its three cracks within 1 frame with her cut at 23.4 frames, and within 6 at the Crown's own 21.7. The every-Crown-hit reading misses by 15 frames whichever of her hits count. So the reading that fits everything so far: the Crown's two Stellar hits and a teammate's direct Stellar hits each cut about 22 frames, and the teammate's hits before the first cracks don't count. Nate's idea of the first cracks as the switch still needs the held-back Odette run.
- **Runs B and E are the only runs whose Burst hit is assumed** (102 frames after the start), since neither hit the enemy.
- **The portrait frame and the Crown's fade still move with hits** (above), so those two run on a different clock from the Seal.

#### Run F: a late swap, about 6s after the Burst's press (Nate, trial, 2026-12-22)

Anastasya's E starts 04:37 and hits 04:53. The Burst starts 05:18 and hits 07:00 (102 frames; Nate's "likely", as for every hit hard to see). She stays on field, and the swap to Qiqi is 10:33, 213 frames after the Burst's hit.

- **The Crown's trios** (Cryo, Stellar 6 frames later, Stellar 20 frames later): 07:14 and 09:17 while she is on field, then 11:19, 13:21, 15:24, 17:26, 19:28, 21:31, 23:33, and 25:35. From 27:38 they come as pairs.
- **The Burst lasts 20s from its hit, not from the swap.** Its last trio is 25:35 and its first pair 27:38, so it ended between 25:55 and 27:58. Twenty seconds from the hit is 27:00, inside that window; twenty seconds from the swap would be 30:33.
- **The Crown's fade began 48:04** (it was gone by 48:40, its particles fading slowly). That is 43.18s after the E's hit, as the Crown appears, against 43.23s in run A, 42.78s in run B, and 43.58s in the Odette run.

**Claude's predictions, before the answer.** The Seal lasts 1200 − 213 = 987 frames from the swap, with cracks at a quarter and three quarters on an uncut clock (14:40, 22:54, and 27:00 with no hits). Hits before the swap don't count.

| Reading                               | Cut    | First cracks | Second cracks | Shatter |
| ------------------------------------- | ------ | ------------ | ------------- | ------- |
| The Crown's two Stellar hits          | 21.7 f | 13:35        | 19:38         | 22:40   |
| Every Crown hit (still standing here) | 14.5 f | 13:28        | 19:34         | 22:39   |

- **The portrait frame:** it went 25.35s after the Burst's hit with no hits (run E), 25.57s in run B, 25.97s in run A, and 26.10s in the Odette run, so it runs from the Burst's hit and comes later the more the Crown hits. With the Crown hitting throughout, as in runs A and D: **gone between 32:58 and 33:06.** If instead it counts from the swap, as the Seal does, it goes about 3.5s later.

**The answer** (Nate): first cracks 14:03, second cracks 21:36, shatter 25:14, and the portrait frame gone 32:50.

- **The Seal is not shortened by a late swap,** so the rule from run E is wrong: 28, 118, and 154 frames late. From the swap the cracks came at 210, 663, and 881 frames, as long as runs A and B, whose swaps came right after the Burst. In run E the swap was only 13 frames after the Burst's hit, so the two rules predicted nearly the same thing, and run E couldn't tell them apart.
- **The Seal runs a fixed length from the swap (Claude's read, after the answer).** Pin the uncut points to run E's 297, 890, and 1186 frames after the swap (1186 is 20s starting 14 frames before the swap's cue) and fit only the cut. The Crown's two Stellar hits at 21.5 frames fit all twelve cracks of runs A, B, C, and F within 5 frames, and every Crown hit at 14.3 frames does too. The kit's "the initial Sealing duration matches the duration of the corresponding Elemental Burst" means the Burst's full 20s.
- **The Odette run still favors the Stellar hits.** With her Dance Double hits from 19:54 on at 24.4 frames, the Stellar reading fits its three cracks within 2 frames; every Crown hit misses by 17 whichever of her hits count. A teammate's cut is still larger than the Crown's (24.4 against 21.5), on one run.
- **The portrait frame went 25.83s after the Burst's hit,** 8 to 16 frames before the prediction, and 22.28s after the swap. So Triumph's window does run from the Burst, not from the swap or the shatter (7.60s after it here).
- The Seal outlived nothing here: it shattered before the Burst ended (27:00), so what a Seal does after its Burst is over is still untested.

#### Run G: a later swap, about 6s after the Burst's animation (Nate, trial, 2026-12-22)

Anastasya's E starts 04:22 and hits 04:36. The Burst starts 04:59 and hits 06:40 (101 frames). The swap to Qiqi is 12:03, 323 frames after the Burst's hit.

- **The Crown's trios:** 06:57, 08:59, and 11:02 while she is on field, then 13:05, 15:07, 17:10, 19:12, 21:14, 23:17, 25:19, and 27:22. From 29:24 they come as pairs. The last trio's first Stellar hit is listed at 27:22, the same frame as its Cryo hit; it is taken here as 27:28, 6 frames later as in every other trio, and its last at 27:41 is 19 frames after.
- **The Burst lasted longer than 20s from its hit.** Its last trio is 27:22 and its first pair 29:24, so it ended between 1242 and 1364 frames after its hit. In run F it ended between 1115 and 1238 (counting by each Crown attack's Cryo hit). The two overlap only if the readings are a few frames off, near 1240 frames, about 20.7s. Anastasya stayed on field longer here, with one more trio hitting while she was there, which fits the reading that her timers stretch with hitlag (Claude's read).
- **The Crown's fade began 47:56** (gone by 48:31), 43.33s after the E's hit.

**Claude's predictions, before the answer.** The Seal's uncut points are run E's 297, 890, and 1186 frames after the swap (17:00, 26:53, and 31:49 with no hits). Hits after the swap cut, pairs included once the Burst ends.

| Reading                      | Cut    | First cracks | Second cracks | Shatter |
| ---------------------------- | ------ | ------------ | ------------- | ------- |
| The Crown's two Stellar hits | 21.5 f | 15:34        | 23:18         | 26:48   |
| Every Crown hit              | 14.3 f | 15:35        | 23:17         | 26:49   |

- Both shatter before the Burst ends, so this run still can't show a Seal outliving its Burst.
- **The portrait frame:** from the Burst's hit, 25.83s to 26.10s in the runs where the Crown hit throughout, so **gone between 32:30 and 32:46.**

**The answer** (Nate): first cracks 15:33, second cracks 23:15, shatter 26:44, and the portrait frame gone 32:43.

- **The fixed Seal holds, blind:** 1 or 2, 2 or 3, and 4 or 5 frames early, for both readings. From the swap the cracks came at 210, 672, and 881 frames, the same as run F's 210, 663, and 881 though she stayed on field 1.8s longer.
- **The portrait frame went inside the predicted window,** 26.05s after the Burst's hit.
- **Refitted on runs A, B, C, F, and G** (after the answer), both readings still fit every crack within 5 frames: the Crown's two Stellar hits at 21.5 frames, and every Crown hit at 14.3. The shatters of runs B, F, and G come 4 to 5 frames before both readings, perhaps a few frames of the Seal's ending that run E's shatter includes. A few frames changes nothing the planner draws, so it stops there.

#### Run H: Odette's E after the first cracks, blind (Nate, trial, 2026-12-22)

Anastasya's E starts 05:19 and hits 05:35. The Burst starts 06:05 and hits 07:47 (102 frames). The swap to Odette is 08:05, 18 frames after the Burst's hit. Odette's first E starts 15:29, a few seconds after the first cracks were due, and her second E starts 16:20.

- **The Crown's trios:** 07:56 (its last hit, 08:16, after the swap), then 09:58, 12:01, 14:04, 16:06, 18:09, 20:11, 22:13, 24:15, 26:18, and 28:20. From 30:23 they come as pairs.
- **Odette's direct Stellar hits:** the nuke at 17:22, then the Dance Double at 18:08, 19:58, 22:04, 23:54, 26:00, 27:49, and 29:56. Her Cryo hits are 15:52, 16:30, 16:40, 16:48, and each Dance Double's.
- **The Burst ended between 1233 and 1356 frames after its hit,** by the Crown's last trio and first pair: inside run G's range, and overlapping run F's at 1233 to 1238.
- **The Crown's fade began 49:13** (gone by 49:48), 43.63s after the E's hit.

**Claude's predictions, before the answer.** The fixed Seal: 297, 890, and 1186 frames after the swap on an uncut clock (13:02, 22:55, and 27:51 with no hits).

| Reading                                                                                      | First cracks | Second cracks | Shatter |
| -------------------------------------------------------------------------------------------- | ------------ | ------------- | ------- |
| Crown's Stellar hits, and all of Odette's Stellar hits after the first cracks (Nate's idea)  | 11:58        | 18:28         | 22:04   |
| The same, Odette's cut at 24.4 frames (fitted on run D)                                      | 11:58        | 18:28         | 21:59   |
| Crown's Stellar hits, and Odette's from her third Stellar hit on (her first two never count) | 11:58        | 18:59         | 22:19   |
| Crown's Stellar hits alone                                                                   | 11:58        | 18:59         | 22:33   |
| Every Crown hit, and all of Odette's Stellar hits                                            | 12:01        | 18:38         | 22:13   |
| Every Crown hit, and Odette's from her third on                                              | 12:01        | 19:07         | 22:23   |

- **The second cracks decide Nate's idea:** her nuke (17:22) and first Dance Double hit (18:08) fall before them. If those count, the second cracks come at about 18:28; if they never count, at about 18:59.

**The answer** (Nate): first cracks 11:56, second cracks 18:27, shatter 21:56, and the portrait frame gone 34:00.

- **Nate's idea holds: a teammate's direct Stellar hits cut the Love Seal once it has cracked.** The second cracks came 1 frame before his reading's prediction, and 32 frames before the reading where her first two hits never count. Her nuke and first Dance Double hit cut here, after the first cracks, where in run D, before them, they didn't. A fixed time between about 3.2 and 5.0s after the swap would also fit both runs; the first cracks are the simpler reading.
- **Odette's cut is about 25 frames,** fitted on this run's shatter (25 to 25.5) after the answer, against 24.4 in run D. The Crown's Stellar hits cut 21.5. Whether the difference is real or a sign the Crown's share is spread differently across its hits is still open; for the planner it is a few frames over a Seal.
- **The portrait frame went 26.22s after the Burst's hit,** the latest of any run. The two Odette runs, with the most hits, are the two latest.
- **Anastasya's party card fills while she is sealed (Nate's find).** A glow spreads leftward across her card from the swap, through the first cracks and on, building gradually and jumping slightly at hits. It is likely the Seal's own clock on screen, as the steps of the teammates' frame are for Honor, and it agrees with the model above: time advances it, and cuts jump it. Its edge is hazy and eases as it moves, so it can't be read to the frame, and the cracks remain the counts. It can't separate the first cracks from a fixed time either, since both readings agree on every hit so far.
- **The fill settles which hits cut (Nate, frame by frame, zoomed in):** each of the Crown's Stellar hits jumps it and its Cryo hit doesn't. A Cryo cut too small to see against the fill's own movement isn't ruled out, but Odette's three Cryo hits in quick succession showed no faster growth, and Nate bets against it. Odette's Stellar hits jumped it after the first cracks, and no jump was seen before them. So the reading the engine round takes: **the Crown's two Stellar hits cut about 21.5 frames each from the swap, a teammate's direct Stellar hits about 25 frames each once the Seal has cracked, and Cryo hits and the reactions they trigger don't cut.**
- **The Love Seal's counts stop here (⚓ Nate, 2026-12-22):** enough for the engine round to model it.

### Measured: the Honor Seal's first run, in exact frames (Nate, trial, 2026-12-21)

The run under "The Seal" above, re-read in Resolve. Counts are from the Burst's hit. The Normal Attacks were pressed after short pauses, not mashed (Nate), so each starts when it was pressed, not at the previous one's earliest cancel.

| Moment                | Timecode       | From the Burst's hit |
| --------------------- | -------------- | -------------------- |
| The Burst starts      | 01:00:11:56    | −108 frames          |
| The Burst hits        | 01:00:13:44–45 | 0                    |
| First cracks          | 01:00:19:11    | 5.45s (327 frames)   |
| N1 hits (Cryo)        | 01:00:19:17    | 333 frames           |
| N2 hits (Cryo)        | 01:00:19:59    | 375 frames           |
| N2 hits (Stellar)     | 01:00:20:14    | 390 frames           |
| N3 hits (Stellar)     | 01:00:21:13    | 449 frames           |
| Second cracks         | 01:00:21:45    | 481 frames           |
| Shatter               | 01:00:21:48    | 484 frames           |
| N4 hits (Cryo)        | 01:00:21:59    | 495 frames           |
| N4 hits (Cryo)        | 01:00:22:14    | 510 frames           |
| N4 hits (Stellar)     | 01:00:22:22    | 518 frames           |
| The Honor stance ends | 01:00:39:30    |                      |

- ⚠️ The Burst hit 108–109 frames after it started, where the earlier count had 115. The two likely start from different cues.
- N1's hit is Cryo and every later Normal Attack ends in a Stellar hit. The kit makes each Normal Attack's last hit Stellar Glimmer damage under Radiance: Stellar Glimmer, which needs a Polestar Field; N1's Cryo hit on the Electro slime likely made the field (Claude's read).
- **A quarter of 14s doesn't fit.** With no attack before them, first cracks at a quarter of 14s would have come by time alone at 3.5s, and they came at 5.45s. So Honor's Seal is longer than 14s, its cracks sit elsewhere, or it starts later than the Burst's hit.
- **Each Normal Attack advances the Honor Seal as it starts, not as it hits** (Claude's read, confirmed by Nate's frames). The attacks started at 19:10, 19:54, 20:55, and 21:44. The teammates' portraits carry a frame that builds from right to left in steps, beside the cracks, and every step landed on an attack's start or one frame after:

  | Attack starts | What changed                                                  | Frame of the change |
  | ------------- | ------------------------------------------------------------- | ------------------- |
  | N1, 19:10     | First cracks                                                  | 19:11               |
  | N2, 19:54     | The portrait frame grows one step                             | 19:54               |
  | N3, 20:55     | It grows one step more                                        | 20:56               |
  | N4, 21:44     | The second cracks, and a frame around the whole screen (full) | 21:45               |
  | –             | Shatter                                                       | 21:48               |

  No hit made a change, and N1 counted although its hit was Cryo, so for Honor the Stellar question doesn't arise. This matches the kit, "by using Normal Attacks". The shatter's 3 frames after the full frame are its animation.

- **Without attacks, the Seal expires with no shatter, and Doom is never offered** (Nate's memory of an earlier run, to confirm). So time runs the Seal out, but only the four attacks unseal it and open Doom.
- **Four attacks unsealed the team, one step each.** Time alone made no visible step in the 5.43s before N1. So either the steps count attacks while the Seal's own 14s runs separately, or each step is longer than 5.43s of time and an attack cuts one whole step. A run with no attacks decides it: a shatter at 14s from the Burst's hit, with or without steps on the way.
- From N2's start, a small round badge with a "1" shows under each teammate's portrait, and beside Anastasya's HP bar, and it stays after the shatter. It is most likely the Polestar stack count (Nate, 2026-12-23), not part of her kit.
- **Sealing stops only the swap (Nate).** A sealed teammate's off-field effects, such as Yae's turrets or Qiqi's Herald, keep running.

### Measured: Triumph's window, and Triumph ending the Burst (Nate, trial, 2026-12-21)

- **Triumph seems to end the Burst early (Claude's read).** In run C the last full trio was 51:58, 52:04, 52:18. Nate triggered Triumph at 53:55, 47 frames after the shatter (53:08), and every Crown attack after it came as a pair. The next trio was due about 54:00, five frames after Triumph, while the Burst's 20s, counted from its hit or the swap, should have lasted to about 58:10–58:18. So the Burst's added hit stopped about 4s early, at Triumph. Doom's stage 3 does the same for Honor by the kit ("ending the temporary freeze on Blessed's duration"); Triumph's own text doesn't say so. If Triumph ends To the New World, it also restarts the Crown's paused timer. Nothing on screen shows the Burst's own duration (Nate), so the Crown's third hit is its only tell, good to the Crown's 2.04s cadence.
- **The portrait frame (the Triumph window) gone, against the shatter:** run A, shatter 20:27, frame gone 31:43, 11.27s later (676 frames). Run B, shatter 01:01:55:33, frame gone 01:02:02:34 (confirmed by Nate), 7.02s later (421 frames). The window does not run a fixed time from the shatter.
- **Against the casts, it lines up:** the frame went 25.70s after the swap in run A and 25.30s in run B. That is about 5.3–5.7s after the Burst's 20s ran out, whenever the Seal shattered. So the window seems to close at a fixed time after the Burst ends, not after the Seal does (Claude's read).
- ⚠️ **Run A runs about 0.4s later than run B, twice.** The frame went 0.40s later in run A, counted from the swap, and the Crown's fade 0.41s later. Counted from the E, the Crown, or the Burst instead, both still differ by about 0.4s. Something in run A delays both by the same amount. Two candidates: one of the two runs' early timestamps (read in QuickTime) is off by about 0.4s, or Anastasya's own timers stretch with her hits' hitlag (only run A's Burst and Crown hit the enemy).
- **Run A's casts, re-read in Resolve** (Nate): E 00:03:26, the E's hit 00:03:42 (16 frames), the Burst 00:04:03, its hit 00:05:45 (102 frames), the swap 00:06:00. These match the QuickTime readings within 0.02s; the swap is 0.02s earlier than read, which moves run A's counts from the swap about a frame later and changes no reading. So run A's casts are not the 0.4s.
- **Run B's casts, re-read in Resolve** (Nate): E 01:01:34:42, the Burst 01:01:35:18, the swap 01:01:37:16, neither cast in range. These match too, within 0.01s. So the 0.4s is real: from the E, the Burst, or the swap, run A's portrait frame went about 25 frames later than run B's. The hitlag reading stays open; only run A's hits landed (the E, the Burst, and about 30 more Crown hits). For the planner it is a 0.4s question on a window of about 25s, so it waits behind the rest.

### Measured: Triumph early in the Burst (Nate, trial, 2026-12-22)

Timecodes `01:00:ss:ff`. Anastasya's E starts 05:15 and hits 05:31. The Burst starts 05:51 and hits 07:33 (102 frames). The swap to Qiqi is 07:43. The Crown's attacks are each given by their Cryo hit, as trio or pair.

- **Trios:** 07:53, 09:55, 11:58, 14:00, 16:02, 18:05, 20:07, and 22:10, every 122 or 123 frames.
- **Triumph:** Qiqi disappears 22:21, Anastasya appears 22:47 (26 frames later), and Triumph's Stellar hit lands 22:49.
- **Pairs from the next attack on:** 24:15, then every 120 or 121 frames through 48:20 (13 pairs).
- **The Crown's fade began 48:45,** and it was gone by 49:22.

What it shows:

- **Triumph ends To the New World.** Triumph landed about 15s after the Burst's hit, and the Crown's next attack (24:15) was a pair, where the Burst would otherwise have run to about 20.7s (runs F to H). This confirms the read from run C.
- **Triumph doesn't move the Crown's end.** Its fade began 43.23s after the E's hit, where the Crown appears, within the range of runs whose Burst ran its full length (42.78 to 43.63s). If the Burst's pause on the Crown's timer had ended at Triumph, the Crown would have gone about 5s sooner. So either the pause runs the Burst's full length whatever ends it, or the Crown keeps its own clock. The Crown lasting about 3s past the kit's 40s is the same oddity as in runs A and B.
- **The Crown attacks every 2.04s during the Burst and every 2.00s after it** (122.4 frames against 120.4 on average). The two extra frames a trio takes fit the lead that hits stretch her timers (Claude's read).
- **Triumph's hit came 28 frames after Qiqi disappeared,** against 24 frames from the portraits changing in the first count. Qiqi's disappearance may be a few frames after the portraits change; Triumph's cancels (next) count from the portraits.

### Measured: Triumph's cancels (Nate, trial, 2026-12-22)

Mashed, one run each, next to the slime. Counted from the frame the party portraits change and Qiqi leaves (0):

| Into   | Anastasya appears | Triumph's hit | The action starts | Party icons ungray |
| ------ | ----------------- | ------------- | ----------------- | ------------------ |
| Burst  | 25                | hidden        | 26                | hidden             |
| Dash   | 26                | 28            | 27                | 85                 |
| Jump   | 26                | 28            | 27                | 63                 |
| Normal | 25                | 27            | 35 (unsure)       | 64                 |
| Skill  | 24                | 26            | 35                | 71                 |

- **The Burst, dash, and jump start a frame after she appears, before Triumph's hit, and the hit still lands.** So Triumph can be cancelled into any of the three at once, and its hit doesn't depend on her animation. ↻ This replaces the first count's dash at 59: it wasn't the earliest, and the read that Triumph's dash cancel ends with the swap cooldown is wrong.
- **The Normal Attack and the Skill start 8 or 9 frames after the hit.** Whether the hit freezes her can't be seen in Triumph's light. If it does, as Will to Protect's did for about 5 frames, these two come a few frames sooner with the hit missing (next recording).
- ↻ Revised by the runs away from the enemy, below. **The icons ungray at 59 to 64 frames after a jump, a Normal Attack, or nothing** (the first count's 59), the 1.0s swap cooldown, **and later after a dash (85) or a Skill (71),** which hold the swap themselves.

**Away from the enemy** (Nate, one run each, mashed, Triumph's hit missing), from the portraits changing (0):

| Into   | Anastasya appears | The action starts | Party icons ungray |
| ------ | ----------------- | ----------------- | ------------------ |
| Normal | 24                | 28                | 63                 |
| Skill  | 24                | 28                | 63                 |

- **Triumph's hit freezes her for about 7 frames.** With the hit missing, the Normal Attack and the Skill both start at 28, against 35 next to the slime. The Burst, dash, and jump started before the hit, so it never froze them.
- **The Skill doesn't hold the swap:** the icons ungray at 63 after it with the hit missing. The 71 next to the slime was most likely hitlag, Triumph's or the Skill's own hit. The dash's 85 is one run, unexplained.
- **The counts the planner takes,** from the portraits changing: Burst 26, dash and jump 27, Normal Attack and Skill 28, and the icons ungray at 63, so a frame-perfect swap at about 65.

### Measured: the Honor Seal with no attacks (Nate, trial, 2026-12-22)

Timecodes `01:00:ss:ff`, counted from the Burst's hit (0).

| Moment                                           | Timecode | From the Burst's hit |
| ------------------------------------------------ | -------- | -------------------- |
| Hold E starts                                    | 05:39    | −165                 |
| Hold E hits (Cryo)                               | 06:23    | −121                 |
| The Burst starts                                 | 06:35    | −109                 |
| The Burst hits (Stellar); the ice starts to form | 08:24    | 0                    |
| First cracks                                     | 14:19    | 355 (5.92s)          |
| The Seal and the portrait frames vanish          | 22:18    | 834 (13.90s)         |
| The Burst's cooldown ends                        | 24:36    | 972                  |
| The Honor stance ends                            | 36:54    | 1710                 |

- **The Seal expires after 14s with no attacks,** a few frames short of 840, with no second cracks, no shatter, and no Doom, as Nate remembered.
- **The teammates' portrait frames fill slowly with time**, like Anastasya's card during Love (Nate). So the steps in the first Honor run were attacks jumping a fill that time also advances.
- **The first cracks come by time alone, at 355 frames, not a quarter of the way** (a quarter of 834 is 209). In the first run they came at 327, on N1's start (326), so N1 brought them 28 frames or more sooner.
- **A reading that fits both runs (Claude's):** Honor has two clocks. The Seal lasts 14s. Separately, a fill advances with time and jumps with each Normal Attack's start: first cracks when it reaches 355 frames' worth, and second cracks, the full frame, and the shatter, which opens Doom, when it fills. Time alone doesn't fill it within the 14s, so in the first run the four attacks added at least (834 − 480) ÷ 4, about 89 frames (1.5s) each. This is Nate's idea of a shared first-stage timer, cut by the Crown's Stellar hits in Love and by Normal Attacks in Honor. Unlike Love, Honor's Seal can run out before its fill does. The cancelled-attacks run measures an attack's jump.
- **The Burst took 109 frames to hit,** as in the first Honor run (108 to 109), against 102 in Love. **Its cooldown ended 18.02s after it started.**
- **The stance ended 28.50s after the Burst's hit,** where the first run's ended 25.77s after it. The kit freezes the Blessing's duration while the teammates are sealed, so the two runs' Seals (834 frames here, 484 there) likely account for the difference. The Blessing run (next) measures it.

### Measured: the Honor Seal under N1 and dash (Nate, trial, 2026-12-22)

Only N1, each followed by a dash or nothing, so every attack is an N1. A dash a little too early cancels N1 before its hit; a little later, the dash starts before the hitmark and the hit still lands (Nate; others online report the timing as hard). Counted from the Burst's hit (0).

**Run 1:**

| N1 starts | The fill jumps     | N1 hits | Dash starts | Also                |
| --------- | ------------------ | ------- | ----------- | ------------------- |
| 240       | 241                | 247     | 246         | First cracks (241)  |
| 383       | 384                | 390     | 392         |                     |
| 541       | 542                | missed  | 546         |                     |
| 640       | none (looked full) | 647     | 647         | Second cracks (641) |
| 759       | none               | missed  | 764         |                     |

The full-screen frame and Doom came at 830, and everything was gone at 835.

**Run 2:**

| N1 starts                 | The fill jumps    | N1 hits | Dash starts | Also                       |
| ------------------------- | ----------------- | ------- | ----------- | -------------------------- |
| 175                       | 176               | 182     | 200 (late)  | First cracks by time (240) |
| 364 (away from the enemy) | 365               | none    | none        |                            |
| 497 (away)                | 498 (looked full) | none    | none        | Still first cracks         |
| 644                       | 645               | missed  | 649         | Second cracks (645)        |
| 755                       | none noted        | 762     | 761         |                            |

The full-screen frame and Doom came at 828, the seals shattered at 834, and the frames and Doom were gone at 837.

What they show:

- **An attack's start is what counts, not its hit.** The fill jumped a frame after every N1 started, whether the hit landed, missed, or had no enemy to reach. So a dash cancel's timing decides N1's damage, not the Seal.
- **Each N1 jumps the fill about 115 frames (1.9s).** In run 2 the first cracks came by time 64 frames after N1's jump, at 240, where time alone brings them at 355 (the no-attacks run): 355 − 240 = 115. Run 1's first cracks, on its first N1 at 240, fit the same 115 exactly.
- **The second cracks came on the fourth N1 in both runs** (and on N4 in the first Honor run). With 115 per N1, they sit between 989 and 1100 frames' worth of fill.
- **Both runs ended within a few frames of the 14s:** the full frame and Doom at 828 to 830, gone at 835 to 837, where the no-attacks run's Seal vanished at 834. Two readings fit, and these runs can't tell them apart, since both had five N1s:
  1. **The fill's own end** (Claude's read). Five N1s and 828 to 830 frames make about 1404 frames' worth, and the first cracks at 355 are a quarter of it, as with Love; three quarters (1053) falls inside the second cracks' range. Under this reading the full frame coming near the 14s is a coincidence of five N1s.
  2. **The Seal expiring:** a Seal that has reached its second cracks completes as its 14s run out, and Doom is offered only for those few frames.
- **Six quick N1s decide it:** under reading 1 the full frame, the shatter, and Doom come at about 714 frames, or at the sixth N1's start if later, with Doom open afterward; under reading 2, at about 830 as here.
- **The first Honor run doesn't fit N1's 115 alone.** It shattered on N4's start, at 480, after N1 to N4. Under reading 1 that needs N2 to N4 to add at least 809 frames' worth between them; under reading 2, N4 or the string ending to unseal by itself. Either way an attack's place in the string seems to matter (the string is up to five attacks).
- **No enemy is needed at all (Nate).** Before the trial's tutorial starts, with no enemy on the field, hold E, the Burst, N5, and E three times unsealed the team and cast all three stages of Doom. So hits are irrelevant to the Honor Seal and Doom, and Honor's counts can be taken with no enemy and no hitlag.

### Measured: the Honor Seal under N1 and walk, as fast as possible (Nate, trial, 2026-12-22)

No enemy on the field, so no hits. N1 then a walk, repeated until the Seal shattered, each as soon as possible. The Burst's hit is read from its animation (0).

- **N1 starts:** 32 (no jump seen), 77 (jump 78), 123, 170, 217, 263, 312, 360, and 412, each jumping the fill a frame later.
- **First cracks 116, second cracks 313** (on the seventh N1; the fill already looked full), **and the full-screen frame and the shatter together at 413,** on the ninth N1, with Doom offered. The recording stopped before Doom's window closed.

What it shows:

- **The Seal is not a count of attacks (Nate's read).** Nine N1s shattered it at 413, where five did not by 755 in the runs with dashes. Time and attacks add together.
- **The fill, refitted on this run and the two N1-and-dash runs (Claude, after the answers):** time adds a frame each frame, and each attack's start adds about 118 frames (2.0s). The first cracks come at 355 frames' worth, the second at about 1065, and the full frame and the shatter at about 1420: a quarter, three quarters, and the whole, as with Love. This predicts 119, 312, and 412 here (seen 116, 313, 413), the full frame at 830 in both N1-and-dash runs (seen 830 and 828), and run 2's first cracks by time at 237 (seen 240).
- **So reading 1 holds, and the Seal's 14s is a separate cap:** both N1-and-dash runs filled at 828 to 830 because of how many N1s they had, a few frames before the 14s would have ended them anyway. With no attacks the fill would take about 23.7s, so the 14s ends the Seal first, with no shatter and no Doom.
- **The first N1, at 32, showed no jump** but must have counted: without it the first cracks would need one N1 to be worth twice as much. The ice was still fading in.
- **The first Honor run is still the odd one:** its four attacks by 480 make only about 952 frames' worth, short of the 1065 for the second cracks and the 1420 for the shatter it showed. The N2 to N5 runs show whether later attacks in the string add more.

### Measured: the Honor Seal under N2 and walk (Nate, trial, 2026-12-22)

No enemy. N1, N2, then a walk, repeated. From the Burst's hit (22:47, 0), the attacks start at 65 (N1), 95 (N2), 152, 174, 231, 256, 311, 334, and 399 (N1), and on. The N2 starts are hard to read and may be a few frames off (Nate).

**Claude's predictions, before the answer,** with every attack worth 118 frames: **first cracks 24:46** (by time, 119), **second cracks 27:59** (on the seventh attack, an N1, at 27:58), and **the full frame and the shatter 29:27** (on the ninth, an N1, at 29:26). If an N2 adds more than an N1, the first cracks come on the first N2's start instead (24:22 or 24:23), and the rest sooner.

**The answer** (Nate): the fill jumped at 23:53, 24:19, 25:20, 25:40, and 27:00. The first cracks came at 24:19 with a jump, the second cracks at 26:42, and the full frame, the shatter, and Doom at 27:59.

- **Every event came sooner than equal weights predict:** the first cracks on the first N2 (92 frames, so that N2 started at about 91, not 95), the second cracks on the third N1 (231, seen at 235), and the shatter on the fourth N1 (311), the seventh attack, against the ninth predicted. So an N2 adds more than an N1.
- **An N2 is worth about twice an N1** (Claude, after the answer). With N1 at 118 frames, the three events bound N2 between 240 and 252 frames' worth.
- **A guess, to test:** each attack adds 118 frames for each hit it has. N1 has one hit and N2 two. N3 has one and N4 three (the first Honor run), so N3 would add 118 and N4 354. Under that guess the first Honor run reaches its second cracks on N4, as seen, but falls about 114 frames short of the shatter it showed there, so the guess is not yet right. The N3 to N5 runs give each attack's own weight.

### Measured: the Honor Seal under N3 and walk (Nate, trial, 2026-12-22)

No enemy. N1, N2, N3, then a walk, repeated. From the Burst's hit (41:24, 0), the attacks start at 53 (N1), 77 (N2), 109 (N3), 162 (N1), 184 (N2), 213 (N3), and 273 (N1), and on.

**Claude's predictions, before the answer,** with N1 at 118 frames and N2 at 245:

| N3's weight                   | First cracks      | Second cracks      | Shatter               |
| ----------------------------- | ----------------- | ------------------ | --------------------- |
| 118, one hit (the hits guess) | 42:42, on N2 (77) | 44:58, on N3 (213) | on the N2 after 45:57 |
| 155 to 240                    | 42:42             | 44:29, on N2 (184) | 45:58, on N1 (273)    |
| 241 or more                   | 42:42             | 44:29              | 44:58, on N3 (213)    |

**The answer** (Nate): the fill jumped at 42:18, 42:39 (with the first cracks), 43:09, 44:07, and 44:27 (with the second cracks). The full-screen frame came at 45:13, Doom at 45:14, and the shatter at 45:19.

- **The first cracks came on the first N2 (75) and the second cracks on the second N2 (183),** so the N2 starts were about 2 frames earlier than read, and N3 adds more than 155.
- **The full frame came at 229, between attacks,** after the second N3 (213) and before the next N1 (273). So the last N3 left the fill a little short, and time finished it: 229 + 2 × 118 + 2 × N2 + 2 × N3 = 1420 puts N3 at about 225 to 238, with N2 at 240 to 252 (Claude, after the answer).
- **The hits guess is out:** N3 has one hit and adds about twice an N1, like N2.
- **So far: N1 adds about 118 frames (2.0s), and N2 and N3 about twice that (4s).** The first Honor run then needs N4 to add at least about 347 frames (5.8s) to shatter on N4's start, and it fits its second cracks coming on N4 rather than N3 (431 + 593 = 1024, short of 1065). The N4 and N5 runs measure N4 and N5.
- **The full frame, Doom, and the shatter:** 229, 230, and 235 here. The shatter follows the full frame by 3 to 6 frames.

### Measured: the Honor Seal under N4 and walk (Nate, trial, 2026-12-22)

No enemy. N1 to N4, then a walk, repeated. From the Burst's hit (01:00:59:30, 0), the attacks start at 39 (N1), 66 (N2), 94 (N3), 127 (N4), 202 (N1), and 227 (N2), and on.

**Claude's predictions, before the answer,** with N1 at 118 frames, N2 at 245, and N3 at 232; N4's weight is the unknown:

| N4's weight                                       | First cracks            | Second cracks              | Shatter                  |
| ------------------------------------------------- | ----------------------- | -------------------------- | ------------------------ |
| 343 or more (the first Honor run needs about 347) | 01:01:00:37, on N2 (66) | 01:01:01:38, on N4 (127)   | 01:01:03:18, on N2 (227) |
| 268 to 343                                        | 01:01:00:37             | by time, 470 − N4's weight | 01:01:03:18              |
| 235 to 268                                        | 01:01:00:37             | 01:01:02:53, on N1 (202)   | 01:01:03:18              |
| under 235                                         | 01:01:00:37             | 01:01:02:53                | after the attacks sent   |

As in the earlier runs, an N2 read here may have started a frame or two sooner.

**The answer** (Nate): the fill jumped at 01:01:00:10, 00:34 (with the first cracks), 01:00, 01:36 (with the second cracks), and 02:53. The full-screen frame, Doom, and the shatter came together at 03:15.

- **The first row, as predicted:** the first cracks on N2 (64), the second cracks on N4 (126), and the shatter on the next N2 (225). Each came 1 to 3 frames before the predicted timecode, because N2, N3, and N4 started that much before Nate's reads (the jumps put them at about 63, 89, and 125).
- **N4 adds between about 345 and 483 frames' worth** (Claude, after the answer): enough to bring the second cracks on its start, and not enough for the shatter to come before the next N2. Three N1s' worth, 354 (6s), falls inside, and so does the first Honor run's 347 or more.
- **So far: N1 adds about 2s, N2 and N3 about 4s each, and N4 about 6s or a little more.** The N5 run measures N5.

### Measured: the Honor Seal under N5 and walk (Nate, trial, 2026-12-22)

No enemy. N1 to N5, then a walk, repeated. From the Burst's hit (01:01:17:36, 0), the attacks start at 35 (N1), 51 (N2), 90 (N3), 125 (N4), 166 (N5), and 255 (N1), and on. Her Normal Attacks are animated to flow into each other, so the first frame of each is hard to see and reads a few frames late (Nate).

**Claude's predictions, before the answer,** with N1 at 118 frames, N2 at 245, N3 at 232, and N4 at 354; N5's weight is the unknown. The first cracks come on N2 (01:01:18:27) and the second cracks on N4 (01:01:19:41), or a few frames later if N4 adds only the least it can (345). Then:

| N5's weight                         | Shatter                                          |
| ----------------------------------- | ------------------------------------------------ |
| 305 or more (three N1s' worth: 354) | 01:01:20:22, on N5 (166)                         |
| 216 to 305 (two N1s' worth: 236)    | by time, at 471 − N5's weight (236: 01:01:21:31) |
| 98 to 216 (one N1's worth: 118)     | 01:01:21:51, on N1 (255)                         |

Each may come a few frames sooner, as the starts read late.

**The answer** (Nate): the fill jumped at 01:01:18:12, 18:36 (with the first cracks), 19:04, and 19:40 (with the second cracks). The full-screen frame and the shatter came at 21:01, and Doom at 21:02.

- **The middle row:** the shatter came at 205, between N5 (166) and the next N1, by time. With N4 at 354, that puts N5 at 266 (471 − 205), about 4.4s.
- The first cracks came on N2's jump at 60, where N2 was read at 51, so this N2 read early rather than late.

**All Honor runs together** (Claude, after the answers): one fit covers the no-attacks run, the three N1 runs, the four string runs, and the first Honor run, every crack and shatter within 7 frames and most within 3. Time adds a frame each frame, each attack adds its weight on its start, and the first cracks, the second cracks, and the full frame with the shatter come at a quarter, three quarters, and the whole of about 1422 frames' worth (23.7s):

| Attack | Adds (frames) | About |
| ------ | ------------- | ----- |
| N1     | 119 to 120    | 2.0s  |
| N2     | 242 to 243    | 4.0s  |
| N3     | 232 to 233    | 3.9s  |
| N4     | 350 to 366    | 6s    |
| N5     | 258 to 274    | 4.4s  |

- ↻ N5's row is superseded by "Honor's Normal Attack string, mashed" below: its share arrives 39 frames after its start, and is at least about 268.
- Round numbers (2, 4, 4, 6, and 4.5s) fit worse, up to 16 frames off, mostly because N3 adds slightly less than N2.
- The weights match neither the hits per attack nor the talent's multipliers (lunaris 7.3.0: N1 to N5 total about 191%, 200%, 243%, 272%, and 330% at level 10).
- The Seal itself still lasts the Burst's 14s (the kit's The Evernight Yields to Dawn Duration); the fill would take about 23.7s by time alone, so without attacks the Seal runs out first.

### Measured: the Honor Seal under mixed strings (Nate, trial, 2026-12-22)

No enemy. A blind test of the weights table above.

**N3, walk, N2, then N1s.** From the Burst's hit (01:01:40:46, 0), the attacks start at 55 (N1), 79 (N2), 108 (N3), 168 (N1), and 192 (N2). The Seal hadn't shattered by then, so two N1s followed, at 269 and 321.

**Claude's predictions, before the answer** (N1 119.5, N2 242.5, N3 232.5; a quarter, three quarters, and the whole of 1422): **first cracks 01:01:42:06, on the first N2 (79); second cracks 01:01:43:59, on the second N2 (192); the full frame and the shatter 01:01:46:08, on the second added N1 (321).** The shatter has room either way: at 320 the fill is about 26 frames short of full, and the last N1 takes it well past.

**The answer** (Nate): first cracks 01:01:42:03, second cracks 43:57, and the full frame, the shatter, and Doom 46:08. The first and second cracks came 3 and 2 frames before the prediction, as N2's starts read late, and the shatter on the predicted frame. The weights table holds, blind; Claude recommends Honor's fill counts stop here.

### Measured: the Blessing of Honor's length (Nate, trial, 2026-12-22)

Two runs, timecodes `01:00:ss:ff`:

- **Without Doom** (the no-attacks run above): hold E starts 05:39 and hits 06:23, the Burst starts 06:35 and hits 08:24, the Seal vanishes 22:18 with no Doom, the Burst's cooldown ends 24:36, and the stance ends 36:54.
- **With Doom:** hold E starts 01:42 and hits 02:26, the Burst starts 02:33 and hits 04:22, and N1 to N5 fill the Seal: the full frame, the shatter, and Doom at 09:35. Doom's stage 1 starts 12:41 (Cryo hits 12:43, 12:49, 12:55, 13:01, and a Stellar hit 13:13), stage 2 starts 13:26 (Stellar hit 13:50), and stage 3 starts 14:44 (Stellar hit 16:00); Anastasya is back on screen 16:37. The Burst's cooldown ends 20:34, and the stance ends 30:50.

What they show (Claude's read):

- **The Blessing lasts the kit's 15s, counted from the hold E's hit, and pauses from the Burst's start** until the Seal vanishes, or until Doom's stage 3 hits. Counted that way, it ran 888 frames without Doom and 897 with it, against 900. The other ways to count (from the hold E's start, or pausing from the Burst's hit) give 932 to 1050 frames, and every one of them puts the two runs about 9 frames apart too, so the pause's end is the solid part and its start good to about 10 frames.
- **Doom's stage 3 ends the pause on its hit,** as the kit says ("ending the temporary freeze on Blessed's duration"), not on the shatter and not when Anastasya is back on screen (counting to 16:37 puts the two runs 28 frames apart). From the shatter to stage 3's hit the stance stayed paused, here 385 frames, because Nate waited about 3s before Doom.
- ↻ Answered below: **if Doom is offered and never used,** the pause ends when the Seal's 14s run out.
- **Doom's stages repeat the first count:** stage 1's Stellar hit 32 frames after its start, stage 2's hit at 24, and stage 3's at 76. Four of stage 1's five Cryo hits were noted. The stages were spaced (stage 2 started 45 frames after stage 1, stage 3 78 after stage 2), so they aren't cancels.
- **The Burst's cooldown ended 18.02s after its start in both runs,** as in the kit (18s).

### Measured: Doom offered and never used (Nate, trial, 2026-12-22)

No enemy. Hold E starts 00:58 (its hit would land about 44 frames later, as in both Blessing runs, at about 01:42). The Burst starts 01:52, and its hit would land at 03:41. N1 to N5 fill the Seal: the full frame and the shatter at 06:41, and Doom offered from 06:42. The frames go and Doom is withdrawn at 17:32. The Burst's cooldown ends 19:53, and the stance ends 32:08.

- **Doom's window stays open until the Seal's 14s run out:** it closed 831 frames after the Burst's hit, where an unfilled Seal vanishes (834 in the no-attacks run, 835 and 837 in the N1-and-dash runs). Here that was 650 frames (10.8s) after the shatter, so the window's length is whatever is left of the 14s.
- **The Blessing's pause ends at the same moment when Doom isn't used:** counted from the hold E's hit with the pause from the Burst's start to 17:32, the Blessing ran 886 frames, against 888 without Doom and 897 with it.
- **So the Seal's 14s, from the Burst's hit, ends three things:** an unfilled Seal, Doom's window after a shatter, and the Blessing's pause, which Doom's stage 3 can end sooner.
- The first Honor run's stance ended about 650 frames after its Burst's hit, far short of the 14s, so Doom's stage 3 was most likely used in it (the first Doom count may come from the same recording).
- The Burst's cooldown ended 18.02s after its start, as in every Honor run.

### Measured: Doom's stages left to run out (Nate, trial, 2026-12-22)

No enemy. Each stage pressed with E after the last had finished, counted from its own start (0). The ends are Nate's best guesses: each animation trails off slowly.

| Stage | Hits                                    | Natural end (guessed)                                   |
| ----- | --------------------------------------- | ------------------------------------------------------- |
| 1     | Cryo at 2, 8, 14, 20, 26; Stellar at 32 | 43                                                      |
| 2     | Stellar at 24                           | 111, or 141                                             |
| 3     | Stellar at 76                           | 109 (she was back on screen at 113 in the Blessing run) |

- **Every hit repeats the first count to the frame.**
- **The natural ends are soft,** and matter only when nothing follows a stage. The first count's presses came sooner (stage 2 at 39 and stage 3 at 45), so each stage can be cut short well before its trail ends; the mashed run gives the earliest.

### Measured: Doom's cancels (Nate, trial, 2026-12-22)

Mashed, one run each, counted from the stage's start (0):

| From    | Into          | Frame                                       |
| ------- | ------------- | ------------------------------------------- |
| Stage 1 | Stage 2 (E)   | 39 (39 in the first count too)              |
| Stage 1 | Normal Attack | 44                                          |
| Stage 1 | Swap          | 41                                          |
| Stage 2 | Stage 3 (E)   | 50 (45 in the first count, so 45 or sooner) |
| Stage 2 | Normal Attack | 53                                          |
| Stage 2 | Swap          | 47                                          |
| Stage 3 | Normal Attack | 106                                         |
| Stage 3 | Swap          | 103                                         |

- **Stages 1 and 2 cancel early,** into each other, a Normal Attack, or a swap, between 39 and 53 frames, each a little after its own hits (stage 1's last at 32, stage 2's at 24).
- **Stage 3 barely cancels:** a Normal Attack at 106 and a swap at 103, against its natural end of about 109. That fits a community theorycrafter's sequence that skips stage 3 for its length (Nate).
- **The swaps were read from the teammate appearing on screen** (Nate), the start of their turn.
- **Once E has started stage 1, selecting a teammate swaps them in** rather than casting the next stage (Nate). So the selection path to Doom works only for the first stage; after that, the stages go on E alone.
- Still to record: stage 3 into a dash, a jump, and the Burst.

### Observed: Doom's stages past the window (Nate, trial, 2026-12-23)

- **Each stage of Doom must start inside the window.** With the first stage cast late, the next stages don't cast once the window has expired. So the Seal's 14s gates each stage's start, and casting one doesn't extend the window.
- **The stages are three separate attacks** that string together (Nate): the E button shows a different picture for each.
- **A Burst can therefore never cut stage 3 short:** the last stage 3 starts by about 834 from the Burst's hit and is over by about 943, and the Burst is ready at 972.

### Measured: Honor's Normal Attacks into a walk (Nate, trial, 2026-12-23)

Read from the N1 to N5 walk runs above, with no enemy, so no freezes. Timecodes `01:mm:ss:ff`. Where the Seal's fill jumped on an attack, its start is the frame before the jump, since N2's and N3's own first frames are hard to see (only her hand moves, subtly).

| Attack | Starts      | Walk starts | Count                                       |
| ------ | ----------- | ----------- | ------------------------------------------- |
| N1     | 01:00:03:57 | 01:00:04:25 | 28                                          |
| N1     | 01:00:04:42 | 01:00:05:10 | 28                                          |
| N2     | 01:00:24:18 | 01:00:24:56 | 38                                          |
| N2     | 01:00:25:39 | 01:00:26:17 | 38 (36 from the start read by eye, 25:41)   |
| N3     | 01:00:43:08 | 01:00:43:46 | 38                                          |
| N3     | 01:00:46:45 | 01:00:47:20 | 35 (the start read by eye; the fill was up) |
| N4     | 01:01:01:35 | 01:01:02:36 | 61                                          |
| N4     | 01:01:04:20 | 01:01:05:35 | 75                                          |
| N5     | 01:01:20:22 | 01:01:21:39 | 77 (the start read by eye)                  |

- Two more N5 runs (Nate, 2026-12-23): 01:00:18:50 to 20:07, and 01:00:23:09 to 24:26, both 77.
- **The counts to take: N1 28, N2 38, N3 38, N4 61, and N5 77.** N1, N2, and N5 repeat to the frame.
- N3's 35 is most likely a late read of its start: the same read on the first string was 5 frames after the fill's jump put it.
- **How the walk was pressed (Nate, on a controller):** the stick held through the whole string, then no more attacks after the last one, so the walk starts by itself as soon as the game allows. A late walk input can't stretch these counts.
- N4's two runs are 14 frames apart, and Nate rechecked both walks to the frame. The gap is unexplained: the walk was already held, and a late N4 would move its start, not its length. The smaller stands, as for any cancel.

### Measured: tap E's and hold E's swap (Nate, trial, 2026-12-23)

Timecodes `01:00:ss:ff`, one run each.

| Cast   | Starts | Hits       | Party icons ungray | Earliest swap (ungray + 2) |
| ------ | ------ | ---------- | ------------------ | -------------------------- |
| Tap E  | 12:09  | 12:25 (16) | 12:45 (36)         | 38                         |
| Hold E | 05:39  | 06:23 (44) | 06:30 (51)         | 53                         |

- **The Burst after either E is likely already at its earliest.** The fastest E into Burst in the earlier runs is 36 for a tap and 51 for a hold, the same frames the icons ungray. Two matches are strong evidence, not proof, since on Danica the icons gate only the swap (Claude's read).
- **Both Bursts hide the icons:** they are already ungrayed when the camera returns to the field (Nate).
- **Love's Burst into a swap: 111.** A run Nate sent on 2026-12-23 has the Burst starting 01:00:03:09, hitting 04:51 (102), and the swap at 05:00 (111). Run C and the early-Triumph run both took 112, and the other runs 115 to 120. Three separate runs within a frame of each other at the bottom say this is the earliest, or within a frame or two of it.

### Measured: Honor's Normal Attack string, mashed (Nate, trial, 2026-12-23)

No enemy, one run. Timecodes `01:00:ss:ff`. Hold E starts 03:20 and the Burst 04:11 (51), and its hit would land at 06:00 (109).

| Attack | Start by eye | The fill jumps        | Start taken | Since the last attack |
| ------ | ------------ | --------------------- | ----------- | --------------------- |
| N1     | 08:16        | 08:17                 | 08:16       |                       |
| N2     | 08:30        | 08:32, first cracks   | 08:31       | 15                    |
| N3     | 09:01        | 08:59                 | 08:58       | 27                    |
| N4     | 09:30        | 09:30, second cracks  | 09:29       | 31                    |
| N5     | 10:11        | 10:50, full (shatter) | 10:11       | 42                    |
| N1     | 11:22        | none, already full    | 11:22       | 71                    |

- **The counts to take: N1 into N2 15, N2 into N3 27, N3 into N4 31, N4 into N5 42, and N5 into N1 71.** Good to about a frame, since a jump shows on an attack's start or a frame after it. The mashed string against the enemy (below) confirms the total from N1 to N5.
- **N5 fills the Seal 39 frames after it starts, not on its start.** Claude predicted a shatter on N5's start, and it came 39 frames later (10:11 to 10:50). The earlier N5 run has the same 39 (20:22 to 21:01), though the fill stood 85 frames further on here, so time running out the last of the fill can't explain both. N5's share therefore arrives 39 frames in, perhaps with one of its hits.
- **N5's weight is then only bounded:** at least about 268 frames' worth, from the earlier run. The 258 to 274 above assumed that time finished the fill.
- **If so, a dash out of N5 before 39 may lose its share,** where N1 to N4 keep theirs from the start. Not tested.

**Casts into N1, mashed** (Nate, no enemy, one run each):

- **Honor's Burst into N1: 112** (02:09 to 04:01), 3 frames after its hit would land (03:58, 109).
- **Hold E into N1: 53** (14:08 to 15:01).
- **Hold E into the Burst: 51** again, the third match with the frame the icons ungray.

### Measured: Honor's Normal Attack hits (Nate, trial, 2026-12-23)

Against the enemy, one run, with a pause between the attacks. Timecodes `01:00:ss:ff`. Nate names each hit by the frame the enemy lights up. Every hit freezes her for three frames, the same each time: the frame before the enemy lights up, that frame, and the one after.

| Attack | Starts | The enemy lights up                         | Counted from the start | Hitmarks, freezes taken out |
| ------ | ------ | ------------------------------------------- | ---------------------- | --------------------------- |
| N1     | 06:08  | 06:15 (Stellar)                             | 7                      | 6                           |
| N2     | 06:46  | 06:53 (Cryo), 07:08 (Stellar)               | 7, 22                  | 6, 19                       |
| N3     | 07:47  | 08:06 (Stellar)                             | 19                     | 18                          |
| N4     | 08:42  | 08:58 (Cryo), 09:13 (Cryo), 09:21 (Stellar) | 16, 31, 39             | 15, 28, 34                  |
| N5     | 10:02  | 10:37 (Cryo), 10:46 (Cryo), 10:55 (Stellar) | 35, 44, 53             | 34, 41, 48                  |

- **The hitmark is the first frozen frame,** by the method, so it is one frame before the enemy lights up. N1's is then 6, exactly the earliest dash that kept its hit.
- **Each freeze is taken as 2 extra frames:** three frames showing one pose, where one would have shown anyway. If a freeze adds 3 instead, the second hits come a frame sooner and the third hits two. The mashed string (next) tests it.
- **The hits' order matches the first Honor run,** with the same gaps between them (15 in N2; 15 and 8 in N4). N1 is Stellar here where it was Cryo there, which fits a Polestar Field already being up (Claude's read).
- **No hit of N5's lands at 39,** where the Seal takes N5's share. With no enemy its hits would land at about 34, 41, and 48, so the nearest is the second, 2 frames off. What sets the 39 is still open, and the planner takes 39 as measured.

**Claude's predictions for the mashed string against the enemy, before the answer:** the no-enemy counts plus the freezes.

| Into       | No enemy | If a freeze adds 2 | If it adds 3 |
| ---------- | -------- | ------------------ | ------------ |
| N1 into N2 | 15       | 17                 | 18           |
| N2 into N3 | 26       | 30                 | 32           |
| N3 into N4 | 31       | 33                 | 34           |
| N4 into N5 | 42       | 48                 | 51           |
| N5 into N1 | 71       | 77                 | 80           |

**The answer** (Nate): two more strings, both after the Seal had shattered, so no fill marks the starts, and N2's to N4's are guesses by eye. Every hit froze her for the same three frames. Timecodes `01:00:ss:ff`, hits named by the frame the enemy lights up.

| Attack | First string: start | Hits                | Second string: start | Hits                |
| ------ | ------------------- | ------------------- | -------------------- | ------------------- |
| N1     | 13:43               | 13:50               | 20:28                | 20:35               |
| N2     | 14:19 (guess)       | 14:25, 14:40        | 20:46 (guess)        | 20:50, 21:05        |
| N3     | 15:15 (guess)       | 15:33               | 21:22 (guess)        | 21:33               |
| N4     | 16:25 (guess)       | 16:40, 16:55, 17:03 | 21:50 (guess)        | 22:04, 22:19, 22:27 |
| N5     | 17:42               | 18:17, 18:26, 18:35 | 22:37                | 23:12, 23:21, 23:30 |

- **A freeze adds 2 frames** (Nate agrees, on the reasoning above). From N1's start to N5's, both clear by eye, the second string took 129 frames. The no-enemy string took 115, and 7 hits land in between: 115 + 7 × 2 is 129 exactly, where 3 a hit gives 136.
- **N2 into N3 is 27, not 26.** The predictions in the table add up to 128 with 26 and 129 with 27, and the no-enemy mashed string has 27. The 26 was most likely a frame's play in when a fill jump shows.
- **The first string is slower** (239 frames from N1 to N5), so it counts for the hits only. Neither string goes on into another N1, so N5 into N1 stays at one run (71).
- **The hits themselves place N2, N3, and N4,** with no guessed start: working from N1's start and N5's, the enemy lights up 5, 17, and 15 frames after each one's start. The first Honor run, whose starts the fill marked, gives 5, 18, and 15. The spaced run's starts by eye gave 7, 19, and 16.

**The hitmarks to take,** with no freezes (these replace the last column of the spaced run's table for N2, N3, and N4):

| Attack | Hitmarks   | Dash, jump, Skill, Burst, swap |
| ------ | ---------- | ------------------------------ |
| N1     | 6          | 6                              |
| N2     | 4, 17      | 17                             |
| N3     | 17         | 17                             |
| N4     | 14, 27, 33 | 33                             |
| N5     | 34, 41, 48 | 48                             |

N2 to N4 are good to about a frame. N1 and N5 repeat to the frame in all three runs.

### Where Anastasya stands (2026-12-23)

The rules each run above settled, for the engine round. Details and evidence are in the sections above.

- **Love Seal:** a fixed 20s from the swap, starting about 14 frames before the portraits change, with cracks at a quarter and three quarters. The Crown's two Stellar hits cut it about 21.5 frames each; a teammate's direct Stellar hits cut it about 25 frames each once it has cracked; Cryo hits and the reactions they trigger don't. Her card's fill is the Seal's clock on screen.
- **Triumph:** its window runs from the Burst's hit and ends later the more the Crown hits. It ends To the New World (the Crown's third hit stops) but not the Crown. Its hit freezes her about 7 frames; Burst 26, dash and jump 27, Normal Attack and Skill 28, swap about 65, from the portraits changing.
- **The Crown:** attacks every 2.04s during the Burst and 2.00s after; lasts about 43s from the E's hit whatever ends the Burst. To the New World lasts about 20.7s from its hit.
- **Honor Seal:** a fill that time and each Normal Attack's start advance (N1 about 2.0s, N2 4.0s, N3 3.9s, N4 6s; N5 at least 4.5s, 39 frames after its start), hit or miss, enemy or none. First cracks, second cracks, and the shatter at a quarter, three quarters, and the whole of about 23.7s. The Seal's 14s from the Burst's hit ends an unfilled Seal, Doom's window, and the Blessing's pause.
- **The Blessing of Honor:** 15s from the hold E's hit, paused from the Burst's start until the Seal's 14s run out or Doom's stage 3 hits.
- **Doom:** stage hits at 2 to 32, 24, and 76; cancels in "Doom's cancels". Selecting a teammate casts only the first stage. Each stage must start inside the window.
- **Honor's Normal Attacks** (2026-12-23): hitmarks and cancels in "The hitmarks to take", above. Into the next: 15, 27, 31, 42, and 71. Into a walk: 28, 38, 38, 61, and 77.
- **The casts** (2026-12-23): tap E hits at 16, into the Burst 36, swap 38. Hold E hits at 44, into the Burst 51, N1 and swap 53. Love's Burst hits at 102, swap 111. Honor's Burst hits at 109, N1 112.

### The next recording

Every result as timecodes from Resolve. For an attack or a cast, its start frame as well as its hit.

**Anastasya**

**How her Normal Attacks' cancels are counted.** A dash can cut an attack off before its hit, so the count is the earliest dash that keeps the hit. In the N1-and-dash runs, every dash 5 frames in or sooner lost the hit and both at 6 kept it, with the hit at 7, so N1's dash cancel is 6. gcsim's default puts a dash, jump, Skill, Burst, or swap on the hitmark (the last hit, for an attack with several), and its frame guide says a polearm's Skill, Burst, and swap cancels, and a Charged Attack's dash and jump, needn't be recorded unless in doubt. So Honor's hitmarks give those cancels, and only the next Normal Attack and a walk are counted on their own. Those are counted with no enemy, because a freeze would stretch them.

The string, the walks, the hits, and the casts are done, above. What's left is low priority, and the engine round doesn't wait for it:

1. **Doom's stages** into a dash and a jump.
2. **A second run of N5 into N1** (71, mashed, with no enemy) **and of N4 into a walk** (61 or 75).

Not needed:

- **A Burst while the teammates are sealed** can't happen: the Burst's 18s cooldown outlasts the Seal's 14s. Nate had already tested it.
- **The "1" badge** is most likely the Polestar stack count (Nate), which the planner already simulates and which isn't Anastasya's own.
- **Her standard bow attacks, Aimed Shots, and plunges** wait for gcsim.
- Whether hits on the enemy stretch her timers (the portrait frame, the Crown's fade, and the Burst's end all came later with more hits) is noted for later, not for the engine round.

Claude looks up the gauge and ICD of her hits.

**Danica, and the hit tells** (the next Danica session)

- Danica's "To check" list and the Open list's recheck, above.
- Kaeya's N1 and Lisa's N1, for `docs/curation/hit-tells/`.

## Open

- **Rechecks under the method,** since these counts came before it was agreed:
  - Normal Attack after Will to Protect, with the hit missing: the only cancel the 2026-12-21 runs left out.
- Danica's on-field mode: the play is described above (2026-12-21). Scouring Anchor's counts are in; the rest of the mode's frames are recorded but not yet counted. Nate checks a walk after the on-field E next, to confirm its natural end at 55.
- C2's "enters combat": only with a C2 Danica, not in the trial.
- Anastasya: "The next recording", above.

## The shape (⚓ Nate 2026-12-20, on Claude's recommendation)

The swap is the input, and the sim fires the cast itself. An intro skill is a skill variant marked to cast on taking the field, with conditions. The driver casts it at the head of a turn that a real swap opens, only when its conditions are definitely true. Nate's measurements back the automatic model: the game offers no choice and no cancel.

**If the community adopts a notation for it (⚓ Nate 2026-12-20).** It might, as it did with Mavuika's `F`, a finisher the game triggers at the end of her Charged Attack rather than an input. Then the parser recognizes the community's token and does not respond to it: the engine still follows the Will gauge and the cooldown and fires the intro itself, because the game's only input is the swap. Until then, nothing to build.

- Why it's not a new notation action: the game takes no input for it, so a token would duplicate what the sim knows and could be written wrong. The cast also goes through the ordinary cast path, so cooldowns, shields, forms and stacks work as they do today. One rule then covers both kits, with Danica's condition on a stack count and Triumph's on a state.
- What the engineering takes: today's cast handler waits out a cooldown, and an intro must never wait. A rotation's first character counts as taking the field, as Neuvillette's C1 already does. Will to Cleanse draws as a stack lane, so the player can see why an intro fired or didn't.

## On screen (proposed, Nate's call)

The intro draws like any skill cast: a pill in the skill lane with Will to Protect's 16s cooldown tail, and an input block at the head of the turn, labeled with the game's name. What's new is a mark showing no key was pressed (a small swap glyph on the block). In the notation editor, the character's name is the cast's source, because the swap made it. In-game, the ready cue is the portrait's purple glow, which could inform the mark. ⚓ Nate 2026-12-20: built on the round's branch and shown, rather than written up first, since everything but the mark already exists.

## Built (branch `feat/intro-skills`, 2026-12-20)

### The engine (`fffaa99b`)

- **The field:** `SkillAbility.entrySkill { conditions }` on a sibling skill. It is not a variant, because a variant shares its ability's charge queue and Will to Protect keeps its own 16s beside Scouring Anchor's 18s. A typed `E` never resolves to it (`resolveActiveAbility`, the turn's `eAbility`). Lint D.62: `input: []`, and no `conditions` or `variants` of its own.
- **The driver** casts it at the head of a turn a real swap opens, and at the rotation's first turn, as the swap-in grants do. It fires only on a definitively true gate with a ready charge, and it never waits. It runs through `handleCast` in an intro mode, so cooldowns, shields, stacks, hits and the cancel slice are the ordinary ones. `CastEvent.intro` marks it. Its `src` is the character's name, and the editor's tint skips it.
- **Human timing:** the swap-in pad moved below the turn's head. The intro starts on the first frame she is on screen, and its own pad follows it, since no input buffers during the cast. The swap-in grants now run at the swap instant rather than after the pad, and no test moved.
- **One rule for what a cast fires (⚓ Nate, on Claude's recommendation, after the first build).** An effect hosted on a skill or burst fires for that ability's casts alone (`hostedElsewhere`), in the stack dispatchers as in the buff walk. Without it a typed E spent Will through the intro's consume. The first build narrowed this to intro skills, because the general rule broke Nilou; a census then showed three kits hosting a stack effect on the wrong sibling under an `inStance` gate, so they were re-authored instead: Nilou's step grant moved to each Whirling Steps, and Zibai's and Lohen's stance-entry reset to the skill that enters the stance (Vesna was already authored so). It also fixes a latent Skirk bug: Havoc: Ruin's spend of Serpent's Subtlety fired on Havoc: Extinction too, with no pixel today because nothing reads the count in the stance after it. `src/lib/sim/siblingCastStacks.test.ts` pins the three kits' turns, which pass before and after the move, and Skirk's spend, which failed before the rule.
- **Tests:** `src/lib/sim/entrySkills.test.ts`, 15 cases on a fixture character from the measurements above. They were written first, and 13 failed before the engine. The typed-E case was confirmed to fail with the isolation removed.

### On screen (`825d5d82`, then `d9fab2d2` on Nate's rulings)

- The intro draws as any skill cast: a pill with its 16s tail, the Royal Aegis bar (re-applied spans merge, which Nate confirmed is right), and an input block at the head of the turn.
- **Its mark is `takesField`** (⚓ Nate): Lucide's `UserRoundArrowLeft` mirrored, so the arrow comes in from the left, the way time runs on the chart. `swap` stays the bench exchange's mark, which is why the first build's choice was replaced.
- **The pill wears the mark alone**, in the place of the key's letter, since no key was pressed. It stays one line at any zoom.
- **The block shows the mark, then the game's name on one line**, cut with the buff labels' truncation fade. Nothing on the chart wraps. The PNG export cuts it with a plain clip, as it does the buff labels.
- Sizes: 12px on the block and 10px on the pill (the pill row is 14px), two knobs in `src/lib/timeline/entryMark.ts`.
- The input block's tooltip, in Nate's words: "Entry skill, cast automatically by swapping in." ja and zh are Claude's drafts, from 交代 and 切人 (`terms-ja.md`, `terms-zh.md` #31).
- The sizes stay as built (⚓ Nate): the pill's 10px works because the active row carries the larger mark.

### Left for later rounds

- **Will to Cleanse as a drawn lane.** `drawsStacks` draws only a segment-scoped `lifetime` key (lint D.57). Will is rotation-scoped, so the lane needs `stackLanes.ts` to follow a rotation key across turns.
- **The kit round** authors the real data: the Storm Anchor's reset by the intro, the Maid: Royal Guard form that bounds the Aegis, the particles, and whether a partner's Electro or Cryo summon ticks fill Will. The fixture uses `source: 'others'`, which counts entity ticks.
- **A leading `{key:N}` assert** is read after the turn's head, so it cannot arm an intro on the turn it opens.
