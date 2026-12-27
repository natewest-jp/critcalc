# Linnea's Skill timing (2026-12-27)

Branch `fix/linnea-skill-timing`. gcsim's `b68daff56` (#3306, 2026-12-22) replaced a placeholder in Linnea's Skill: the recast window was a flat 0.8s marked "missing framedata", and is now 0.3s plus the press's own animation. It also starts the cooldown at the first press. The check-in found it, and Nate picked it.

| What                                   | Before              | Now                         |
| -------------------------------------- | ------------------- | --------------------------- |
| Window for the next tap, first press   | 48f                 | 62f (44 + 18)               |
| Window for the next tap, later presses | 48f                 | 34f (16 + 18)               |
| Lumi appears after the last press      | 48f                 | 62f for one press, else 34f |
| Lumi's first strike, one press         | 109f                | 109f (Nate's logs)          |
| Lumi's first strike, two to four       | 109f after the last | 81f after the last          |
| Cooldown starts, one to four presses   | 78f after the last  | the first press             |
| Cooldown starts, five presses          | 30f after the fifth | the first press             |

- **Lumi's 25s run from when she appears,** so she leaves 14f later after one press and 14f earlier after two to four.
- **Assumed: she strikes 47f after she appears, however many presses came before.** Nate's logs time only the single press (109f, so 47f after she appears) and the five-press Crush. After two to four presses the 81f follows from the same 47f, and no log has checked it. gcsim's own 122f is ruled out by the single-press logs.
- **The later appearance answers an open question.** Nate's no-aura log has an eleventh Pound at 25.829s, which fell just past the Lumi drawn before (`summon-tick-gaps-round.md` §9, Open 2). It now lands inside her 25s, and the test holds the log to all eleven.
- **She can open on a different strike.** Her opener is picked when she appears, so a Lunar-Crystallize up to 62f after a single press now leaves a Moondrift standing for it, and she opens on a Heavy instead of a Pound. The C1 stack tests moved for this reason.
- **Million Ton Crush is unchanged,** at 123f from the first press.
- **A Normal Attack as a tap** is still not modeled. gcsim dropped it too, since its attack is the action and not the button.
- **`restartsCooldown` is gone** with lint D.61: Linnea's taps were its only use, and nothing moves her cooldown now.

The timing tests were updated first and failed on the old numbers. Three more moved after the change: the no-aura log's eleventh Pound, and the two C1 stack tests. The other combat-log cases pass unchanged.
