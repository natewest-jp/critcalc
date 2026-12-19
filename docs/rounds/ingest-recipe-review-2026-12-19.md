# The ingest recipe review (2026-12-19)

## Why

The `ingest-character` skill predated the languages and Yatta, and had no step for a kit that needs a mechanic the engine lacks. Version 7.3's two characters need three such mechanics (Anastasya's and Danica's intro skills, and Anastasya's party freeze), and neither kit is in gcsim. Nate asked for a walkthrough of what was outdated, with one recommendation for each change, and approved Claude's plan: the recipe rewrite first, then an engine round per mechanic, then the kit round.

## What was outdated

- **Languages.** The recipe named only Japanese for kit notes, though `kitNotes.test.ts` checks Chinese too. A character's own name in other languages came only from genshin-db, through `generate-game-names.mjs`, which rewrites its table on every build. So a Yatta-sourced character would fail `gameNames.test.ts`, and a hand-added name would be overwritten. The recipe also never said to refresh the cached text maps before generating ability names.
- **Yatta.** Stage 0 described it, but Stage 0a still assumed genshin-db first, and said nothing about the patch sweep waiting for genshin-db.
- **New mechanics.** The recipe covered only a corpus-wide mechanic (schema first), not one character's kit needing a mechanic the engine cannot describe.
- **Upkeep.** The currency banner pointed at CLAUDE.md sections that no longer exist and at a retired memory, a note about the `gcsim-frames` skill was no longer true, and much of the file was dated history and capitals for emphasis, against the instruction-file rules.

## What changed

- `src/lib/data/gameNamesAdvance.json` (new): a Yatta ingest records the character's Japanese and Chinese names there (`scripts/lib/yatta.mjs` reads them from Yatta's `jp` and `chs` records, `scripts/ingest-character.mjs` writes them). `generate-game-names.mjs` uses a line only when genshin-db has no name, and warns when genshin-db has caught up so the line can go. The build never fetches.
  - Rejected: fetching Yatta from `generate-game-names.mjs` (it runs in prebuild, which has no network to count on, and builds would stop being reproducible), and `BY_HAND` names (overwritten on the next build).
  - Verified by ingesting Anastasya into the working tree: アナスターシャ and 安娜丝塔夏, the same as the game's text maps at the same hash, reached the generated table. The trial stub, sidecar, and names were then removed; they go in with the kit round.
- `.claude/skills/ingest-character/SKILL.md`, rewritten in the present tense:
  - Stage 0a branches on the source. Without genshin-db, the sweep becomes a to-do item that the check-in raises when genshin-db publishes the patch.
  - Stage 1b (new): the engine check. A clause that moves a window, a timing, or who can act gets its own engine round before the kit. Each engine round gets its right answer first (gcsim's model, or Nate's in-game tests), opens with a design talk when it shows on screen, and ships tests failing first.
  - Stage 3 covers both locales: names, a text-map refresh, ability names, and kit notes from each term list.
  - Kept the stage numbers, which other files cite.
- The daily check-in names the deferred sweep when genshin-db catches up. `scripts.md` and the i18n plan mention the advance names. A stale "ten days" in `ingest-character.mjs` now reads twelve.
- `docs/todo.md`: the order of the 7.3 rounds, and the 7.3 sweep as its own item.

## Not tested by a new Vitest test

The fallback lives in a top-level generator script. `gameNames.test.ts` already fails when any corpus character lacks a name in a locale, so the kit round's commit exercises the path end to end.
