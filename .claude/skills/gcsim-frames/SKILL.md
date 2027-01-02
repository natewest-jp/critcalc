---
name: gcsim-frames
description: gcsim Frame Data Processing — Character Curation Guide. Use when extracting FrameMaps from gcsim source for a character curation session (Stage 4 of the ingest-character recipe).
---

# gcsim Frame Data Processing — Character Curation Guide

Use this skill when starting a new character curation session using gcsim source data.

_Stage-4 context, including the "frames flip isCurated" rule, lives in the
**ingest-character** skill; read that first when upgrading a stub._

Load the character's gcsim directory first:

```
~/Code/gcsim/internal/characters/<character_name>/
```

---

## Source Files Per Ability Type

| Ability         | File(s) to Read                                                    |
| --------------- | ------------------------------------------------------------------ |
| Normal attacks  | `attack.go`                                                        |
| Charged attacks | `charge.go` (or sometimes `attack.go` — search for `ActionCharge`) |
| Skill (E)       | `skill.go`                                                         |
| Burst (Q)       | `burst.go`                                                         |
| Plunge          | `plunge.go`                                                        |

**Stance characters:** Characters with an alternate combat mode (Raiden, Hu Tao, etc.) often define _two_ frame arrays in the same file — one for the base state and one for the stance. Look for multiple `init()` blocks and multiple frame array vars (e.g. `attackFrames` + `swordFrames`). The runtime switch is usually `if c.StatusIsActive(BurstKey)` inside the action function. Extract both sets: base frames go on the non-conditioned ability entry; stance frames go on the `inStance`-conditioned entry. This applies to `attack.go`, `charge.go`, and `plunge.go` — not just `skill.go`.

---

## Core gcsim Frame Functions

### `InitNormalCancelSlice(hitmark, animation)`

Used for **each hit** in a normal attack combo. Call signature:

```go
frames.InitNormalCancelSlice(p.Hitmarks[i], p.Animations[i])
```

**What it does:**

1. Sets ALL action slots (N, C, E, Q, D, J, Swap, Aim) to `animation`
2. Then explicitly overrides: Aim, Skill, Burst, Dash, Jump, Swap → `hitmark`
3. ActionAttack (N chain) and ActionCharge (C) stay at `animation` unless the file explicitly overrides them

**FrameMap mapping:**
| gcsim | Our key | Value |
|------------|---------|-------|
| `animation` | `anim` | the fallback for every key not set |
| `hitmark` | `hit` | fills E, Q, D, J and swap |
| explicit `ActionAttack` override | `N` | the override |
| explicit `ActionCharge` override | `C` | the override |
| any other explicit override | its key | only when it differs from what `hit` or `anim` already gives |

**Convention:** A normal hit is `{ "anim": …, "hit": … }` plus gcsim's explicit overrides, and nothing else. `frameAt()` in `$lib/utils/frames.ts` resolves the rest.

---

### `InitAbilSlice(animation)`

Used for **E, Q, and plunge** abilities. Call signature:

```go
f := frames.InitAbilSlice(animation)
```

**What it does:** Sets ALL action slots to `animation`. Then explicit `f[frames.ActionXxx] = value` overrides set individual cancel windows.

**FrameMap mapping:** Read each explicit override line. Typical structure:

```go
f := frames.InitAbilSlice(90)     // default for all slots
f[frames.ActionDash] = 60
f[frames.ActionJump] = 61
f[frames.ActionAttack] = 75       // N cancel
```

→ `{ "anim": 90, "N": 75, "D": 60, "J": 61 }` — `anim` is the `InitAbilSlice` argument, and every slot without an override falls back to it

**Important:** Write `swap` only when gcsim sets `ActionSwap`. It is the swap-out cancel window, not necessarily the highest value in the map. An E/Q slice never carries `hit` (a lint error).

---

### Cooldown Functions

| gcsim function                          | Our fields                                                          |
| --------------------------------------- | ------------------------------------------------------------------- |
| `SetCD(action, frames)`                 | `cooldown: frames/60` only                                          |
| `SetCDWithDelay(action, frames, delay)` | `cooldown: frames/60` + `cooldownStartDelay: delay` (raw frame int) |

`cooldownStartDelay` is stored as a frame integer (not seconds). The parser divides by 60 internally.

---

## Standard Lookup Sequence Per Character

1. **Read `attack.go`** → extract `p.Hitmarks[]` and `p.Animations[]` for each hit → populate `hits[i].frames`
2. **Read `charge.go`** → extract ActionCharge slice → populate `chargeFrames`
3. **Read `plunge.go`** → extract plunge slice → populate `plungeFrames` (only when plunge is rotation-relevant for the character)
4. **Read `skill.go`** → extract E slice + SetCD/SetCDWithDelay → populate E `frames`, `cooldown`, optional `cooldownStartDelay`
5. **Read `burst.go`** → extract Q slice + SetCD + duration constants → populate Q `frames`, `cooldown`, `duration`
6. Check for **variants** in skill.go (press vs hold E) — they usually have separate frame slices
7. Check for **summonActivatesAt / spawnsAt** constants — comments like `burstStart`, `ozSpawn`, `lumidouceSpawn`

---

## Plunge Frames (Characters With Plunge In Rotation)

Characters like Kazuha use plunge in their normal combat rotation. For these:

- Put the frames on the normal ability, whose `input` includes `"P"`: `plungeFrames` for the high plunge, `lowPlungeFrames` for the low one. A plunge is not an ability of its own.
- Frame data comes from `plunge.go` — look for the standard `InitAbilSlice` + overrides pattern
- The `P` key in E's `frames` = earliest frame after which a plunge cancel is available from E cast
- A plunge with its own slice after a cast (Kazuha's Midare Ranzan) goes in `plungeVariants`.

---

## Verification

**No routine KQM sheet cross-checks** (Nate's call: sheet reading costs his
time; gcsim is itself frame-counted and actively maintained). Instead:

1. **Sidecar cross-check** — `docs/curation/talents/{id}.json` carries the
   official talent tables. Every scaling value, CD, energy cost, and duration
   extracted from `*_gen.go` arrays must match the sidecar's rows (both
   derive from game data; a mismatch means a mis-index). Known trap:
   hand-counting `[]float64` block lines is off-by-one-prone — talent level
   10 = index 9 = the sidecar row's 10th column.
2. **Sanity checks**: hitmark ≤ animation length per hit; cast lengths
   plausible for the weapon type; cooldown/energy agree with kit text.
3. **Flag-and-ask**: anything suspicious → `_curatorNotes` + a specific
   question to Nate (he can pull KQM's sheet for that one case). Never
   silently adjust.

---

## Common Gotchas

- **`name` field in `hits[]` and `chargeHits[]`:** Always include a `"name"` field on each entry (e.g. `"N1"`, `"N4"`, `"Breakthrough Barb"`). Makes the JSON self-documenting and is especially useful for multi-hit normals and bow charge variants. Standard format: `{ "name": "N1", "frames": { ... } }`.
- **`C` in `hits[]`:** For sword/claymore/polearm, `C` (the charged-attack cancel window) falls back to `anim`, so write it only where gcsim overrides `ActionCharge`. Bows use `chargeHits[]` instead.
- **Multi-hit normals (e.g. N1 hits twice):** `hit` is the last hitmark (cancelling before the last hit loses damage), and `lands` lists every landing frame, first to last.
- **Hold E variants:** gcsim often has a separate frame slice with `SkillHold` action key — treat as a `variant` with its own `frames` object.
- **`summonActivatesAt` / summon `spawnsAt`:** Look for the constant (e.g. `burstStart = 82`) used to offset summon AoE. Only add if non-zero.
- **`cooldownStartDelay`:** Only needed when `SetCDWithDelay` is used (second argument non-zero). Omit if `SetCD` is used instead.
- **Bow characters:** Use `chargeHits[]` (array of `NormalHit`) instead of `chargeFrames`. `C` resolves to last entry (full charge). See `ability.ts` comments for details.
- **`ActionCharge = 500` (illegal marker):** When gcsim sets a frame slot to 500 with a `TODO: this action is illegal` comment, it means that cancel is not a valid gameplay action from that hit (e.g. C cancel from N4 on Emilie). Omit that key from the FrameMap entirely — do not include `"C": 500`.
- **Stance characters — dual plunge frames:** `plunge.go` may define two sets of plunge frame arrays (e.g. `lowPlungeFrames` / `lowPlungeFramesB`), one for base state and one for the stance. Extract both; place base frames on the regular normal ability's `plungeFrames` and stance frames on the `inStance`-conditioned ability's `plungeFrames`.
