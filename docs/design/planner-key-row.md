# The planner's key row, on desktop and from the seats

A player asked for a row of buttons above the planner's input: slots 1–4, 平A, 重击, 下落攻击, 短E,
长E, 爆发Q, a wait, and the like, so a rotation is tapped rather than typed. They named two gains
besides speed: no typing character names, and no misreading of nicknames.

## The shape (⚓ Nate 2026-11-30)

One row, `NotationKeys.svelte`, for the desk and the phone's dock. Every key is one edit worked
out from the text and the caret by `$lib/utils/notationKeys.ts` (tested beside it), and each
press is its own undo step.

- **Where.** On the desk, a line across the top of the composer's body, above the box, which
  spans the composer's whole width (⚓ Nate: the 140-character measure is gone). On by
  default; Settings › Planner › Key row hides it (⚓ Nate: on, since the people who want it are
  the least likely to go looking). The phone's dock always shows it while open.
- **Beside the Log or the Inspector** (⚓ Nate 2026-12-01). The composer runs on under the
  aside to the surface's right edge, and the aside stops above it (`ToolColumns`' foot,
  `data-column-foot`), so opening a panel neither narrows nor reflows the keys.
- **When the desk row runs out of width** (⚓ Nate 2026-12-01), it changes form rather than
  wrapping raggedly: first the seats drop their names to faces; then it breaks into two lines,
  the seats and ◀ ▶ ⌫ over the actions; and when the actions still overrun their line, Repeat
  and Wait move up between the seats and ◀ ▶ ⌫ (2026-12-02, on trial). In two lines the seats
  keep their names while the top line has room. It never wraps to a third line. (`fit` and
  `faces` in `NotationKeys`, every form's lines worked out whatever form is showing; knobs
  `FIT_SLACK`, and `FIT_HOLD`, the margin a fuller form must clear to come back.)
- **The desk row keeps the bench's shape** (⚓ Nate 2026-12-02, on trial). Its length, and so its
  form, follows the bench and the window, never the caret, so no key slides as the caret crosses
  turns. The skill and burst group is as wide as the widest seated kit (the others laid out
  unseen beneath, `castGhosts`), E and Q first and still, room left after Q for a shorter kit.
  P shows when anyone seated plunges, dimmed for a turn without one. Repeat/Done and Wait are as
  wide as their widest face (`fixedFace`).
- **On the phone the open dock is a pad in the system keyboard's place** (⚓ Nate 2026-12-01).
  The box takes the caret without raising a keyboard (`inputmode="none"`), and the pad shows a
  row per kind, every key on screen and dimmed in place, so none moves under the thumb: ⌨ and
  the four seats (face over name), the attacks, the skill and burst, then Repeat and Wait
  beside ◀ ▶ ⌫ (that row on trial, ⚓ Nate 2026-12-01). ⌨ raises the system keyboard, and the
  dock shows the one sideways-scrolling strip over it, led by a key back to the pad, its seats
  faces only so the attacks reach the screen. The choice lasts the visit. Knobs: `--nk-pad-gap` and
  `--nk-seat-h` on `.nk--pad`.
- **The dock's plate** (⚓ Nate 2026-12-01). Collapsed it is glass (`--glass-dock`); open it is
  opaque (`--glass-dock-open`), so the chart never reads through the notation. Square, the top
  corners too; over the system keyboard its bottom corners round. Its keys stand a step off the
  slate (`--dock-key-face`), and the editor's dim tokens mix against it (`--rp-composer-ground`). Undo, Redo and Clear
  stand as one slim column at the box's right, and the notation's inset is tight
  (`--rp-dock-pad-x`).
- **Fixed groups, in order:** seats · N C P D · that character's skill and burst · repeat · wait
  · ◀ ▶ ⌫ (⚓ Nate 2026-12-01: Repeat beside the actions, as the one used more). On the desk and
  the pad the groups hold their places and a key that does not apply dims; in the strip over the
  phone's keyboard it is left out, since that row scrolls sideways.
- **Seats switch to a character.** The four bench seats, each a portrait and the name in the
  page's language, typing the notation's own name. Pressed at a turn's end it writes
  ` > Bennett`; pressed mid-turn it writes ` > Bennett > Xiangling`, so the rest of the turn stays
  Xiangling's. There is no `>` key, on the desk or the phone (⚓ Nate: more intuitive for someone
  who does not know the notation). The turn's own character wears the toolbar's "on" fill
  (`.btn.is-active`), not pressable. A seat key's
  face is the bench's `SidePortrait`, its disc filling the key's height and the hair rising over
  the key (⚓ Nate: size it as the bench does, let the hair overflow).
- **An empty seat is a + key** (⚓ Nate 2026-11-30: a blank planner should need no typing). It
  opens a character picker over the row: a search (any of the site's languages), then a switch
  of ONE order (⚓ Nate: one rule, not an owned group above everyone): Newest (the Coverage page's
  `newestFirst`), A–Z, or Owned (owned only, newest first). The choice is remembered
  (`siteSettings.pickerSort`); until one is made, Owned when the roster marks anyone owned, else
  Newest. Blank comes last in every order. Seated characters (and every Traveler, once one is
  seated) are left out. A pick seats the character resting, as the bench does, and types
  nothing, so someone choosing a team first gets no empty turns; their seat key starts their turn.
- **The bench's empty seat opens the same picker** (⚓ Nate 2026-12-01: choosing someone no longer
  travels to the Team Builder; ⇄ does, for a seated character). It is `CharacterPicker`, placed
  beside the portrait (under the row on a phone) and seating the pick as the + key does.
  One + key, after the filled seats, fills the first empty seat (⚓ Nate 2026-12-01: a second
  blank face said nothing the first did not). The desk's search takes focus
  (Enter picks the first match); a phone's does not, so the keyboard stays off the faces.
- **Words on the keys** (⚓ Nate 2026-12-01). An attack key shows its word in the page's language
  with the token it types small beneath (Normal over N1; 平A, 重击, 下落, 冲刺 on `/zh`; 通常,
  重撃, 落下, ダッシュ on `/ja`), so a key also teaches the notation and sidesteps the A trap (a
  Chinese guide's A is a normal attack; KQM's A is an aimed shot). E and Q keep the letter alone:
  they are the game's own keybinds, read alike in every language. A hold says so (Hold E, 长E,
  長押しE over `hE`). The skill and burst keys wear the turn's element as a wash, as the box
  colors their tokens.
- **Attacks.** N, C, P (only when a seated kit has a measured plunge, ⚓ Nate: it sat dimmed
  nearly always), D. ⛔ No J (⚓ Nate: almost
  no rotation uses it). N pressed right after an N raises its count, N1 → N2, up to the kit's
  chain length; the key shows what it will type next. At the chain's end it starts a new N1.
- **Skill and burst.** The kit's `casts` from the index, without the `tE`/`pE` aliases.
- **Wait and repeat: one control each, − and + inside its ends** (⚓ Nate 2026-11-30, one plate
  2026-12-01). The wait key reads Wait over the wait it will type, `~0.5s` at first
  (`WAIT_FIRST`). It has two ways (⚓ Nate 2026-12-01): with the caret just after a wait, the key
  shows that wait and − + step it by 0.5s (`WAIT_STEP`); anywhere else − + set the key's own
  value, so + + + then the key types `~2s` at once. − + stop only at one step and at `WAIT_MAX`
  (`stepWait`). The key's value lasts the visit. There is no separate `~1s` or `~?s` key. The repeat key reads Repeat over `×2` and types `2[]` with the caret inside,
  so a bracket is never left open; keys then land inside it, and the key reads Done over `×3`
  (the group's count), stepping out past the `]`. Just after a group it shows that group's count.
  Repeat has the wait's two ways (⚓ Nate 2026-12-01): in or just after a group − + step its
  count; anywhere else they set the count the key opens with. Counts run 2 to `REPEAT_MAX`
  (`stepRepeat`). − + step the count (never under 2). A seat key inside
  a group closes it first. With actions selected in one turn, Repeat wraps them. Groups do not
  nest and cannot cross a switch, as the grammar says.
- **◀ ▶ ⌫** close the row, square icon-only keys, right after the other groups (⚓ Nate
  2026-12-01: at the far end they read as stranded; a centred run would slide as the kit's keys
  come and go). On the desk Undo/Redo/Clear live inside the
  box at its top-right (⚓ Nate 2026-12-01), so under the row is one continuous field and they
  never compete with the keys: marks only, no plate at rest, a faint fill on hover, Clear a
  little apart, centred on the box's height, and the text keeps clear of them. `--nk-key-h` on `.rp-composer-body` sets a
  key's height and a one-line box's; `--rp-hist-*` beside it size the trio. The dock keeps its
  own row.
  ◀ ▶ move the caret one token. ⌫ removes the whole token before the caret, never a
  letter: a name goes with its `>`, and a mid-turn switch comes back out in one press. Right
  after a group it removes the group; just inside an empty one, the pair; just inside a full
  one, the brackets only. Undo and redo are the composer's own buttons.
- **Focus.** A press never takes focus from the box (`tapRule`, `$lib/utils/tapKeys.ts`, which
  also cancels the mousedown an iPhone sometimes adds after a tap). Before the box has ever had
  focus, keys type at the end of the rotation rather than at the caret's resting place, 0. The
  caret is CodeMirror's drawn one (`drawSelection`), so it stays the text's height under a gloss.

- **The box answers the row** (⚓ Nate 2026-12-01). With the key row on, a one-line box stands a
  key tall and grows as it wraps. The turn the caret is in wears a faint band of its character's
  element (`turnAt`, the same rule as the lit seat key, so the two always agree; none with one
  turn). On a page in another language each name wears the game's name for the character small
  above it (⚓ Nate 2026-12-01, in place of faces), in a line made taller for it there
  (`--rp-notation-lh`), with a little more room over the first line (`--rp-gloss-pad`). The gloss is a little faint and hugs the name. Knobs: `TURN_WASH`, `TURN_RADIUS`,
  `GLOSS_SIZE`, `GLOSS_DROP` and `GLOSS_INK` in `notationEditorExtension.ts`.

- **Hints and the preview** (⚓ Nate 2026-12-01). Hovering a token in the box names it in the
  page's language (`tokenHint`): E and Q by the game's own skill and burst names, an attack, a
  wait or a repeat by the key's word (a name has its gloss). A flagged token keeps
  its flag's title instead. On the desk, a key under the pointer ghosts what it would type at its
  place in the box and fades what it would replace (`NotationEditor.preview`); a press ends it.
  While a preview shows the box holds its height and its text stays put: a ghost that wraps
  stays hidden below the edge, so the row never moves under the pointer and the notation moves
  only once a key is pressed (⚓ Nate 2026-12-02; `holdForPreview`).

## Open

- The empty box's hint could point at the + keys (copy).
- The phone's pad still follows the turn: its skill and burst keys share their row's width, so
  they widen or narrow when the turn's kit has more or fewer keys.
