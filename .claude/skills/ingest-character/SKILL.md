---
name: ingest-character
description: End-to-end recipe for ingesting and curating a new Genshin character (or upgrading a stub) — the patch sweep, a genshin-db or Yatta stub, web research, the engine check, effect authoring, gates and languages, frames follow-up. Use when a new character releases, when asked to "ingest"/"curate" a character, or for batch curation waves.
---

# Ingest and curate a character

The pipeline that takes a character from "patch announced" to "tool-ready, verified, honestly labeled", with Nate's part kept to one diff review and the image assets. Judgment calls are agent work; scripts handle the deterministic edges; the gates make autonomy safe.

A patch does two things: it adds characters, and it revises existing ones. Stage 0a turns a patch into a work list, and the new characters are only one column of it.

Read before authoring anything: `docs/curation/tier-c-guide.md` (conventions) and the JSDoc in `src/lib/types/ability.ts` (the authority for every shape). This file summarizes shapes; where it and the JSDoc differ, the JSDoc wins and this file gets fixed. The design behind the pipeline: `docs/curation/data-quality-plan.md`.

⚠️ The gates check what is authored, never what should have been. A kit authored against a stale idea of the schema passes every one of them, so read the JSDoc, not memory.

## Stage 0a: the patch sweep

The sweep reads genshin-db, so it runs when genshin-db has the patch. Check first: `npm view genshin-db version`, and whether that version covers the patch (the check-in tracks this).

**genshin-db has the patch:**

```bash
npm install genshin-db@latest
node scripts/audit-genshin-db-text.mjs --write   # → docs/curation/genshin-db-text-diff.md
```

**genshin-db does not have it yet:** skip to Stage 0, which takes the new characters from Yatta. Add a to-do item to `docs/todo.md` to run this sweep for the patch when genshin-db publishes it; the check-in raises it then. Revised kits stay unseen until it runs.

⚠️ A genshin-db bump is not additive, and no other check notices. `audit-genshin-db-diff.mjs` covers scalars (energy cost, cooldown, identity), so a reworked passive whose numbers didn't move passes it; `characterLint` checks shape, not prose. One measured bump added 2 characters, revised 11 existing kits, and removed 2, with a corpus-wide mechanic (Stellar Swirl) visible to no other check.

The report sorts the patch into three work streams. Do them in this order, because a corpus-wide mechanic usually needs its schema before any single character can use it:

1. **↻ Revised entries:** re-read the kit and re-author deliberately. Read the mechanic delta column: a uniform keyword delta across many characters is usually one mechanical edit repeated. Confirm by reading two before assuming the shape of the rest.
2. **🆕 New characters:** the pipeline below, Stages 0 to 4.
3. **⚠️ Removals:** a scope signal, not a deletion order. Never drop corpus data on a removal alone.

Re-authoring revised characters is its own round, never a side effect of ingesting a new character. Land the sweep as a report first, then take the rounds one at a time.

When the sweep runs after a Yatta ingest, also run `node scripts/generate-game-names.mjs`: it names each character genshin-db now covers, whose line in `src/lib/data/gameNamesAdvance.json` is then deleted.

Travelers are out of scope for this recipe (Nate's ruling). Element splits are hand-built and the generator refuses them, so a Traveler is its own pass, never a wave member. The sweep still lists `traveler<element>` when its text moves; route it out.

## Stage 0: stub and sidecar

```bash
node scripts/ingest-character.mjs "Character Name"
npm run generate-character-index
```

The script reads genshin-db first. When genshin-db lacks the character, it reads Yatta (gi.yatta.moe), the advance source, and says so (`from Yatta (patch 7.3)`); `--source=yatta` or `--source=genshin-db` forces one. Both come from the game's data files, and `scripts/lib/yatta.mjs` converts Yatta's markup to genshin-db's form, so the stubs match.

- **No leaks** (Nate's ruling): a character can be prepared from twelve days before its patch, once the official livestream has announced the kit. The script refuses an earlier one (`releaseGate`, `PREP_WINDOW_DAYS`). The rule and the dates: `docs/library/game/release-calendar.md`.
- A Yatta ingest also writes the character's Japanese and Chinese names to `src/lib/data/gameNamesAdvance.json`, which the game-names table reads until genshin-db has them. Commit it with the kit.
- A Yatta stub carries `_curatorNotes` to re-run the text audit when genshin-db catches up, and to check a `release` counted past the newest patch in `season-dates.json`.

It produces `src/lib/data/characters/{id}.json` (identity, sectioned kit text, cooldown, duration, and energy parsed from talent labels) and `docs/curation/talents/{id}.json` (per-level scaling tables, plus `extraPassives`, the passives left out of the character JSON).

⚠️ The `extraPassives` split is positional, not semantic: `passive1` and `passive2` go into the JSON, `passive3` and `passive4` to the sidecar, whatever they say. A `passive4` is usually minimap utility, but a `passive3` can be load-bearing (the "Stellar Jubilee" converter passives that make Odette and Alyosha Stellar enablers sit there). Always read `extraPassives` before authoring.

- Heed every `_curatorNotes` line the generator emits (multi-valued cooldown labels and the like).
- The script refuses to overwrite without `--force`. Never `--force` a curated character.
- genshin-db often has no `region` (Yatta does). Without one, `characterIndex.test.ts` fails, and every Region chip hides the character. Add it with `jsonc-parser` `modify`; ask Nate for the nation, and someone from outside Teyvat is `"Other"`.

A stub is a step inside the ingest, never the end of one (Nate's ruling). The same round runs Stages 1 to 3 and authors everything but the frames; only Stage 4 waits for gcsim. The stub carries `meta.ingestStub: true`, and `characterIndex.test.ts` fails until Stage 2 removes it, so a stub is committed with its kit, never alone.

Until frames land, the character goes in `FRAMELESS_EXEMPT` in `src/lib/utils/characterLint.test.ts`. The tools then report the kit honestly: the Team Builder shows its capabilities with the "frame timing not curated" marker, and the planner draws generic cast times.

## Stage 1: research

Research the kit's mechanics before touching effects: who each ability heals, shields, or buffs (exact targets), constellation and ascension gates, conditions (stance, field, HP thresholds, team composition), durations, tick cadences, and snapshot behavior. Sources that read well as pages: the official wiki, KQM character guides, Hakushin, Ambr, and lunaris.moe (per-hit ICD, gauge, and particles). Cite what you verified. KQM's frame sheets are Stage 4's business, and gcsim covers them there.

## Stage 1b: the engine check

Before authoring, list every kit clause the engine cannot describe: a trigger with no `Trigger` member, a state the sim has no word for, something the timeline cannot draw. Read the vocabulary in `src/lib/types/ability.ts` and `docs/curation/engine-capability-rubric.md` (re-derive the rubric first; it is a snapshot of what the engine can show, and it goes stale).

For each clause on the list:

- **It moves a window, a timing, or who can act:** it needs an engine round, and the kit waits for it. Skipping the mechanic instead, because it is costly and wouldn't change how anyone plays, is Nate's call each time. Split the ingest into rounds: one engine round per mechanic, then the kit round, which authors against the new shapes. Never land the kit first with the clause in `_curatorNotes`: the Team Builder would then claim what the timeline never draws.
- **Otherwise:** the kit text stays in the host `description` and the numbers in `_curatorNotes`, as for any effect the vocabulary cannot say.

Each engine round:

1. Gets its right answer before any code. Where gcsim has the character, mirror gcsim's model (a local pull or an open PR, as in Stage 4). Where it has none, the answer comes from Nate's in-game testing, so the round opens with a short list of exactly what to time or record in game. The character trials have every new character, and counts follow `docs/curation/frame-counting.md`.
2. Starts with a design talk with Nate when the mechanic shows on screen (a new lane, mark, or state on the timeline). That part is his call; build it and let him look.
3. Ships its Vitest tests from that right answer, failing first, as any new mechanic does.

## Stage 2: effect authoring

Author `effects[]` and `tags[]` per the conventions:

- **Values at talent level 10** from the sidecar; percentages as percentage points (`"scaling": 309.66` is 309.66% of `stat`); flat portions in `flat`.
- **Buffs:** whole-number values; stat-scaled buffs in the BuffValue scaling form (`{"type":"scaling","stat":"baseAtk","ratio":77.4}`); `source` and `snapshottable` required (research KQM; default `false` with a `_curatorNotes` line when genuinely unsure).
- **Tags** are the coarse capability signal (`heal`, `shield`, `summon`, `taunt`, `coordinatedAttack`, `cleanse`, `grouping`): tag first, and the effects add the detail.
- **Never fake timing.** Tick intervals and durations only when stated in the kit text or verified; otherwise author the on-cast portion and flag the rest in `_curatorNotes`. `~?s` for unknown durations.
- **`_curatorNotes`** for effects too situational to model (aura-dependent procs, enemy-state dependencies): visualize decision-relevant mechanics, note the rest.
- **An effect states when it fires.** `manual` is retired (lint B.18): name the in-game source, one effect per source (`docs/rounds/manual-trigger-retirement-round.md`). If no trigger can say when, the effect does not exist; see Stage 1b.
- **Conditions** per the `Condition` JSDoc. ⚠️ `teamElementCount` counts non-holder members only (Gorou is Geo, so his one-Geo tier is unconditional).
- **`constellationLevel`** on a constellation entry is the gate, applied at collection (`effectSourcesAtConstellation`); an effect hosted there needs no constellation condition of its own unless its gate differs.

### Caveats: name the pixel

A `caveat` exists only to repair confusion on screen. If you cannot point at a bar, marker, tick, or printed value that is wrong, approximate, or conspicuously missing, it does not exist.

- A general fact about the game is never a caveat, and an under-claim is an omission, not a divergence. No window means no row, which means nothing to repair.
- ⚠️ Only on an ability-shaped host (ability, passive, or constellation entry; lint E.28). The defect is positional, so `orphanedSchema` cannot see it: an effect-level caveat renders to nobody.
- Never "add it manually": no trigger reaches a surface that way.
- At most two sentences and about 180 characters, with no curator-speak (lint E.26 and `scripts/caveat-lint.mjs`); technical reasoning goes in `_curatorNotes`. Style: `docs/curation/caveat-style-guide.md`. Open items: `docs/curation/caveat-open-items.md`.

### Shapes a new kit often needs

Each is a field a new kit plausibly needs; the JSDoc is the authority.

- **A shield is an `Effect`, never a summon.** `summons[]` means a thing left in the world. An instant cast's active window is `activeDuration`, never `duration` (no accessor reads `duration` there). A `shield` effect carries `label`, its in-game name; never invent one, and the lane's generic "Shield" is the honest fallback. ⚠️ A `shield` on a passive or constellation entry fired `onCast` must bind `trigger.ability` (lint B.8a), or it fires on both casts.
- ⚠️ **A variant's `effects` and `summons` replace the base ability's, never merge.** A variant restating one effect drops the rest, and `summons: []` means none. Tap and hold kits are where this bites.
- **Both `summons[0]` and `summons[1]` resolve.** Two summons on one ability are real (Ineffa, Citlali, Furina).
- **`summonTick.icdGate`** (`'none' | IcdWindow`, lint D.27b): how often a tick applies, distinct from how often it fires. Absent means standard. ⚠️ Declared on the trigger, not the summon.
- **`summonTick.tickCap` and `tickCapScaling`** (lint D.27d): a count, never a time bound, and only when the count is not duration ÷ interval. ⚠️ A sibling heal series on the same cadence must be capped too: one gcsim task emits both, and the oracle cannot see a heal. A cap and `durationExtensions` do not compose.
- **A tick series that changes cadence** is the same series authored twice with mutually exclusive `conditions`, never an interval override (the ICD group and the count move with the rate). ⚠️ An unresolvable condition does not abstain: it fires both.
- **A coordinated attack** is a `damage` effect with its own `application[]` on a trigger that listens to someone else's output: `onHit`, `onReaction`, or `whileNormalAttacking` (summon-hosted only, lint B.13c), armed by `armedFor` or the summon's liveness. ⚠️ A proc's `icdGate` is not `procCooldown`. `docs/rounds/coordinated-attacks-round.md`.
- **`BuffEffect.onFieldDelay`** (lint B.14): how long the receiver must have been on field. Only on `target: 'active'`; its waiver is a `Condition`.
- **`NormalAbility.chargedIcdWindow`:** a measured `(frames, every)` pair, and data, never a weapon-type branch. ⚠️ Frames here, seconds in `summonTick.interval` (lint A.4b).
- **`cooldownStartsAtStanceEnd`** (lint D.21, D.22): the cooldown clock starts at the stance end. Not `cooldownStartDelay`, which is animation frames.
- **`endsStance`** (lint D.47): a cast that ends its caster's stance (gcsim `DeleteStatus` of the stance key inside another cast), `at` frames from the cast start or `'castEnd'`, with optional `conditions` read after the cast's own `gainStacks`. Zibai, Nilou, Wanderer.
- **`CharacterData.enablesReactions`:** the Stellar enabler model. One enabler in the party converts the base reaction party-wide, per reaction (a Swirl enabler does nothing for Conduct). `docs/library/game/stellar-reactions.md`.
- **A stack threshold** (a `Trigger` that fires when the sum of `keys` reaches `count`): a party-wide count that releases or fires something (Columbina's Gravity). `docs/rounds/stack-threshold-round.md`.

⚠️ A field with no consumer fails `orphanedSchema.test.ts`. On failure, wire it, retire it, or add it to `INERT` with a reason. It cannot see partly-wired data, so green is not proof.

## Stage 3: fixture, gates, and languages

1. **Write the capability fixture entry before running the audit:** the character's expected heal, shield, off-field damage, and buff facts go in `scripts/capability-expectations.mjs` from your research, not from the data you just authored (an expectation copied from the data cannot catch the data's gaps). Flag an uncertain entry `confidence: 'check'`.
2. **The other languages.** Japanese and Chinese both have tests, whether or not a locale is open yet.
   - Character names: `generate-game-names.mjs` runs on every build. A Yatta character's names come from `gameNamesAdvance.json` (Stage 0); `gameNames.test.ts` fails when a name is missing.
   - Ability names: refresh the text maps when the patch is newer than the cache (`node scripts/localize-endgame.mjs --refresh`, into the gitignored `assets-src/textmap/`), then run `node scripts/generate-ability-names.mjs`. A part it lists as missing gets a `BY_HAND` line citing the game's text. `abilityNames.test.ts` checks.
   - Kit notes: for each locale, `node scripts/kit-notes.mjs todo ja` (and `zh`) lists every new caveat and `notModeled` reason; draft them from `docs/text/terms-ja.md` and `docs/text/terms-zh.md`, then `merge`. `kitNotes.test.ts` checks.
3. **Regenerate the index** (`npm run generate-character-index`). ⚠️ Any later char-JSON edit that changes identity or derived capabilities needs it again, or the drift test fails.
4. **Run the gates**, all green: `npx vitest run` (characterLint, the parse smoke, derivation, index drift, `orphanedSchema`, constellation gating, the roster parser invariant, and the language tests), `npm run check`, `npm run lint`, and `npm run build`. The production build is the real gate: `characterLint` must stay free of runtime imports, and only the build sees that break.
5. **Run the audits**, which generate review candidates and never fix anything:

```bash
node scripts/audit-capabilities.mjs --write     # vs the fixture; yours should resolve
node scripts/audit-data-outliers.mjs --write    # decimal-form leaks, resShred sign, placeholder zeros
node scripts/audit-capability-sweep.mjs --write # vs wiki categories and in-game roles
node scripts/audit-genshin-db-diff.mjs          # scalars only, and blind to a Yatta character
```

Commit the refreshed `docs/curation/capability-audit.md` with the work.

## Stage 4: frames (gcsim first)

⚠️ Frames flip `isCurated`: the character leaves the Team Builder's "not yet curated" bucket the moment they land, and a frame-curated kit with no team-facing effects reads as "provides nothing", which is false. Never land frames on a kit whose Stage 2 effects aren't authored.

### Locate the source

The character is frameable if any of these hits. Never conclude "no gcsim" from a stale local checkout.

1. **Refresh the checkout:** `git -C ~/Code/gcsim pull --ff-only origin main`, then `ls internal/characters/<gcsim-name>/`.
2. **Search open PRs:** `node scripts/audit-gcsim-prs.mjs` lists them for every frameless or PR-sourced character. A PR whose files include `internal/characters/<name>/attack.go` is an implementation; one touching only `asc.go` or `shield.go` is a fix to a character already on main. Check the PR head out in the clone and run the writers below against it (`git -C ~/Code/gcsim fetch origin pull/<PR#>/head:pr-<PR#> && git -C ~/Code/gcsim checkout pr-<PR#>`, then `git -C ~/Code/gcsim checkout main` afterward). ⚠️ Read the PR's review thread first: an `InitAbilSlice(733)` can be a summon's lifetime standing in for an animation, and "Placeholder using DMC frames" means no frames at all. Note in `_curatorNotes` that the frames came from an unmerged PR (#N).
3. **Neither hits:** no gcsim source yet. Author everything else (Stages 1 to 3) and leave the character in `FRAMELESS_EXEMPT`. Without `application[]`, the character applies its element at the cast instant, marked provisional and listed in `docs/curation/gcsim-frames-diff.md`.

### Extract

Never hand-read the Go source. `scripts/gcsim-dump/main.go` links gcsim as a library and reads the resolved values (the cancel slice is `action.Info.Frames(next)`, and the animation length is its index 0).

```bash
node scripts/audit-gcsim-frames.mjs --char <id>                  # what gcsim says vs what we ship
node scripts/migrate-frames-shape.mjs --seed --write --char <id>  # FrameMaps
node scripts/migrate-application-schema.mjs --write --char <id>   # application[]
```

- `--seed` is what gives a frameless character its FrameMaps: it creates a slot wherever the dumper has a covered reading (N1 to Nk, C, P, lP, E, Q, and a conditioned sibling through its `drivers.json` row), and deletes any seed it could not fill. It creates no variants (a hold form such as `hE` is hand-read, with an `input` and a `label`), and it does not write `cooldownStartDelay` (read `SetCDWithDelay`'s third argument).
- ⚠️ A new character needs `anim`, `hit`, and `application[]`, and only the first is checked. Read the written `application[]` against the source before committing: a capture behind a prerequisite also sees the prerequisite's own summon ticking, and a hit gcsim authors with no `Durability` is listed but applies nothing.
- A mode the default capture cannot reach (a stance, a hold, a chained press) gets a row in `scripts/gcsim-dump/drivers.json`. The corpus's own `conditions` derive most of it; only "what puts the character into that state" needs a human. Score the row before keeping it: one that does not beat no-prerequisite is a regression.

### Shape reminders

- **`anim` is the fallback, not `swap`.** gcsim fills every slot with the animation length and applies overrides, of which `ActionSwap` is one. `frameAt()` in `$lib/utils/frames.ts` is the only resolver; never inline `fm[k] ?? fm.swap`.
- `hit` fills E, Q, D, J, and swap from `InitNormalCancelSlice`'s hitmark, so a normal swing is two numbers (`{anim:35, hit:24}`). It is a lint error on an E or Q slice.
- ⚠️ `plungeFrames` is the high plunge (`P`, `hP`) and the default; `lowPlungeFrames` is `lP`.
- gcsim's `ActionCharge = 500` is an "illegal action" sentinel, not data. Drop it.
- `application[].units` is authored. Absent means unmeasured, which defaults to 1U and shows the provisional foot on the aura lane, so measure it.
- An empty `application[]` is the positive statement that a cast applies nothing; an absent one means unmeasured. Keep them distinct.
- Normals carry no `application[]` (their hitmark is `frames.hit`), and neither do summons (`interval` and `firstTickDelay` say it).
- ⚠️ A `× 1` row in `gcsim-frames-diff.md` §5 is not a cadence: it can be the cast's own single hit, which belongs in `application[]`.

### What the oracle cannot settle

A green diff is not proof of these: `chargedIcdWindow` (no fixture spams a polearm Charged Attack; measure in a scratch check), any condition the dumper cannot reach (it runs one character at C0 in an empty core, so team and constellation branches are invisible), and a heal series (a heal leaves no damage event). Re-measure a suspect series in the isolated core before blaming it: a second character in a fixture can make one character's cadence look wrong.

Read `_curatorNotes` before overruling anything. The corpus's frame notes have repeatedly known more than the extractor (Albedo's N5 documents a gcsim typo).

### Verify and finish

1. **Sidecar cross-check:** every scaling, cooldown, energy cost, and duration in gcsim's `*_gen.go` arrays matches `docs/curation/talents/{id}.json`. Both come from game data, so a mismatch means a mis-index. ⚠️ Talent level 10 is index 9, the sidecar row's tenth column; hand-counting `[]float64` lines goes off by one.
2. **Sanity:** hitmarks within the animation length, cast lengths plausible for the weapon type, cooldown and energy matching the kit text.
3. **Flag and ask:** anything suspicious goes in `_curatorNotes` with a specific question to Nate, who can pull KQM's sheet for that one case. Never adjust silently.
4. Remove the character from `FRAMELESS_EXEMPT` (the frame-coverage prune check in `characterLint.test.ts` enforces it).

The `gcsim-frames` skill is the fallback, for characters with no gcsim source and for reading a PR by hand.

## Stage 5: images (Nate)

Ask Nate for all three of `static/assets/characters/{full,circle,side}/{id}.webp`. Until they land, `hasAvatar()` renders initials and nothing breaks. After they land, `npm run generate-newfit` refreshes the availability manifest (it also runs on predev and prebuild).

## Batch mode

Several characters fan out as parallel agents, one character JSON each. Agents never regenerate the shared index or edit shared files; the orchestrator does the fixture entries, the advance names, the index, the language tables, and the final gate run. See the curation-wave pattern in `docs/curation/data-quality-plan.md`.

## Non-negotiables

- Honesty over coverage: a missing capability reads as "unknown", never "no", and a kit without frames stays marked until it has them.
- Every ingest authors the kit (Stages 1 to 3) in its own round, after any engine rounds it needs. A bare stub never ships (`meta.ingestStub`, checked by `characterIndex.test.ts`).
- The capability fixture is ground truth from game knowledge: extend it with every ingest.
- Every commit leaves the full gate suite green.
