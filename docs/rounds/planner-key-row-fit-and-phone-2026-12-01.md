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

The row's length first followed the character in turn, so a width-keyed form could change as the
caret moved between turns; §6 settles it.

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

## 5. Left for the merge (as of 2026-12-01)

Copy held for Nate: the switch's labels, "Show the keyboard" and "Show the key pad". Nate's look
in real Safari on the desk, the breakpoint discussion in §2, and both engines' e2e before merging.

## 6. The row keeps the bench's shape (2026-12-02)

Nate: ◀ ▶ moved out from under the pointer while he stepped, because kits differ in length, and
near a fit threshold a turn change could also flip the row's form. Across the corpus, 91 kits have
E and Q alone, 34 add a Hold E, four add two keys (Bennett, Sigewinne, Flins, Varesa) and Varka
adds two; 46 of 130 plunge. Claude proposed, and Nate approved to try, that the row's shape follow
the bench and the window, never the caret: the skill and burst group reserves the widest seated
kit (the others stacked unseen beneath the live keys), P stands for the bench and dims per turn,
and Repeat/Done and Wait hold their widest face. Rejected: reserving the roster's widest kit (two
empty key widths for most turns) and moving ◀ ▶ ⌫ ahead of the actions (fixes the arrows only,
and undoes Nate's placement). Checked on the production build at 1920, 1360, 1280, and 1000 with
Nahida, Bennett, Xiao, and Xiangling: the steppers and ◀ ▶ ⌫ hold their x and the form holds in
every turn. Waiting on Nate's look, including the empty room after Q in a short kit's turn. The
pad still follows the turn (noted in the design's Open).

## 7. The flicker and the third line (2026-12-02)

Nate saw the desk row flash between its named and faces forms every frame at one width, and
three lines of keys over narrow ranges. Swept on the production build a pixel at a time:

- **The flicker**, 1522–1544px with Nahida, Bennett, Xiao, and Xiangling. The fit was meant to
  work every form out whatever form is showing (Nate remembered this rule from §2), but the faces
  form dropped each seat's end padding from 8px to 3px while the sum added back only the names,
  so it read the full row 20px short and each form picked the other. The end padding now lives on
  the name (`--nk-seat-end`), which keeps it while hidden. Claude's first fix rounded each width
  up separately, which put the faces width a pixel apart from itself and flipped the row at one
  width; widths are summed raw now, and a fuller form must clear by `FIT_HOLD` (1px) to return.
- **The third line**, from 982px down to the bench's 864px stop with a wide kit seated: the
  two-line form's lower line needed 690px in 678. A last rung, `lift`, moves Repeat and Wait up
  between the seats and ◀ ▶ ⌫, leaving the attacks and the skill and burst below; each two-line
  form keeps the names while its top line has room. Claude's call, built for Nate's look.

Checked: three teams (wide kits, long names, E and Q only) from 1700 to 866px, one form per width
and never three lines; each boundary held 60 frames from both sides. Seen with this team: one
line to 1546, faces to 1334, two lines to 992, `lift` with faces below.

## 8. The composer's foot, and the preview that moved the row (2026-12-02)

- **At the foot below `toolMin`** (Nate: between the bench's row form and the dock the box hugged
  a short chart, except at one width). The page's floor applied from `(min-width: 54rem)` and
  the composer's pin was released at `(max-width: 54rem)`, so below 864px nothing stretched the
  page, and at exactly 864px both matched. The release is gone and the floor reads
  `not all and (max-width: 40rem)`, the dock's own query negated, so no width gets both or
  neither. The October sweep scoped the pin to the desk because its report came from laptops.
- **The preview's flicker** (Nate: at the box's edge, a key whose ghost wraps grew the box up,
  the key left the pointer, and it flashed every frame). Claude's fix: while a preview shows the
  scroller holds its height and scrolls the ghost into view (`holdForPreview` in
  `notationEditor.ts`). Rejected: ignoring a leave caused by layout (it flickers per mouse move
  instead) and growing the box downward (the ghost's line would be cut off).

Checked on the production build: the composer's foot 24px off the screen's at every width from
1000 to 641, the dock at 640; every wrapping preview held the box and the row for 30 frames.
Nate then asked that the text stay put instead: the rotation as it stands matters more than the
one a key would make. The held box no longer scrolls; a wrapping ghost stays below the edge, and
the scroller is clipped where the text ends while held, since the ghost's next line starts
inside the bottom pad and its tops would peek out.
