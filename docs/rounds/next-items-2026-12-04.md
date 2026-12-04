# Next's engineering items, four rounds (2026-12-04)

Nate picked the three Next items that needed nothing from him, plus Linnea's C1 from the Queue, after the day's check-in found nothing upstream. Four stacked branches, one report.

## 1. `.claude/rules/schema.md` back under budget (`docs/schema-rules-trim`)

About 16.0k characters against a 12k budget. Most of the overrun restated each field's contract, which its doc comment in `src/lib/types/ability.ts` already holds, so those entries now point at the type. Each removed fact was checked for another home first. Three had none and stay in short form: a tick cap and `durationExtensions` do not compose (Collei), what an `onStack` damage, shield, or buff does at the fire, and Ifa's `terminatesOnSwap: false`. After this record's two new entries it is about 11.5k.

## 2. The flaky "brand holds still" e2e test (`fix/scene-decode-flake`)

It failed 13 of 20 repeated runs with `scene: GL mount failed EncodingError`. The image was never at fault. The test loads `/`, then navigates with a fresh `page.goto('/planner')`; if that happens while the scene is still decoding its plates, Chromium rejects `img.decode()` from the page being left, and the catch logged it as a failure.

Measured with a throwaway script against `vite preview`: eight pages in parallel that stay on the landing fail 0 of 16; the same eight navigating at once fail 5 of 8. A single page usually finishes decoding first, which is why it showed only under the suite's parallel workers.

A real visitor who leaves that early logs the same false error, so the fix is in `src/routes/(scene)/+layout.svelte`, not a wait in the test: a `pagehide` marks the page as leaving, a rejection while leaving is quiet, and a `pageshow` (the back/forward cache restoring the page) mounts the scene again. A real decode failure still logs and releases the veil. After: 20 of 20 repeated, 0 of 24 in the parallel probe, and going back after leaving mid-decode draws the scene with no error.

## 3. Illuga's C2, Aedon (`feat/stacks-spent-trigger`)

gcsim main `cons.go`: `c2Increment` per Nightingale's Song stack the burst spends, `c2Hit` every 7th (1U Geo, single target, Burst DMG, `ICDTagNone`) at 50f, `c2Reset` at the burst. `onStack` could not say it: it fires on a rising sum and spends the set, and Illuga's pool drains.

- **`onStacksSpent { key, every, icdGate? }`**, a fourth proc trigger (`sim/procs.ts`). The count lives in `CharState.spentSinceGrant`: the `onHit` spend raises it and reports before and after through a callback, and a cast's grant of the key clears it. `notifyStacksSpent` (`sim/aura.ts`) selects listeners (`takeSpentProcs`, one fire per multiple crossed) and hands them to `fireProc`, so the strike's application, ICD gate, and damage stream use the existing path.
- Armed for the whole rotation beside the stack-armed procs, and attributed to the ability whose stacks it counts (the burst), since Aedon "is considered Elemental Burst DMG".
- **Divergence, by design:** gcsim's strike is itself Geo Burst DMG and spends a Song when Illuga is the active character. Ours does not, because a proc's landing never reaches the stack dispatchers.
- Lint B.13l. Ability names アドン and 阿咚 from the game's text maps. The coverage index now lists his C2 as modeled.
- Not changed: the Builder's capabilities. Aedon is off-field damage, but capabilities come from ability tags, not damage effects, and Illuga carries no `coordinatedAttack` tag. Whether he should is a Builder question for Nate.

Tests (written first, failing): `procs.test.ts` "Illuga C2, Aedon" (three strikes from a full pool, the last 50f after the hit that empties it; none below C2; none before the seventh) and "onStacksSpent — the count" (checked to fail with the reset removed); `characterLint.test.ts` B.13l.

## 4. Linnea's C1 spends Field Catalog (`feat/linnea-c1-field-catalog`)

Measured before: with Columbina and Ningguang, one skill (6 stacks for 10s) drew 20 C1 bars across 26s. Nothing spent the stacks, and the buff pass's reaction gate had no stack context, so the `stacks` condition was unresolvable and drew.

gcsim #2596 `cons.go` `c1Init` keeps the pool on Linnea, spends one per Lunar-Crystallize (two at C6, `c6C1Mult`), and applies the bonus only while one is left.

- `fieldCatalog` is `scope: 'rotation'`.
- `consumeStacks` takes `onReaction`. `dispatchConsumeStacksOnReaction` expires timed-out instances, spends at the key's `CharState` home, and returns each holder's pre-spend count, which `emitReaction` stamps on the event (`ReactionEvent.heldStacks`). The buff pass's reaction gate settles a `stacks` condition against it. A count of 0 is recorded, so "none left" is definitive.
- Lint D.60: an `onReaction` spend needs a rotation-scoped key.
- **Still approximate**, noted in her data: the 10s is per grant, where gcsim refreshes one status over the whole pool; and Lumi's direct Lunar-Crystallize hits spend nothing (Million Ton Crush spends up to 5 for its 150%-per-stack bonus), because they are hits, not reactions, and that half of C1 is unauthored.

Tests (written first, failing): `buffWindows.test.ts` "Linnea C1" (six bars on the first six reactions and none after; at C6 all eight inside the 10s; none below C1); `characterLint.test.ts` D.60.

## Found on the way

- `e2e/team-builder.spec.ts` "under No repeats, a pick of another team's member takes two clicks" timed out once under the full Chrome suite and passed on retry, then 10 of 10 alone. An intermittent timeout under load, not a regression from these rounds.
