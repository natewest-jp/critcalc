# The 7.3 patch sweep (2026-12-20)

`ingest-character` Stage 0a for Version 7.3 (`docs/todo.md`, Now item 1), run the day genshin-db 5.2.17 published 7.3 (5.2.16 was never published to npm). It also answers whether the kit round takes Anastasya's and Danica's stubs from genshin-db or from Yatta, the advance source (`docs/rounds/yatta-advance-source-2026-12-19.md`).

## The work list

- **↻ Revised kits: none.** `audit-genshin-db-text.mjs --since 5.2.15` reports 0 talent and 0 constellation entries revised (`docs/curation/genshin-db-text-diff.md`). A direct diff of the two tarballs agrees: no existing English character, talent, or constellation record changed.
- **🆕 New characters:** Anastasya and Danica, the kit round already planned.
- **⚠️ Removals:** none.
- **Scalars:** `audit-genshin-db-diff.mjs` gives the same four findings as at 7.2 (Mualani's skill cooldown, and three cooldowns verified against gcsim). Nothing new.
- **Names:** the eight passive names that differ from genshin-db are the same eight as at 7.2, so nothing new there either.
- **Japanese:** genshin-db revised Japanese text for Mitya, Sandrone, Vodyanitsa, the Travelers, and Mitya's C1: description polish, one flavor line, and a talent material's name (狂人の誓約 → 狂人の束縛). No ability name moved: `generate-ability-names.mjs` regenerates both locales unchanged, and `generate-game-names.mjs` changes only its version line. Chinese: no change.
- **Advance names:** `gameNamesAdvance.json` holds no character, since the Yatta stubs were never committed, so there is no line to delete.

## Stub source: genshin-db (⚓ Nate 2026-12-20, on Claude's recommendation)

Both stubs were built from both sources into the session scratchpad and compared.

- **Anastasya:** identical numbers, structure, and region. Two words differ in the kit text. Yatta writes "Drifting Vortices" in her first passive, where genshin-db, the corpus, and Yatta's own Vodyanitsa write "Wandering Vortices"; and Yatta lowercases one "Unsealing Elemental Skill" that it capitalizes a paragraph earlier. genshin-db is consistent in both.
- **Danica:** the Yatta ingest now fails. Yatta's Simplified Chinese record for her (`chs/avatar/10000147`) answers 404, where it answered on 2026-12-19; English and Japanese still answer.
- genshin-db is the source every other character came from, so a genshin-db stub carries no Yatta curator notes, needs no advance names, and leaves no text audit to re-run later.

## For the kit round

- Danica's skill lists two cooldown labels, "Will to Protect CD" (16s) and "Skill CD" (18s). Both sources take the first one silently: the generator's multi-valued note covers one label with several values, not two labels. Author both by hand.
- Both genshin-db stubs carry `region: "Snezhnaya"` and `release: "7.3"`.
