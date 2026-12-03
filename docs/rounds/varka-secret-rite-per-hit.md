# Varka: Secret Rite per hit, and the stance's 39f start

Branch `fix/varka-secret-rite-per-hit`, 2026-12-03.

## Why

Nate could not fit guide combos for Varka (Varka, Nicole, Durin, Prune at C0)
inside Sturm und Drang. Read against gcsim `internal/characters/varka`, two
things disagreed.

## What changed

1. **Secret Rite counts hits, not swings.** gcsim's `skillAttack()` builds a
   fresh `fourWindsCDRedCB()` per hit, so N2-N5 reduce twice each. The
   in-stance normal now carries `lands`, and `coInfusionPerSwing` keeps the two
   hands' elements on one instant per swing (lint C.19d).
2. **The stance ends 39f later.** gcsim adds the 12s status at
   `skillHitmark - 1`; `durationStartDelay: 39` says so.

## Measured (frame-perfect, then Human timing at a 10f pad)

All four teammates are Hexerei, so each hit is 1s.

| Notation                       | Before                        | After                                |
| ------------------------------ | ----------------------------- | ------------------------------------ |
| `E 2[N5sE]`                    | sE at 366, 693                | 266, 538 (Human: 286, 578)           |
| `E N1CW N4sE 3[N1CW] N1sE N1`  | 2nd sE fell out of the stance | 309, 715; Human: 2nd still falls out |
| `E 2[N2CW] N2sE N2CW N2sE N1C` | Human: 2nd fell out           | 400, 661 (Human: 440, 731)           |
| `E N5sE N4sE`                  | 2nd fell out                  | 266, 472 (Human: 286, 512)           |
| `E N3D N2D N3D N1sE N2sE`      | 417, 633                      | 417, 533 (Human: 497, 633)           |

## Left open

- Attack speed is not modelled, so Gest of the Mighty Wolf's 10% on Normal
  Attacks is not in these numbers. It likely closes the N1CW combo under
  Human timing.
- A plain `C` in the stance with a use ready is Azure Devour in gcsim
  (`skillCharge()`); the planner keeps it ordinary unless written `sC`.
- Three sE in one C0 stance is out of reach in gcsim: the third use needs
  33s of queue, and 15 reductions of 1s leave 18s against a stance of
  12.65s (14.95s with the burst). Waiting on Nate's source.
- gcsim gives each hit one hand's element in a per-swing order; we keep the
  pair together. The A1 buffs' 14.3s cap still counts from the press.
