# The uncurated kits (2026-11-30)

Branch `data/uncurated-kits-2026-11-30`. Nate asked for Vodyanitsa's kit after an NGA player asked
what 技能组尚未适配 ("kit not yet curated") meant on her card, and then for every uncurated kit to get
the same pass. Five kits read as uncurated. Mitya, Valeriy, and Lohen had their effects from ingest
and lacked only gcsim frames. Vesna and Vodyanitsa were bare stubs from 7.1's ingest. Three agents
ran in parallel worktrees, one per job, each editing only its own characters. The shared files
(index, fixture, names, kit notes) landed in one commit afterwards.

The process fixes that came out of this are on their own branch, `chore/gcsim-prs-no-stubs`: the
check-in now reads gcsim's open PRs every day (`audit-gcsim-prs.mjs`), and a bare stub can no
longer ship (`meta.ingestStub`, checked by `characterIndex.test.ts`).

## 1. Vodyanitsa: the full kit, with frames from gcsim #3274

gcsim has her in an open PR, #3274 (head `42ae2e986`), with frames, ICD, durability, and A1–C6. The
three writers ran against an archive of that head, so the shared clone was never checked out. Seven
of seven FrameMaps match, and so does the Horn's cadence (224f, then every 176f, five attacks). She
leaves `FRAMELESS_EXEMPT`, and her notes name the PR so the writers are re-run when it merges.

Authored: the skill's Hydro and Cryo RES shred and the Horn of Spring's Call (Hydro attacks and
active-character heals), A1's Anemo shred on Stellar Swirl while the Horn stands, C1's party flat ATK,
C2's active CRIT DMG and +9s, and C6's party CRIT DMG, DMG Bonus, and Stellar Swirl elevation.

Not modeled: A4's flat damage (Lead Vocal and Chorus), anything that needs a Wandering Vortex (the
engine has no vortex), and A1's +4s on Radiance: Stellar Swirl (`RADIANCE_SWIRL_F` is a fixed 8s,
and making it depend on another character's summon isn't small).

gcsim versus the text, no testing noted: gcsim's skill status lasts 1042f (17.37s), the text 16s. The
text is followed. The Horn count agrees either way; the heal count doesn't (10 drawn, gcsim 11).
Re-check when the PR merges.

## 2. Vesna: the full kit, from the game's text

gcsim has nothing for her (main or PRs), so she stays frameless. Sources: genshin-db 5.2.15 and the
game's Extra Effect tooltips through Ambr.

Authored: Armed for Action as a skill stance with an Anemo-infused normal, Windborne Sword as a
sibling skill that ends the stance on the fifth cast (sixth at C1), A4's Truth Prevails (ATK% and EM
by team elements, on Stellar Swirl), Jubilee, C1, C2, C4 (A4 tripled), and C6's elevation.

Data gaps, each a `TODO: data gap` in `_curatorNotes`: the wind pinion's application, Sword
Essence's rates, Windborne Sword's cooldown, whether the mode ends on swap, and whether Truth Prevails
counts Vesna herself. Left out: C6's Transpose (needs a post-cast state), Spirit Blades as summons (no
lifetime stated).

## 3. Mitya, Valeriy, Lohen: the audit

- **Mitya:** already right. The Beacon count still waits on stated rates.
- **Valeriy:** A1's Impact Momentum now accrues from the active character's Electro hits during the
  Shells (capped 100, or 130 at C4), and Offensive Directive's Radiance gate reads `inPolestarField`,
  so the ordinary bar draws in a Conduct team. Still missing: the per-burst grant cap, excluding his
  own hits, and A4's same-stat collapse (`dedupByStat`).
- **Lohen:** A4 now goes to its two recipients (Lohen and the reactor, from another party member's
  reaction, Stellar forms included), and C2 follows the Evilsbane Blade chain instead of drawing from
  every cast. Two caveats retire with the fixes.

## 4. Found on the way

- **`BuffEffect.constellationScaling` has no reader.** Only the `gainStacks` and summon paths read
  their own. A buff authored with it shows its base value at every constellation: Illuga, Varesa, and
  Linnea at least, of 17 characters that author the key somewhere. `orphanedSchema` can't see it,
  because the key name is read elsewhere. A fix round, with a failing test first.
- **PR-sourced frames that went stale** (from `audit-gcsim-prs.mjs`'s first run): Linnea's PR #2596
  has moved since her frames were taken, Nefer's source PR #2587 closed in favor of #3045 and #3285,
  and Illuga merged into gcsim's main in September while still tagged `gcsim-pr`.
- The e2e uncurated bucket went to 0, as its note predicted.

## 5. Copy

Five new English strings, held for Nate as a proposal: Vodyanitsa's A4 reason and C2 caveat, and
Vesna's Windborne Sword caveat, A1 reason, and C2 caveat. Their Japanese and Chinese drafts use the
game's terms from the text maps.

## 6. Gates

Vitest 3152 passed, svelte-check 0 errors, lint clean, build green, Chrome e2e 73 passed. Both
engines run before the merge.
