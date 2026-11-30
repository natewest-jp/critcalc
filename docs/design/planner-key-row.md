# The planner's key row, on desktop and from the seats

A player asked for a row of buttons above the planner's input: slots 1–4, 平A, 重击, 下落攻击, 短E,
长E, 爆发Q, a wait, and the like, so a rotation is tapped rather than typed. They named two gains
besides speed: no typing character names, and no misreading of nicknames.

## What exists

It is mostly the phone's key row (⚓ Nate 2026-11-29), which already offers every legal action
for the character the caret is in (`dockKeys` in `RotationTimeline.svelte`): `>`, that
character's casts from the eager index, N, C, P when the kit has one, and 1–5 after an N.

## What the request adds (Claude's assessment)

1. **Desktop.** The row lives only in the phone dock; on desktop it needs a place above the box.
   A layout call, best judged in a demo.
2. **Names from the seats, not the text.** At a turn's start the row offers the names already in
   the notation, so an empty rotation offers none. It should offer the four bench seats, each
   labeled with its portrait and the name in the page's language, typing the notation name. That
   removes the nickname problem rather than parsing around it. Portraits over 1号位, since the
   bench shows faces, not numbers.
3. **A wait key.** `~1s` with the 1 selected for overtyping, and `~?s` (duration unset, what
   接输出 converts to).
4. **Words on the keys.** 平A, 重击, 下落攻击, 短E, 长E, 爆发Q rather than N, C, P, E, hE, Q: Nate's
   copy call. Claude's suggestion: the word, with the token small beneath it, so a key also
   teaches the notation. Keys also sidestep the A trap (a Chinese guide's A is a normal attack;
   KQM's A is an aimed shot).

## Next (⚓ Nate 2026-11-29)

A demo on a branch, items 1–3, with item 4 proposed as copy. Tracked in `docs/todo.md`.
