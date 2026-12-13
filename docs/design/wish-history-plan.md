# Wish History Plan

**Status:** Direction agreed (⚓ Nate 2026-12-13); the visual design and the tool question (§7) are open.
**Scope:** A player's own wish history, read from an export, drawn as a timeline beside the Wish odds instrument, with a banner archive behind it.

---

## 1. Why, and what it isn't

The Wish odds instrument already imports a Paimon.moe export to read the Capturing Radiance counter. The same import holds the whole history, and players want to see it: pity at each 5★, how each 50/50 went, and where Radiance fired.

Nate's worry was attention from HoYoverse. The research (2026-12-13) found no takedown or notice against Paimon.moe or any other wish tracker; HoYoverse's enforcement has targeted leaks. The FTC's 2025 settlement with HoYoverse requires it to disclose odds, so a tool that helps players read their own odds runs with that, not against it. critcalc's version reads a file the player already has, keeps it in the browser, and aggregates nothing across players, which is a smaller footprint than Paimon.moe's.

What it leaves out: real-money totals, and a "year in review" summary. Both center how much someone wished rather than how the mechanics behaved.

## 2. Settled

- **The main view is one column per 5★** (candidate B of the four drawn in the demo; ⚓ Nate). A column is one run of wishes ending in a 5★, as tall as the pity it took.
- **It scrolls sideways** and opens at the newest pull, because many players' histories are several times longer than the sample's. No continuous zoom: the axis counts 5★s, so zooming reveals nothing new, and pinch or wheel zoom inside a scrolling page is the fiddly part on iPhone and Safari.
- **4★s are drawn inside the columns,** at the wish they came on, and can be hidden. A highlight lights up one character's copies across the history, with a count.
- **More than one view** (⚓ Nate): History first; a Luck view (pity at each 5★ against the model's odds) and a per-character list are candidates.
- **Kept in the profile, in this browser only.** Copy link never carries the history.
- **Labels say what the model can and can't know.** A Radiance at counter 3 is "likely"; a plain win at counter 2 might also have been one, and is labeled as a win.

## 3. The banner archive

A data file of every banner: name, version, start and end, its featured 5★s and 4★s (and for the weapon banner, its two featured weapons). Built from two public sources cross-checked against each other, with each source's license read and its credit kept before anything is copied. Each patch's banners become a step in the daily check-in.

What it makes possible:

- **An exact 50/50 reading.** A loss is a 5★ not featured on that banner, which replaces the standard-pool list in `wishHistory.ts` (`STANDARD_FIVE_STARS`). That list breaks the day a standard character gets a limited banner of their own.
- **Chronicled and weapon histories split by banner,** since neither carries a Fate Point across banners.
- **4★ 50/50s and 4★ guarantees** (⚓ Nate: valuable; many players wish for the 4★s alone).

## 4. What it unlocks, in Nate's order of interest

1. **Seeding the Roster from the history** (⚓ Nate, who had the idea too). Offered, never automatic, and only additive: it can add a character or raise a constellation, never remove ownership or lower one. A history misses free characters, Starglitter shop buys, and anything before the player's first export (an export can start after the game's six-month window had already dropped older wishes).
2. **4★ 50/50s and guarantees,** from the archive (§3).
3. **Carry-over made visible:** a guarantee earned on one banner and paid on the next. Visually simple and evident (⚓ Nate).
4. **Every copy of one character, across every banner.** A 4★ can come from any banner (limited character, standard, weapon, Chronicled), so the highlight should stack the banners the character came from, which needs a timeline compact enough vertically to stack (⚓ Nate).
5. **Gap detection:** when the pity count jumps, wishes are missing, and the view says where.
6. **Merging exports** (⚓ Nate: a must). A new export merges with the stored history, duplicates dropped. UIGF import (`docs/todo.md` § Queue) slots in here.
7. **The weapon banner's charted weapon** is not in the export. ⚓ Nate: a big point, to think through carefully before building. Options so far: ask once per banner (like the Radiance helper's questions), or infer it where the pulls allow and say when they don't.

## 5. Rounds

1. The banner archive, with tests.
2. The History view: columns, 4★s, the highlight, the counter, and merging exports.
3. Exact 50/50s for 5★s and 4★s, and carry-over.
4. Roster seeding.
5. Gap detection, the other banners, and the further views.

Tests run against made-up fixtures, never a player's export.

## 6. The visual design

Open. The demo (a private artifact, drawn from a real export) is a first sketch, and Nate's read of it on 2026-12-13 was cluttered: four fill colors of equal weight, a won 50/50 and a Radiance in nearly the same yellow, ringed dots on every column, rotated names, truncated banner names, and a seven-item legend. The next sketch's design lands here once Nate has ruled on it.

## 7. A fourth tool?

Open (Nate raised it 2026-12-13): move Wish odds out of the Visualizers into a tool of its own, with History beside it, and make that the path for any instrument that outgrows its tile (Artifact odds is a later candidate).
