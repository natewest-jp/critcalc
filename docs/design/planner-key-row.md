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
- **Fixed groups, in order:** seats · N C P D · that character's skill and burst · wait · repeat
  · ◀ ▶ ⌫. On the desk the groups hold their places and a key that does not apply dims; in the
  dock it is left out, since that row scrolls sideways.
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
  On the desk each empty seat shows a +, in the dock only the first. The desk's search takes focus
  (Enter picks the first match); a phone's does not, so the keyboard stays off the faces.
- **Attacks.** N, C, P (only for a kit with a measured plunge, ⚓ Nate: it sat dimmed nearly
  always), D. ⛔ No J (⚓ Nate: almost
  no rotation uses it). N pressed right after an N raises its count, N1 → N2, up to the kit's
  chain length; the key shows what it will type next. At the chain's end it starts a new N1.
- **Skill and burst.** The kit's `casts` from the index, without the `tE`/`pE` aliases.
- **Wait and repeat: a key between its − and +** (⚓ Nate 2026-11-30). The wait key reads `~?s`
  and types `~0.5s` (`WAIT_FIRST`); with the caret after a wait it shows that wait, and − + step
  it by 0.5s (`WAIT_STEP`). There is no separate `~1s` or `~?s` key. The repeat key reads
  "×2 Repeat" and types `2[]` with the caret inside, so a bracket is never left open; keys then
  land inside it, and the key reads "×3 Done" (the group's count), stepping out past the `]`. Just
  after a group it reads that group's count. − + step the count (never under 2). A seat key inside
  a group closes it first. With actions selected in one turn, Repeat wraps them. Groups do not
  nest and cannot cross a switch, as the grammar says.
- **◀ ▶ ⌫.** On the desk they split the width of the box's Undo/Redo/Clear block in thirds,
  directly above it, so the two tiers read as one pad: the top tier acts where you are in the
  text (icon-only keys, big arrows), the bottom on history and the whole rotation (icon and word).
  ◀ ▶ move the caret one token. ⌫ removes the whole token before the caret, never a
  letter: a name goes with its `>`, and a mid-turn switch comes back out in one press. Right
  after a group it removes the group; just inside an empty one, the pair; just inside a full
  one, the brackets only. Undo and redo are the composer's own buttons.
- **Focus.** A press never takes focus from the box. Before the box has ever had focus, keys
  type at the end of the rotation rather than at the caret's resting place, 0.

## Open

- **Words on the keys** (平A, 重击, 下落攻击, 短E, 长E, 爆发Q rather than N, C, P, E, hE, Q): a copy
  proposal. Claude's suggestion is the word with the token small beneath it, so a key also
  teaches the notation. Keys also sidestep the A trap (a Chinese guide's A is a normal attack;
  KQM's A is an aimed shot).
- The bench's own empty seat still opens the Team Builder's swap mode; it could open this
  picker instead (Nate's call). The empty box's hint could point at the + keys (copy).
