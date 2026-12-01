# The key row: narrow desks, the aside, and the phone (2026-12-01)

Branch `feat/planner-key-row`, the last round before merge. Nate's brief: the row must keep its
width at narrow sizes and with the Log or the Inspector open, and on the phone the keys ran off
screen in a sideways scroll nobody would find. The current design is
`docs/design/planner-key-row.md`; this is the record of how it got there.

## 1. The composer runs under the aside

Nate asked whether the aside should stop above the row; Claude agreed (the alternative, the row
wrapping into several lines beside the Inspector, was what Nate had seen break). An element in the
main column marked `data-column-foot` is measured by `ToolColumns`, which shortens the aside by
its height plus the column gap and publishes `--tc-foot-reach` for the composer to run under it.
The rule is in `.claude/rules/tool-chrome.md`.

## 2. The desk row changes form to fit

A ladder, agreed with Nate: one line; then the seats as faces only; then a planned two-line split
(seats and ◀ ▶ ⌫ over the actions). `measureFit()` in `NotationKeys.svelte` sums the groups'
widths, names measured even while hidden, with `FIT_SLACK` of 8px. Wrapping freely was rejected:
it broke groups at arbitrary keys. Measured: 1920 and 1440 with the Inspector on one line, 1280
faces, 1024 and 900 split.

Open, for the next session (Nate): the row's length follows the character in turn (more or fewer
actions), so a width-keyed form can change as the caret moves between turns.

## 3. The phone: a pad in the keyboard's place

Plan B (Nate: "especially the B plan for mobile"). The open dock shows a key pad and suppresses the
system keyboard with `inputmode="none"`; ⌨ switches to the real keyboard, and over it a one-line
strip offers the pad back. iOS reads a new `inputmode` only on a fresh focus, so the switch blurs
and refocuses, then restores the caret; it raises the keyboard only for a focus made inside the
gesture, so the in-gesture proxy input stays.

Follow-ups, all Nate's calls on his phone: the open dock is opaque and square, the collapsed one
keeps its glass; Undo, Redo and Clear stack as a slim column; tighter padding; lighter `>`
separators (they mixed toward the chart's well, so the editor's dims now mix against
`--rp-composer-ground`); less space under the keys (`--rp-dock-chrome-pad`, 0).

Claude's three suggestions, approved: the strip shows faces only; the open dock's keys stand off
its slate (`--dock-key-face`, `--dock-key-face-hover`, since the glass key face read as dimmed
there); and, on trial as its own `experiment` commit, a pad a row shorter (⌨ leads the seat row,
Repeat and Wait share a row with ◀ ▶ ⌫ at `--nk-pad-edit-w`), 412px → 333px tall at 390px wide.

## 4. The caret that vanished on the phone

Nate: on a phone only (Safari and Chrome alike), stepping with ◀ ▶ left the caret invisible at
some stops, with no pattern he could see; tapping or dragging in the text was always fine.
Neither Chrome's device mode nor Playwright's WebKit under iPhone emulation reproduced it.

- First guess, wrong: the phone failing to paint its native caret at some positions. The editor
  now draws CodeMirror's own caret (`drawSelection`), which did not fix it but stays on its own
  merit: Nate saw the native caret grow to the glossed line's full height in other languages,
  and the drawn one keeps the text's height everywhere.
- Found with a temporary on-page readout on the dev server (position, focus, active element, the
  drawn caret's coordinates and display), Nate's screenshots at the same position with and
  without a caret: identical position and coordinates, but `focus false` and the active element
  `<body>` when it vanished.
- Cause: iOS WebKit sometimes follows a tap with a synthesized `mousedown` that the cancelled
  `pointerdown` does not suppress, and on a button (never focusable there) it moves focus to the
  body. Whether it fires depends on WebKit's content-change heuristic, hence no pattern. Fix: the
  tap rule (`tapKeys.ts`) cancels `mousedown` too. Nate confirmed it on his iPhone.

## 5. Left for the merge

Copy held for Nate: the switch's labels, "Show the keyboard" and "Show the key pad". Nate's look
in real Safari on the desk, the breakpoint discussion in §2, and both engines' e2e before merging.
