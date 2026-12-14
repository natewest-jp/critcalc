# The Tracker's history views: round 2 (2026-12-13)

Round 2 of `docs/design/wish-history-plan.md`, on `round/history-views`. Rounds 0 and 1 and the rename are in `docs/rounds/wish-tool-round.md`. The views' wording is held for Nate.

## The wish log

- An import reads every banner of a Paimon.moe export (`tracker/lib/paimonLog.ts`). The result merges into the profile's own log (`ProfileRecord.wishLog`, `$lib/storage/wishLog.ts`) one second at a time. A ten-pull lands within a second, so it counts once, and an older export added after a newer one brings only what was missing.
- The merge runs on the stored record inside the profile write, so two tabs importing at once both keep their wishes (`session.test.ts`).
- The log lives on the profile record, not in a store of its own. A new object store would need a `DB_VERSION` bump, which an older build can't open, so a rolled-back deploy would strand every visitor's data.
- Backups keep the log (`backup.test.ts`). Once a merged history is older than the game's six-month window, a backup may be its only other copy.
- `tracker/lib/history.ts` reads the character banner: pity at every wish, and each 5★'s kind and counter. From 5.0 those come from the Radiance helper's replay; before 5.0, only a plain loss and the guarantee it gave. It also builds the chases, with a loss stacked under its guarantee, the chase under way, and sessions of wishes no more than two minutes apart.

## The views

- **Layout:** Odds, Chases, and Timeline are view tabs in the band. Odds stays mounted while another view shows, so its state and the profile's copy of it never part.
- **Chases** follows §6, including Nate's rulings that the demo predated: no version axis, and 4★s only when a character is highlighted. The chase under way is a dashed outline. The view opens on the newest finished chase.
- **Timeline:** 35% of its width goes to days and the rest to wishes (`marks.ts` `TIMELINE`). Behind the line are versions with their Luna names and banner phases from the archive, plus a strip for a held guarantee. The readout covers one session at a time. To assistive tech the plot is a slider, since the arrow keys step through sessions.
- **Ringed avatars** (Nate's idea): a ring 1px off the face says loss, guarantee, win, or 4★. A likely Radiance gets the Intertwined Fate's two ribbons: the ring, plus a tilted band that shows only outside the face, both in the item's gradient, sampled off the art Nate shared.
  - In Chases they mark the 5★ under each column and a loss above its column.
  - In the Timeline they mark the 5★s, and each 4★ whose ring clears the last avatar placed. A 4★ that would overlap stays a dot.
- **Colors** are new `app.css` roles (§ THE TRACKER'S MARKS) over new FATE and VIOLET primitives. Sizes are in `marks.ts`.
- **Sizing:** each chart measures its scroll area with `contain: size` and a floor. The axis stands beside the scroller rather than on a slab, and the scroller fades its left edge.

## Where we stopped (2026-12-13), to resume

Nate took a first look and tried it ("a fantastic start"), then stopped for the night. Nothing is merged or pushed. `round/history-views` sits on local `main`, which holds the unannounced Tracker. Nothing is pushed until the whole tool, its announcement, and the end of beta are ready (`docs/todo.md`).

### Before this branch merges

1. Nate's look at the second pass (below).
2. Counts written with separators ("1,751"), once the wording settles.
3. The e2e run on both engines (Chrome alone has been run, green), then `--no-ff` into `main`.

### Nate's rulings (2026-12-14)

- **The wording:** all 24 approved, with Nate's own lines for 5 (the empty state) and 7 (the import toast, which counts only the wishes an import adds, across every banner).
- **Odds and the history:** Odds follows the stored history behind a From history toggle; editing pity, the guarantee, or the counter lets go, so the odds can show any situation (a streamer's demonstration was the case). Odds' one-off import is gone; Find mine imports into the history.
- **Opening view:** the last view used, per profile, or the Chases once there is a history.
- **The look:** 2.5px rings stay (a circle has no straight edge for the half pixel to blur), 4★ rings 1px; the Radiance's second ring a slight oval past two diagonal sides, the Fate ends brighter. Chases: avatars inside the top of their bars, counts under the columns, the counter as a stepped line, no star. Timeline: zoomable, opening closer, bigger avatars that shrink when zoomed out.

### Held for Nate

1. His look at the round of changes above.
2. Two new strings: the toggle, "From history", and its note while on, "Pity, the guarantee, and the counter come from your wish history."
3. The Timeline's zoom buttons borrow the Planner's "Zoom in" and "Zoom out" messages.

### Still open from earlier rounds

- Held for Nate: the Help chapter's flavor line (brainstorm together), the radiant's silhouette (Nate is drawing it), then the phone tile art, the landing card, and the feedback form's "Where?" for the Tracker. The fourth tool door needs a look on a real phone, and the views a look in real Safari.
- The Help chapter covers only Wish odds; Chases and the Timeline need sections (new copy).
- Data gaps: the Luna version names and the banner names in Japanese and Chinese (`banners.ts`).
- Next in the plan (§5): round 3 (exact 50/50s for 5★s and 4★s from the archive, which also lets a 4★'s ring show its own 50/50), round 4 (Roster seeding), and round 5 (gap detection, the other banners, and further views). Then the launch, with the announcement and the end of beta (§8).
