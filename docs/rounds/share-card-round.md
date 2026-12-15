# The share card: the proposal (2026-12-15)

Round 5 of `docs/design/wish-history-plan.md` (§9), on `round/share-card`, stacked on `round/overview-balance`. Nothing is built: this is Claude's proposal, waiting for Nate. What Nate has already settled is in §9 and isn't reopened here.

## The card

```
┌───────────────────────────────────────────────────────────────┐
│  My wishes in 2026                              critcalc.app  │
│  Character banner · Jan to Dec 2026                           │
│                                                               │
│  61.4          9              88.0                            │
│  average pity  50/50s won,    wishes per featured 5★,         │
│  per 5★        of 16          on average                      │
│  ━━━━━━┿──     ━━━━━┿───      ━━━━┿━━────                     │
│    62.3 exp.     8.9 exp.       90.3 exp.                     │
│                                                               │
│   ☺   ☺       ☺   ☺       ☺   ☺   ☺       ☺   ☺   ☺          │
│   ▇   ▇   ☺   ▇   ▇   ☺   ▇   ▇   ▇   ☺   ▇   ▇   ▇          │
│  152  81  12  140  95  30  77 160 103  9  88  74 121          │
│                                                               │
│  1,204 wishes                              71 Debate Clubs    │
└───────────────────────────────────────────────────────────────┘
```

(The figures are invented.)

- **Order:** the title, luck, the Chases, then the two small figures. Luck leads because it is what players compare; the Chases are the picture.
- **Ground:** the night scene to the edges, with no glass and no boxes, as on the Overview.
- **Size:** 1200 wide, exported at 2400. The height follows what's on it, about 675 (16:9) with everything on, so leaving a figure out closes the gap instead of leaving a hole.
- **Type:** nothing under 22px, because a phone's feed shows the card at about a third of its size. The figures are about 88px.
- **The Chases:** up to 24 columns, the most that keep the busts readable. A period with more shows its newest 24 and says so.
- **The 3★ line** names the weapon pulled most, with its count.

## What the player chooses

- **Period:** the whole history, or one year. A chase counts in the year its featured 5★ came, and a 5★ with all of its pity. Counters and guarantees are replayed from the whole history first, so a year that opens on a guarantee reads correctly.
- **Banner:** character first. See the first question.
- **Shown,** each a checkbox: average pity, 50/50s won, wishes per featured 5★, the Chases, wishes made, and the 3★ weapon. All are on to start, except wishes made.
- With wishes made off, the 3★ line drops its count ("Most pulled: Debate Club"), because the count gives a fair estimate of the total. The Chases' numbers can still be added up, so a player who wants the total private leaves the Chases out too.
- The choices last while the tool is open. They aren't saved.

## Where it lives

A "Share card" button in the Overview's bar, just before Add an export, there once a history is. It opens a dialog with the preview beside the choices (above them on a phone), and Copy image and Download image under the preview. The 3★ weapons button leaves the Chases and the Timeline.

## How it is drawn: a change to §9

§9 recommends one SVG as both the preview and the source of the PNG. Claude now recommends one canvas instead, and the preview is that canvas. An SVG drawn onto a canvas can't reach the page's fonts or images, so every bust and font file would have to be embedded in it. A canvas uses both directly, and it is how the timeline's PNG already works: `paintSceneBackdrop`, `prepareExportFonts`, and `deliverPng` are reused as they are. The preview and the PNG still can't differ, since they are the same pixels.

- `shareCard.ts` picks the period and the figures from `readouts.ts` (pure, tests first), and `shareCardPaint.ts` draws them.
- The card is an image to a screen reader, so the canvas's label lists the figures on it.

## Questions for Nate

1. **Banners.** Claude's pick: the first card covers the character banner, with wishes made and the 3★s counted across every banner. A weapon, standard, or Chronicled card could only show average pity and 5★s today: their 50/50s wait for round 6, and the site has art for only a few weapons. They join when those banners get their own views (round 8).
2. **Wishes made** starts off, so nobody shares it by accident.
3. **The title** is fixed, not typed, so a card can't carry a name by mistake.

## Wording, proposed

1. The button: "Share card"
2. Titles: "My wishes in {year}" and "My wish history"
3. Under the title: "Character banner · {first} to {last}"
4. The Chases' note when some are left out: "The last {count} chases"
5. The 3★ line: "{count} {weapon}s", and with wishes made off, "Most pulled: {weapon}"
6. The choices' headings: "Period", "Show"; the periods: "All", "{year}"
7. The actions: "Copy image", "Download image"

The figures' labels are the Overview's own.
