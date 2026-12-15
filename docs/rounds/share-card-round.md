# The share card (2026-12-15)

Round 5 of `docs/design/wish-history-plan.md`, on `round/share-card`, stacked on `round/overview-balance`. The design is the plan's §9. Claude proposed it in writing, and Nate agreed to all of it, suggesting the timeline export's scene, star keep-out, and logo.

## What was built

- **`shareCard.ts`** (with tests): the period's figures, and the years to choose from. The history is replayed whole and then cut, so a year that opens on a guarantee reads as one.
- **`shareCardPaint.ts`:** the card on one canvas, over `paintSceneBackdrop`, in the page's faces, its colors read off the page's roles as it draws. Its label lists the figures for a screen reader.
- **`ShareCard.svelte`:** the dialog, in the site's `InspectModal`. The PNG is made as soon as the card is drawn, because Safari refuses a copy that has to wait for one. What a button did is said beside it, since a toast sits behind the dialog.
- **`exportPage.ts`:** the lockup, image loading, and delivering the file, moved out of `timelineExport.ts` so both exports share them. A timeline PNG was exported and looked at afterward, and its lockup is in place.
- The 3★ weapons button is gone from the Chases and the Timeline, with its component and strings.

## Nate's changes (2026-12-15)

- **Luck** has a checkbox of its own over its three. Claude kept the three in view while it is off, so one of them can be turned back on alone.
- **The usual suspects** replace the 3★ weapon pulled most: Debate Club, Eye of Perception, and Qiqi (`FAMOUS` in `shareCard.ts`), counted whatever the wishes made are set to. The two weapons' icons are the game's, from the address genshin-db lists. Other locales show the singular, since the plurals are English's.
- Considered and left for Nate: a "nemesis", the standard character who won the most of the player's 50/50s.

## Where it differs from the proposal

- **Taller:** about 1140px as it opens and 1220 with everything on, where the proposal guessed 675. At the proposed type sizes the Chases need the height.
- **The wishes made** read "wishes across every banner", the Overview's label, because the line under the title says "Character banner".

## Knobs

`CARD` at the top of `shareCardPaint.ts`: every size on the card, with the Chases' plot height (`plot`) the one that changes its shape most. `MAX_CHASES` in `shareCard.ts`.

## Held for Nate

- The look of the card and the dialog, and a real Safari and iPhone check, Copy image above all.
- "The usual suspects" and "Luck", drafted in place. The rest of the wording is approved.
- ja and zh show the English for now.

## Before merging

- Chrome e2e is green (74 passed, 1 skipped). The earlier branches' lists, both engines' e2e, and the Safari look come first. Nothing is merged or pushed.
