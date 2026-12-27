---
paths:
  - 'src/lib/types/**'
  - 'src/lib/data/characters/**'
  - 'src/lib/utils/characterLint*.ts'
  - 'src/lib/utils/frames.ts'
  - 'src/lib/sim/states.ts'
  - 'src/lib/sim/summons.ts'
  - 'src/lib/sim/thresholds.ts'
  - 'src/lib/sim/accrual.ts'
  - 'src/lib/sim/cooldownReduce.ts'
---

# What the schema's fields mean

Budget: about 12,000 characters. Each entry: what the field claims, the rule that keeps it honest, and where the reasoning lives. A field's full contract is its doc comment in `src/lib/types/ability.ts`; this file holds what spans fields and the traps. Authoring conventions are in `.claude/rules/data.md`.

## Timing and hits

- **`FrameMap`** is gcsim's slice shape, `{ anim, hit?, …overrides }`: `anim` fills every slot, then overrides apply. `hit` is the hitmark tier, so a normal swing is `{anim, hit}`; `hit` on an E/Q slice is a lint error. `lands` states the hits where `hit` doesn't (charged attacks, plunges, most catalyst normals). `plungeFrames` is the high plunge and the default; `lowPlungeFrames` is `lP`. gcsim's `ActionCharge = 500` is an "illegal action" sentinel and is dropped. ⚠️ `frameAt()`, `landsAt()` and `landingsOf()` in `$lib/utils/frames.ts` are the only readers: never re-inline `fm[k] ?? fm.swap`. Record: `docs/rounds/gauge-round-L4.md`.
- **`application[]`** says when a cast's own hits land and what they apply. An empty array is the positive claim that a cast applies nothing; absent means unmeasured (the character's element at the cast, provisional), and so does an absent `units` (1U). It is the nominal schedule: gcsim emits damage for hits its own ICD suppressed. Normals and summons carry no list. A gcsim Durability-0 hit is an entry with no `element`: still a landing, never deleted.
- **`nonHitting`** is the positive claim that an action lands no hit: no tint, no gauge offer, no hit record. On a skill or burst it is gated through `castLandsNoHit`, which reads the cast's `variantLabel`, never an input match. ⚠️ "Applies nothing" (`application: []`) is not this: such a cast still lands a hit. Records: `docs/rounds/lauma-charged-forms-round.md` §9, `docs/rounds/nonhitting-casts-round.md` §6.

## Abilities and effects

- **An effect hosted on a skill or burst fires for that ability's casts alone** (`hostedElsewhere`), in the buff walk and the stack dispatchers both, so a grant a sibling's casts make lives on the sibling (Vesna, Nilou's Whirling Steps). `sim/siblingCastStacks.test.ts`.
- **`Ability` / `AbilityVariant`**: `ConstellationAbility.constellationLevel` is the canonical gate. ⚠️ A variant's `effects` and `summons` replace the base ability's, never merge, so a variant restating one effect drops the rest; `summons: []` on a variant means none.
- **`Effect`** is a discriminated union gated by `Condition` trees (strict `condition-shape` lint). A shield's `label` is its in-game name (never invent one). `physical` is an element only where damage is dealt or shredded, never in a team-element gate such as `teamElementCount`.
- **`Trigger`**: before adding a member, check that an existing one doesn't already name the same instant. Two names for one instant is how `onStanceEnd` became an orphan.
- **`AbilityTag`** is a lint-enforced vocabulary.
- **`entrySkill`**: a sibling skill the swap-in casts on its own when its conditions hold and a charge is ready, never a variant (it keeps its own charge queue) and never a typed `E`. It never waits. Lint D.62; `sim/entrySkills.test.ts`. Record: `docs/rounds/intro-skills-2026-12-20.md`.
- **`summons[]`** means a thing left in the world (Oz, Guoba, Bennett's field). A shield is a state on the character, authored as an `Effect`. An instant cast's active window is `activeDuration`, deliberately not `duration`, which a dozen instant abilities carry unread.

## Summon ticks

- **A recast of a standing summon** does one of three things, read off the kit's Go: `terminatesOn: 'recast'` replaces it, `refreshesOnRecast` extends it, `standingCap` retires the oldest past a count. None means both lives tick, right only where gcsim lets them (Mona, Aino). Lint D.22d. Record: `docs/rounds/summon-recast-2026-11-29.md`.
- **`summonTick.tickCap` / `tickCapScaling`**: a count, for a series that doesn't fire `duration ÷ interval` ticks, never a time bound, so never nudge a stated `duration` to fit (Mona). Absent is right for most series. With no `firstTickDelay`, a series first fires at the interval, not at 0. A cap and `durationExtensions` do not compose (Collei is uncapped for that reason). ⚠️ Both readers honour `tickCapOf` (`collectSummonTicks` for the markers, `aura.ts`'s chain for the gauge; `run.ts` forbids unifying them). ⚠️ A sibling heal series on the same cadence must be capped too; the oracle can't see a heal. Lint D.27d. Record: `docs/rounds/gauge-round-L5e.md` §4.
- **`secondTickDelay` / `intervalCycle`**: gaps that are not one interval (Kokomi; Navia's 42/48/42f); `interval` stays the modal gap. ⚠️ Every chain steps through `tickAt` (`sim/summons.ts`) by tick ordinal, never `at + interval`.
- **A series that changes cadence** is the same series authored twice with mutually exclusive `conditions`, because the ICD group and the count move with the rate (Aino under Moonsign, Ororon at C4). ⚠️ `summonTickSeries` drops only a definitive false, so an unresolvable pair fires both: every reader of a tick series takes the same `ConditionContext`.

## Buffs, procs and stacks

- **`BuffEffect.onFieldDelay`** (Nicole): only on `target: 'active'` (lint B.14), and its waiver is a `Condition` (`activeCharFaction`, never `teamFaction`). ⚠️ Don't split a pair that shares a `stat` into two `activeCharFaction` effects: the active-target pass dedupes by stat and keeps the one authored first.
- **Radiance: Stellar Swirl** lasts 8s from each swirl, longer while a `Summon.extendsSwirlRadiance` stands (Vodyanitsa), and a later swirl replaces it. `stellarRadianceAt` reads it live, `effectiveSwirlRadianceEnds` (`sim/fields.ts`) at finalize (lint B.14f, D.59).
- **Proc triggers**: a `damage` effect with its own `application[]` on a trigger that listens to someone else's output, armed by a cast's `armedFor`, a summon's liveness or a stack, dispatched by one registry, `sim/procs.ts`. ⚠️ `icdGate` is not `procCooldown`: the cooldown says how often a proc fires, the gate how often a fire applies. Pair the gate with the stream our effect models, never with the character (the Emilie rule). Record: `docs/rounds/coordinated-attacks-round.md`.
- **`gainStacks.scope`**: a stack key names a resource, which either survives a swap (`'rotation'`, in `CharState.rotationStacks`) or does not (`'segment'`, the default, continued across a same-character `>` by `TurnCarry`). The scope decides the container, never the reader, and it is a different axis from `trigger.source`. Declare it on every grant of the key (lint D.39). Record: `docs/rounds/summon-tick-stacks-round.md` §10.
- **`onStack`**, a stack threshold, fires when the sum of `keys` reaches `count` and spends the set; a gate is a `stacks` Condition instead. A `damage` on it marks the accruing summon's lane and applies nothing (`application: []` required), a `shield` opens at the fire, and a `buff` anchors on the `stackThreshold` event. `sim/thresholds.ts` is the one reader, at the four settle points (reaction, cast, hit, tick). Lint B.16, B.13k, D.40. Record: `docs/rounds/stack-threshold-round.md` §5.
- **`onStacksSpent`** (Illuga's C2): a proc every `every` stacks of `key` its holder spends on hit, counted in `CharState.spentSinceGrant` and restarted by a cast's grant of the key. Not `onStack`, which fires on a rising sum and spends the set. Lint B.13l.
- **A reaction spends a key** through an `onReaction` `consumeStacks` (Linnea's Field Catalog), rotation-scoped keys only (lint D.60). The pre-spend count rides on the event (`ReactionEvent.heldStacks`), the only count a reaction-triggered buff's `stacks` gate can be settled against; without it the gate is unresolvable and draws. Lumi's own Lunar-Crystallize strikes spend on hit, singled out by `summonStrike.strikeName`.
- **Alhaitham's Mirrors** added `lifetimeChain`, `grantDelay`, `armedWhileStacks`, `atStacks`, `minStacksAtCast`, `opensAfter`, and `drawsStacks` (`sim/stackLanes.ts`), each documented on its type. Records: `docs/rounds/alhaitham-mirrors-round.md`, `docs/rounds/mirror-row-round.md`.
- **`gainStacks.accrual`** is continuous accrual (`sim/accrual.ts`): `amount` becomes a rate per second, polled while a shared status is live. `procCooldown` on an `onReaction` grant is honoured, but it is not how a rate is stated.

## States and stances

- **`terminatesOnAction` and `onEnd`**: a state can end on the owner's next attack or cast (never a dash or jump, per Nate) and chain into another state. A cooldown on something other than an E or Q is a named state, never a `cooldown` number, because sibling `conditions` need a name to read. ⚠️ `settleOwnerStates` runs at the top of every attack and cast branch, before the state snapshot; `computeCurrentStates` stays a pure reader. Guarded by `sim/states.test.ts`.
- **Qualified states:** `stateKey()` is the only spelling of a state qualified by its source (`duringSummon:burst`). `whileState` intersects a buff window with the holder's windows; a `state` condition is an entry test (lint D.45, D.46).
- **`summonsFollowState` + `toggle`**: one window whose occupant is re-chosen mid-flight (Furina's Ousia and Pneuma). Opt-in, because a burst variant whose stance ends mid-window normally keeps its summon. `toggle: true` names the non-default half, so never mint an `ousia`. `CastEvent.variantLabel` has three states: a string (that variant), `null` (the base), `undefined` (match by input).
- **`endsOnFill`** (Jahoda's flask): a skill stance whose end the live aura decides; it holds its holder until the end. Lint D.58; `sim/jahodaFlask.test.ts`. Record: `docs/rounds/jahoda-flask-2026-11-27.md`.
- **`cooldownStartsAtStanceEnd`** (Xilonen, Ifa) starts the clock at the stance's end. Never encode it as `cooldownStartDelay`, which means animation frames (lint D.21/D.22). Ifa's `terminatesOnSwap: false` is correct: he must land before he can swap (Nate, in game). Record: `docs/rounds/stance-cooldown-round.md`.
- **`seal`** on a burst (`SealSpec`, Anastasya) stops the swap to a sealed character and nothing else, so never model it as a pause. `directStellar` (`chargedStellar`, `directStellarAtCap`, `stellarTick`) marks the hits that cut one and lands no hit record. A hit that is itself Stellar applies no element: on a swing or a charged attack that is a mark at `frame: 0`, on a cast the `application[]` entry with `stellar: true`. Lint D.63; `sim/seals.test.ts`, `sim/stellarHits.test.ts`. Record: `docs/rounds/party-seal-2026-12-23.md`. `splitWhileSealed` on a team buff gives each character their own window as a Seal re-deals it (`sim/splitBuffs.ts`, lint B.22).

## Elements and cooldowns

- **`ElementRef`** takes a literal or `teamElementPriority`, resolved at parse time; with no context it resolves to nothing, deliberately unlike the Conditions' optimistic `null`. `teamElementRank`'s walk has a twin in `deriveCapabilities`, pinned by `teamNeeds.test.ts`.
- **The `absorbed` Condition** reads the triggering cast's lock (`CastEvent.absorbed`). ⚠️ An unknown condition `type` would draw (optimistic null), so lint refuses one. `summonTick.ownLock` and `icdPerElement` give a series its own lock and counter (Jahoda's robots). Records: `docs/rounds/absorbed-condition-2026-11-27.md`, `docs/rounds/jahoda-robots-2026-11-27.md`.
- **`NormalAbility.coInfusion`** (Varka) is offered after `infusion`, and ⚠️ the order is the mechanic: conversion-then-Anemo swirls, the reverse does nothing. It decides the input block's tint (Nate). Its counters are `${char}:${tag}:co`. `sE` is a stance's special skill; `sC` reads `specialChargeFrames`, falling back to `chargeFrames`. Record: `docs/curation/varka-two-elements-scope.md` §7.
- **`cooldownReduce`** (`sim/cooldownReduce.ts`): ⚠️ a cooldown lives in two homes (the charge queue that places the next cast, and the cast's `readyAt` that draws the ghost tail), and `reduceCooldown` moves both. An effect hosted on a skill reduces its host. A reduction that is a static team fact at the cast is a `cooldownModifier` instead. Never author a coin flip (Nate: a low-probability proc is never drawn at 100% uptime). The token blocks are the reduction's whole surface, with no bar or printed amount (Nate). Anemo Resonance applies over the roster without the full-party rule (Nate: the notation names who acts). `everyNthHit` counts hits first (Noelle's Nice and Clean). Guarded by `sim/cooldownReduce.test.ts`. Record: `docs/rounds/cooldown-reduction-round.md` §4.
- **`offFieldExtension`** (Noelle C6) follows the game's bug, not gcsim's flat extension (Nate). A buff that shares its burst's status carries `lastsForStance`. Record: `docs/rounds/noelle-kit-2026-12-27.md`.
- **`chainStage.windowFromPress`** counts the window from the press (Linnea's taps).
