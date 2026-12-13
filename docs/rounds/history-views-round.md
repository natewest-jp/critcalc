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

1. Nate's look at the views and the rings. Then the wording: the list below, held as proposals and drafted in Japanese and Chinese.
2. Counts written with separators ("1,751"), once the wording settles.
3. The e2e run on both engines (Chrome alone has been run, green), then `--no-ff` into `main`.

### Questions for Nate

1. Should Odds read pity, the guarantee, and the counter from the stored history when there is one, with a line saying so, and drop its own one-off import? Claude recommends yes.
2. Which view should the Tracker open on? Today it always opens on Odds. Claude recommends Chases once a profile has a history, then the last view used, per profile.
3. The look: ring width and gap (`marks.ts` `RING`, 2.5px and 1px), the Fate band (`FATE_BAND`), the avatar sizes (`AVATAR_R`), whether the Timeline's 4★ avatars are too busy, and the dashed outline for the chase under way.
4. The import toast counts every banner (2,559 in Nate's export) while the summary line counts the character banner (1,751). Claude proposes "Added {count} new wishes across every banner."

### The wording, proposed (all new)

1. The tabs: Odds · Chases · Timeline
2. Add an export
3. Remove the history
4. Wish history removed.
5. The empty state: Read a Paimon.moe export to see every chase and every wish. It's kept in this browser, in this profile, and each export you add joins what's there.
6. This history has no character banner wishes yet.
7. Added {count} new wishes. (see question 4)
8. Nothing new: the history already had every wish in that export.
9. {count} character banner wishes, {first} to {last}
10. Chases: {name} · {count} wishes · {version}, {banner}
11. Lost the 50/50 to {lost} at {lostPity}, then guaranteed at {pity}
12. Won at {pity}, likely by Radiance: the counter was full
13. Won the 50/50 at {pity}
14. Guaranteed at {pity}
15. Under way: {count} wishes since the last 5★
16. Under way: {count} wishes since losing the 50/50 to {lost}, with the guarantee held
17. Highlight · No one
18. {name}: {count} copies in this history (and ", past C6" past seven)
19. Chases legend: Lost, then guaranteed · Won the 50/50 · Likely Radiance
20. Timeline: {day} {time} · {count} wishes from pity {from}
21. {name}, {kind} at {pity}, where kind is one of: lost the 50/50 / the guarantee / won the 50/50 / a likely Radiance
22. pity after {pity} · guarantee held · 4★ {names}
23. 4★s: Characters · Characters and weapons · Hidden
24. Timeline legend: Lost the 50/50 · Guaranteed · Won the 50/50 · Likely Radiance · Guarantee held · 4★

### Still open from earlier rounds

- Held for Nate: the Help chapter's flavor line (brainstorm together), the radiant's silhouette (Nate is drawing it), then the phone tile art, the landing card, and the feedback form's "Where?" for the Tracker. The fourth tool door needs a look on a real phone, and the views a look in real Safari.
- The Help chapter covers only Wish odds; Chases and the Timeline need sections (new copy).
- Data gaps: the Luna version names and the banner names in Japanese and Chinese (`banners.ts`).
- Next in the plan (§5): round 3 (exact 50/50s for 5★s and 4★s from the archive, which also lets a 4★'s ring show its own 50/50), round 4 (Roster seeding), and round 5 (gap detection, the other banners, and further views). Then the launch, with the announcement and the end of beta (§8).
