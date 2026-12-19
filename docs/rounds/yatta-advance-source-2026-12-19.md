# The advance source: Yatta behind genshin-db (2026-12-19)

## Why

Patch 7.3 went live on 2026-12-16 and genshin-db still had no 7.3 data three days later (npm 5.2.15, published 2026-11-05; the repo's last commit was 7.2's). genshin-db is the first step of every ingest, so the new characters waited on one volunteer project. Nate asked for an advance source, and ruled that a kit can be prepared from twelve days before its patch: the official livestream announcing it airs on the Friday night before the patch's Wednesday (7.3's on 2026-12-04). A first cut used ten days, before Nate checked the livestream's date.

## Sources scouted (2026-12-19)

- **Yatta (gi.yatta.moe, Project Amber's successor):** both 7.3 characters, in English, Japanese, and Simplified Chinese, with the game's `{paramN:F1P}` templates and per-level numbers, the same shape genshin-db has, plus a `region`. Its avatar list lagged its per-character records, so IDs come from lunaris. Chosen.
- **lunaris.moe:** both characters in its live 7.3.0 build, with per-hit ICD, gauge, poise, and particles, but display strings rather than parameters, and no Japanese. Used for IDs and as the cross-check.
- **Fandom:** pages for both, as wikitext. Reading, not data.
- **Passed over:** Hakushin (gi.hakush.in did not resolve), Honey Hunter (403 to scripts), genshin.dev (521), Enka (identity only).

## What changed

- `scripts/lib/yatta.mjs`: reads one character from Yatta and returns genshin-db-shaped records. Markup becomes genshin-db's (a linked term bold, other colour dropped, the PC wording of a layout token, the closing italic line split off as flavor text). `releaseGate` refuses a character until twelve days before its patch; the patch and its version come from `season-dates.json`, counted on past the newest one with a curator note.
- `scripts/ingest-character.mjs`: genshin-db first, Yatta when genshin-db lacks the character; `--source=` forces one.
- `scripts/lib/yatta.test.ts` (and `scripts/**/*.test.ts` in Vitest's include): the gate's dates and the text conversion.
- The ingest and check-in skills, `data.md`, `scripts.md`, and `release-calendar.md` say so.

## Verified

- Stubs and sidecars built from both sources for 27 characters (1.0 to 7.2, including alternate-sprint kits and the 7.x cast): identical text, numbers, and structure. The only differences were blanks genshin-db leaves (region for Skirk, Aloy, Zibai, where Yatta's value matches the corpus) and release labels for patches older than `season-dates.json`, which Yatta leaves unset.
- Anastasya and Danica ingest from Yatta (patch 7.3). Their 70 sidecar rows that lunaris also prints agree at talent level 10, up to the game's one-decimal display rounding.
- The stubs were not committed: a bare stub fails the gates by design, so they go in with the kit round.

## For the kit round

- Danica's skill has two cooldowns (Will to Protect 16s, Skill 18s); the stub took the first.
- Japanese and Chinese ability and game names come from genshin-db and the cached text maps today (`generate-game-names.mjs`, `generate-ability-names.mjs`); Yatta carries both languages, which the recipe review can weigh.
