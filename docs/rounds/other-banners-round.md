# The other banners in the Timeline and the Chases (2026-12-15)

On `round/other-banners`, from local `main`. Agreed as a round of its own before launch (⚓ Nate 2026-12-15): the Timeline for every banner, and the Chases for the weapon banner too. Nate approved the wording before anything was built.

## What was built

- **A Banner menu** (`BannerPicker.svelte`) leads both views' row, listing only the banners the history has wishes on. The Timeline offers Character, Weapon, Standard, and Chronicled; the Chases offer Character and Weapon, since a chase needs a featured 5★. The beginners' banner is left out: it ends after 20 wishes and never holds pity.
- **One history per banner** (`bannerHistory` in `history.ts`, tested). The weapon banner's losses come from the archive, because a standard weapon can be featured too: Wolf's Gravestone is a loss on one banner and featured on the next. Past the archive's end, a standard weapon counts as a loss. A standard or Chronicled 5★ has its pity and no outcome (`plain`).
- **"Featured", not "won", on the weapon banner.** The export never says which weapon was charted, so a featured 5★ with no loss before it may be the 75/25 won or a Fate Point paid. It keeps the gold. Either featured weapon ends a chase. What is certain is said plainly: a standard weapon is a lost 75/25, and the 5★ after it is guaranteed to be featured.
- **The scale is each banner's own:** 77 with soft pity from 63 on the weapon banner, as in Odds and the Overview, and 90 and 74 on the others.
- **Weapon icons:** 75 5★s and 45 4★s (`src/lib/data/weaponIcons.ts`, `scripts/fetch-weapon-icons.mjs`), on a slate disc inside a ring, since the game's icons are see-through and some are nearly black.
- **The highlight takes weapons** on every banner but the character banner, where it follows characters.
- **The Overview's two small charts open on the character banner,** which is what they show. The Chases and the Timeline share the menu's choice otherwise; with Standard or Chronicled chosen, the Chases show the character banner, and the Timeline keeps its own.
- **"70 pity", not "pity 70"** (⚓ Nate), wherever a number goes with it. The glossary has the rule.

## After Nate's look (2026-12-15)

Nate kept all of it, and asked for two changes:

- **The other banners' pity on the Overview are doors** (⚓ Nate's idea): each opens the Timeline on its own banner, with the same glass under the pointer as the charts.
- **"Remove history"** in the ⋯ menu, in place of "Remove the history".

## Claude's calls, agreed by Nate

- **4★ weapons have icons on the character banner's Timeline and in its panel too,** where they were plain dots. Characters take the room first, so a weapon never pushes a character's face down to a dot; on the weapon banner it is the other way around.
- **The weapon banner's 4★s menu has no "Characters" choice,** since nearly all of them are weapons.
- **The Chronicled lane shows the banner's name,** cut to its period, because a Chronicled Wish charts ten or more 5★s. The standard banner has no lane.
- A chosen row on the weapon banner is a line taller, for two long weapon names.

## Fixed along the way

- Remove history was missing from the ⋯ menu when a history had no character banner wishes.

## Checked

Made-up histories with every banner, with weapon wishes alone ending on a loss, and with standard wishes alone, in Chrome at 1440 and 390 wide. Both real exports read cleanly: every weapon 5★ in them fell on a banner the archive knows. The screenshots are in `scratch/other-banners-shots/`, and the histories in `scratch/tracker-made-up-histories/`.

## Knobs

`RingAvatar.svelte`: `WEAPON_ZOOM` and `.ra-plate` (the weapon's size in its disc, and the disc).

## Held for Nate

- Real Safari and an iPhone.
- Japanese and Chinese lines are drafts. Weapons the site has no data file for keep their English names there.

## Where it stands

Merged into local `main` on 2026-12-15, not pushed. Both engines' e2e was green on the finished round (149 passed, 1 skipped).

**Next:** the Tracker's Help sections and the Privacy page's line, wording proposed first, from the list under Leaving beta in `docs/todo.md`.
