# The wish tool: rounds 0 and 1 (2026-12-13)

Rounds 0 and 1 of `docs/design/wish-history-plan.md`, run on stacked branches, followed by the Timeline demo (§6). The tool's name (Wishes, at `/wishes`) and every new line of copy are held as proposals.

## Round 0: Wish odds becomes a tool of its own (§7)

Branch `round/wish-tool-move`. Wish odds left the Visualizers unchanged and became a one-tile page at `/wishes`, with its Help chapter at `/help/wishes`.

- The instrument and its libraries (`wish.ts`, `wishHistory.ts`, `xlsx.ts`, and their tests) moved with `git mv` to `src/routes/(scene)/(tools)/wishes/lib/`. Two imports still reach back into the Visualizers' kit: `chance.ts` and `InstrumentSlider.svelte`.
- The page keeps the instrument's profile id `wish`, so a saved state carries over. It keeps the Visualizers' tile chrome as well: Defaults with Undo, Copy link, and ⋯ (How it works, Report a problem).
- An old `/visualizers?i=wish…` link forwards to `/wishes` with its query string intact (an e2e test in `viz-workspace.spec.ts`). A saved Visualizers lineup that still names `wish` drops it (`workspace.test.ts`).
- Wiring: `TOOLS` and `TOOL_PATHS` gain `/wishes`, along with `seo.ts`, the sitemap, the Help chapter, and the help-shots script.
- Stand-ins, each marked `TODO`: the phone tile borrows the Visualizers' art (`observatory`), and the feedback form files `/wishes` under the Visualizers.

## Round 1: the banner archive (§3)

Branch `round/banner-archive`, stacked on round 0.

- `src/lib/data/banners/banners.json` holds 225 banners from 1.0 to today: 109 character, 108 weapon, and 8 Chronicled. Each lists its version, name, start and end, the zone those times are on, and the featured 5★ and 4★ items. It was built from Paimon.moe's `src/data/banners.js` (MIT, commit `159bc5b`, credited in `THIRD_PARTY_NOTICES.md` and `COPYRIGHT.md`). Each entry was then checked against Fandom's Wish/List and the banner pages.
- `wishes/lib/banners.ts` gives `bannerAt(kind, time, utcOffset?)`. With a server offset the windows are exact. Without one, it answers only when a single banner fits every server, which leaves the one real ambiguity (2.6's end moved to 2.7's update on 2022-05-31) unanswered.
- The sources disagreed in four places. The wiki won each time, and the tests pin all four:
  1. The 2025-07-08 weapon banner featured Lumidouce Elegy, not Calamity Queller.
  2. "The Heron's Court" takes its apostrophe.
  3. The 2026-02-25 Chronicled Wish is version 6.4.
  4. Times of day are the wiki's.
- Heavenlit Prophecy (the wiki's "Lightrace Wish") is Chronicled: a Chronicled Wish under another name, sharing its pity (⚓ Nate, after the round).
- `scripts/audit-banners.mjs` diffs the archive against the wiki and names any new phase. The daily check-in runs it (step 1f′). On the day of the build it reported "Compared 225 archive banners with 225 on the wiki. They agree."
- A scratch check ran the newest Paimon.moe export (1,751 character, 194 weapon, and 101 Chronicled wishes) through `bannerAt`. Every wish landed on the banner the export itself names.

## The Timeline demo (§6)

Drawn in the private "Wish history proposal" artifact, under the Chases, from the 2026-11-10 export and the archive's character phases. Phase times are on the Asia server's clock. It settles the plan's open question like this:

- **By date** is the default. A ten-pull lands within seconds, so at whole-history scale each session is a vertical step with its 4★ dots stacked on it. Flat runs between sessions read as held pity. A strip along the floor marks a held guarantee, which shows as a flat stretch across banners.
- **By wish** gives every wish the same width. The climbs become even ramps with the 4★s spread along them, and a banner nobody wished on collapses to nothing.
- The unit you point at is a **session**: wishes on one banner less than two minutes apart. The readout names the date, the wishes, the pity before and after, any 5★ with how it went, the banner and version, and the 4★ characters.
- A dashed line marks soft pity (74). The Chases dropped their soft-pity band, so the line is the only marker of it here.
