# Attack Speed Plan

**Status:** Parked (⚓ Nate 2026-12-03). It waits on Nate's side-by-side recording of Varka with and without Gest of the Mighty Wolf, which settles §3.1. The to-do item is in `docs/todo.md` § On hold.
**Scope:** Model attack speed in the Rotation Planner's timeline, starting with Varka's signature weapon, then the characters and weapons it unblocks.

---

## 1. How gcsim models it

Read from the local checkout (`~/Code/gcsim`), whose `origin/main` was `cc504297b` at the time of writing.

- **The formula.** `internal/frames/frames.go`, `AtkSpdAdjust(f, atkspd)`: the speed is capped at 0.6, then the effective speed is `min(s, 0.1 + (s − 0.1) / 2)`, and the frame count becomes `f − floor(effective × f)`. The first 10% counts in full and anything above counts at half, so 22% acts as 16% and the ceiling is 35%.
- **It shortens how long the action lasts, not when it hits.** `NewAttackFunc` and `NewAttackFuncWithOffset` scale the cancel slice (the frames until the next action can start). The hitmarks passed to `QueueAttack` are unscaled, so damage lands at the usual frame even when the swing ends earlier.
- **It is read once, when the action starts.** `c.Stat(attributes.AtkSpd)` is taken inside the attack function; a buff that ends mid-swing does not slow that swing. (Skirk and Chasca read it lazily at the cancel; treat that as noise.)
- **Normal Attacks by default; some actions opt in.** Readers outside the plain Normal Attack: Itto's and Noelle's Charged Attacks, Wanderer's Windfavored attacks and Charged Attack, Clorinde's Skill-state attacks, Cyno's Burst attacks, Ayato's Shunsuiken, Ifa's Skill attacks, Chasca, Ningguang, Skirk, Nicole, and Columbina. The list to author from is `grep -rn AtkSpdAdjust internal/characters`.
- **"While performing Normal Attacks."** Gest of the Mighty Wolf and Tulaytullah's Remembrance gate their bonus on `CurrentState() == NormalAttackState`. The attack function runs before `SetActionUsed` changes the state (`pkg/core/player/exec.go`, `pkg/core/player/animation/animation.go`), so the check sees the previous action's state: the first Normal after a Skill or a dash runs at normal speed, and the rest of the string gets the bonus.

No community write-up of the formula turned up (a search of the KQM library found only the frame definitions), so gcsim is the source.

## 2. Design

Today the sim runs the rotation first and `buffWindows.ts` derives every buff window afterwards, in finalize. Timing never depends on buffs. Attack speed reverses that.

A buff can only speed up swings that start after it, so the sim can still walk forward in time and ask, at each swing's start, what speed the character has now. Three parts:

1. **`atkSpd` joins the `Stat` union** (`src/lib/types/ability.ts`). Sources are authored as ordinary `buff` effects, so the bars, the inspector, and the Team Builder read them through the machinery they already have.
2. **A live speed check in the sim**, consulted at each swing's start. It covers only the trigger shapes attack speed uses, all of which the sim already tracks live: always on (optionally only in the Normal Attack state), a timed window after a cast, inside a stance or field, and a stack count. The scaled length replaces the swing's cast time where `run.ts` resolves it (`resolveNormalCastTime`, and the charged and form paths for the opted-in actions). Human timing's pad is unchanged.
3. **An agreement test** asserting that the live check and the drawn `buffWindows` bars give the same speed at every swing start across the corpus, so the two evaluators cannot drift.

**Rejected:** running the sim again with the previous pass's buff windows until nothing changes. Each pass shifts later casts, which moves their buffs, so a rotation with repeated Mika Skills could need as many passes as it has casts.

## 3. Fidelity rulings

1. **Hit timing (Claude's recommendation, pending Nate's recording).** Scale the whole swing, its landings included, because the game speeds up the whole animation. This keeps the sim's invariant that a melee landing falls inside its swing (`run.ts`, the landing comment above `landSwing`). It puts landings a few frames earlier than gcsim's; Varka's N4 last hit moves about 4 frames earlier at 10%. Nate's side-by-side of Varka's N4 with and without Gest decides it.
2. **The first swing of a string (Claude's recommendation).** Follow gcsim: a bonus gated on the Normal Attack state skips the first Normal after another kind of action. The difference is a few frames.
3. **The formula (Claude's recommendation).** Follow gcsim's `AtkSpdAdjust` until a better source turns up.

## 4. Rounds

### 4.1 Engine

The `atkSpd` stat, the formula, the live check and its agreement test, Vitest fixtures checked against gcsim (the oracle, `scripts/gcsim-dump/`), and Gest of the Mighty Wolf as a weapon (JSON, icon, generated name). A new stat label is copy, proposed first.

Acceptance: Varka's `E N1CW N4sE 3[N1CW] N1sE N1` keeps its second sE inside the stance under Human timing with Gest equipped, the case `docs/rounds/varka-secret-rite-per-hit.md` left open.

### 4.2 Character wave

Mechanical curation that agents can run in parallel, with little for Nate to review. The sources, from gcsim's `AffectedStat: attributes.AtkSpd`:

- Mika's Skill (team), Ayato C4 (team), Itto's Burst and his A1 stacks, Razor's Burst, Beidou A4, Chongyun A1 (inside his field), Kokomi C4, Yun Jin C6, Heizou C1, Kaveh, Jean C2, Wanderer C1, Cyno C1, Dahlia, and Wriothesley.
- Each character's JSON already carries a note or a `reason` saying the planner does not model attack speed; those go when the effect is authored.
- Still out of reach: Rosaria C1 and Xinyan C1 trigger on crits, and Diluc C2 on taking damage, none of which the planner models.

Also in this round: an ATK Speed facet in the Team Builder's capabilities (`deriveCapabilities.ts`). Its design and copy are Nate's call.

### 4.3 Weapons (⚓ Nate 2026-12-03, agreeing with Claude's pick)

The weapon scope stays "weapons that change rotation decisions", and attack speed weapons qualify because they change timing.

- **With the engine round:** Gest of the Mighty Wolf (always on while attacking).
- **With the character wave:** Skyward Spine (always on), Skyward Blade (a timed window after a Burst), Tulaytullah's Remembrance (always on while attacking), and Song of Broken Pines (a team buff after enough hits).
- **Later:** Compound Bow (stacks on hit) and Cashflow Supervision (stacks on HP changes, which the planner does not track).
