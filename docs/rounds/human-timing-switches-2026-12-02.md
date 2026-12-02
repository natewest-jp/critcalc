# Human timing: a switch, a delay, Full animations, and a preview (2026-12-02)

Branch `feat/human-timing-switches`.

## Where it came from

A reader on NGA, answering the Chinese post's term questions, found the setting hard to follow: the
four choices (Off, Padding, Animations, Both) were two independent switches in one row, and "动作"
("Animations") didn't say it meant not canceling an action's recovery (后摇). Nate agreed and added
two ideas of his own: a preview of the settings' effect beside them, and the hand's word on the
planner.

## The switches

- **Human timing** is the master switch, as the hand beside Total already was. Its settings show
  only while it is on, the way Sound's do (Nate).
- **Input padding** runs 0–20 frames. 0 adds none, which is the reader's "machine input". **Mark
  padding** shows only while the delay is above 0.
- **Full animations** is its own switch.
- A lit switch with a delay of 0 and Full animations off changes nothing. The old three-way mode
  existed so the hand could never be lit and do nothing; the plainer model was preferred over that
  guarantee, and the PNG footer says frame-perfect in that case.
- Storage: `humanTimingMode` became `humanTimingFullAnimations`. Stored settings and old backups go
  through `fromHumanTimingMode`: Animations had no padding, so it reads as a delay of 0 with Full
  animations on. `humanTimingOf` is the one place the switches become what the parse is told.

## The preview

- Sucrose's `N2 C E Q` under the switches, timed by the planner's own parse at the reader's
  settings. Nate proposed a mockup; Claude recommended the real parse, since hand-kept numbers would
  drift from the frame data, and Nate agreed.
- Drawn by `ActiveStrip.svelte`, the active row extracted from the timeline for this, so the
  preview is the chart's own row. `--rp-active` moved to `app.css` with it.
- The scale is fixed to the longest the row can get (20 frames and Full animations), so a setting
  that lengthens the rotation lengthens the row. Fitting the row to its width would hide exactly
  that.
- The character: Claude measured Bennett, Fischl, and Sucrose. Bennett's Full animations change
  was 2 frames, so the switch would look dead; Fischl's was the largest. Nate chose Sucrose (most
  players use her E and Q in one stay) and N2 then C, so the row shows both buffered chains taking
  no pad. Frames at the defaults: 199 off, 219 with padding, 239 with Full animations, 259 with
  both.
- A dash after C (Nate's question): it cancels C only 6 frames sooner than E does, so it added a
  third pad and a blank block for a cancel nobody makes. Left out.
- `humanTiming.test.ts` pins the lesson: pads only after C and E, and Full animations lengthen C
  and E but not N2.

## The hand's word

"Human timing" beside the hand, folding with band B's other words. At the old 71rem rung it cleared
the layer plates by 11px in English (about 2px with a three-digit Total), so the rung moved to
73rem: 23px in English, 34 in Japanese, 60 in Chinese. The table's fact is in `breakpoints.ts`.

## Copy

All new and changed strings are drafts held for Nate's approval: the Settings notes, Full
animations, Preview and its note, and Help's settings paragraph, which also named the retired
choices and said the hand opens Settings.

## Checks

Gates green; Chrome e2e 73 passed (one skipped). Seen in headless Chrome at a desk, folded, and a
phone width. Not yet seen by Nate, or in Safari.
