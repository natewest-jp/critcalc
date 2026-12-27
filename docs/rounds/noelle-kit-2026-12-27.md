# Noelle's kit (2026-12-27)

Branch `feat/noelle-kit`. Her frames, cooldowns, shield, and healing already matched gcsim (`f9fe5f2da`), but her Burst did nothing after the cast. Nate asked for the whole kit, and for a C6 bug the game has never fixed.

## What was built

| Part                | Before                          | Now                                                                      |
| ------------------- | ------------------------------- | ------------------------------------------------------------------------ |
| Burst window        | none                            | 980f from the press, and a swap doesn't end it                           |
| Geo infusion        | none                            | Normal, Charged, and Plunging hits inside it, with no ICD                |
| ATK from DEF        | C6's 50% alone, as its own buff | 72% of DEF, 122% at C6, for as long as the Burst lasts                   |
| Charged Attack      | each `C` a full 79f attack      | one windup, a hit every 23f, the finisher 39f after the last, 5s at most |
| Nice and Clean (A4) | description only                | 1s off Breastplate per four Normal or Charged hits                       |
| C2                  | description only                | 15% Charged Attack DMG                                                   |
| C4                  | an event that applied nothing   | 2U Geo when the shield ends, or when a recast replaces it                |
| C6 extension        | none                            | 10s if she is off field when the Burst would expire                      |

## C6 departs from gcsim

gcsim adds a flat `extend` (10s by default) and never asks who is on field. The game does. Off field at the instant the Burst would expire, she gets the full 10s; on field with nobody defeated, it expires. The source is Nate, and KQM's library agrees (`noelle-c6-burst-extension`, 2021-10-18). KQM doesn't say whether the ATK bonus extends with the infusion. Nate and Claude both think it does, since they are one status; nobody has tested it for this round.

- She counts as on field until the next character arrives, so a swap still under way at that instant doesn't extend.
- After a rotation's last action, the last character stays on field.

## Choices

- **Notation is the Flamestrider's:** each `C` is one spin hit, `F` the finisher. It changes what older Noelle rotations draw: `C C C` is one three-hit spin. As in gcsim, the finisher plays by itself before a Normal Attack, Skill, Burst, or walk, and a dash, jump, or swap cancels it.
- **`C5` stays the form we show, over `5[C]`** (Nate agreed): a number counts hits inside one continuous action, brackets repeat a whole one. Both time the same on Noelle. A numbered `C` on a kit that doesn't spin still draws one Charged Attack, so the editor now flags it and names the repeat, `3[C]`. Bows are left out, since their number is a charge level.
- **Her 5s counts from the press,** so a shorter windup can fit a twelfth hit. The Flamestrider's limit credits the skipped windup, so the two differ (`skipAfter`).
- **The infusion is judged where a hit lands** (`infusionWhileStance`), as gcsim does. Every other stance still keeps the infusion its token started with, so a string that outlives, say, Hu Tao's Paramita stays Pyro to its end. Left alone here, because gcsim pads some of those stances and each needs its own look.
- **One ATK buff, not two.** The buff pass keeps one buff per stat from a cast, so C6 is the same buff at a higher value.

## Checked against gcsim

`C3 N3 C D C2 E N4 F Q C9 C4` at C6 was run through gcsim's CLI with hitlag off. Every hit landed on the same frame, including the forced finisher, C4, and all four Breastplate reductions.

## Copy

The What's New entry is Nate's, with a few words added so it says when the planner plays an unwritten finisher: before a Normal Attack, Skill, or Burst. A dash, jump, or swap cancels it. Nate approved the C6 note, the Help line on `F`, and the numbered-`C` message as proposed. Japanese and Chinese are drafts.

## Left out

C1 (healing chance) and C2's stamina: the planner tracks neither. The shield breaking to damage: it has no incoming damage. Hitlag, as everywhere.
