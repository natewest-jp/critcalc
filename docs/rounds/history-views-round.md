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

## Where we stopped (2026-12-14), to resume

The wording round and the feed are built (below), and the session closed for the day after Nate's look at the feed. **Next:** Nate has refinements to the feed in mind, not yet stated; start there, then the held drafts and the old strings' removal (§ The feed). Nothing is merged or pushed. `round/history-views` sits on local `main`, which holds the unannounced Tracker. Nothing is pushed until the whole tool, its announcement, and the end of beta are ready (`docs/todo.md`).

**The review of 2026-12-15:** Claude listed what players want first from their history and compared the tool against it, against dashboard practice, and against the site's own look. Nate agreed with every finding and added two directions: an Overview that opens the tool, and a share card. Both are now in the plan (§6 The Overview, §9, and the rounds in §5). Round 3, the Overview, stacks on this branch. Two findings belong to it: "Next 5★" reads "50/50" at Radiance counter 3, where the model makes the next 5★ featured, and no luck figure has an expected value beside it. Nate's feed refinements are still to come and fit with the Overview, since the full views' column becomes the feed alone.

### Before this branch merges

1. A look below 1024px (unchecked since the column took the readout), Nate's look in real Safari (the bars' gold outline and the gold rings are SVG strokes), and the e2e run on both engines (Chrome alone has been run, green), then `--no-ff` into `main`.

### Nate's rulings (2026-12-14)

- **The wording:** all 24 approved, with Nate's own lines for 5 (the empty state) and 7 (the import toast, which counts only the wishes an import adds, across every banner).
- **Odds and the history:** Odds follows the stored history behind a From history toggle; editing pity, the guarantee, or the counter lets go, so the odds can show any situation (a streamer's demonstration was the case). Odds' one-off import is gone; Find mine imports into the history.
- **Opening view:** the last view used, per profile, or the Chases once there is a history.
- **The rings:** 2.5px stays (a circle has no straight edge for the half pixel to blur); a 4★'s is 1px; the Fate gradient's ends are a rung brighter. (The Radiance's second, oval ring was later removed; see § The gold.)

### The second pass, after Nate's looks (2026-12-14)

Built as `experiment` and `tune(nate)` commits on this branch, each looked at and kept.

- **Chases:** no rings on any avatar, since the bars say how each run ended. The featured 5★ stands on its bar as the game's full bust (42px, Nate's value); a loss's standard character is the circle portrait cut out of its block with a pixel of night around it, at 60% of the bust (Nate's measure in Affinity, so the faces match). The bar is 1px inside the bust each side. A likely Radiance's bar is the Intertwined Fate's gradient; won is gold, a guarantee slate, a loss dim slate. Each column's count sits under it, and the Radiance counter is stacked slate strips, one per point, stepping between columns (Nate kept slate over a gold top strip). Back-to-back 5★s were checked against a made-up export: a guarantee straight after an early loss stands on the loss's avatar.
- **Timeline:** a wish climbs on a diagonal and time passes on a flat shelf. Days' share of the width follows the zoom (10% all the way out, a sawtooth; 65% all the way in). The cursor steps one wish at a time (Shift: ten), and the readout tells that wish's session. A 5★ is never a dot: one that would overlap another is lifted above it, with a line down to its pull.
- **Knobs:** `marks.ts` (`RING`, `FATE_BAND`, `AVATAR_R`, `CHASE_AVATAR`, `TIMELINE`) and `ChasesView.svelte` (`STAND`, `CUT`, `RIM`, `OVERHANG`, `STRIP_H`, `STRIP_GAP`).
- **Gates:** small tunes commit without them (Nate); the four gates and Chrome e2e (74) ran green at the end of the pass.

### Next: the tool as a whole, in a fresh session (⚓ Nate 2026-12-14, built below)

The charts are nearly done; the next work is the Tracker's UI as one tool. Nate asks the next session to consider broadly how to make it feel unified: where buttons and controls sit, side columns, and how the three views share one frame. Ideas already agreed in principle (Claude's, liked by Nate):

1. **A side column on the Chases** (as the Crit heatmap uses its side), there at every history length so the layout never changes shape: where you are now (pity, a held guarantee, the counter in words, tied to Odds' From history), and the 50/50 record (won, lost, likely Radiance, average wishes per featured 5★). The bars keep their size and never stretch; a short history leaves night between them and the column. New copy, proposed first.
2. **The chase under way:** a 1-wish dashed outline can't be seen and its count reads as a finished chase; dim the count and give it a mark or a least height.
3. **The selected column:** drop the tall pale slab (no slabs, `.claude/rules/ui.md`) for the count brightened with a short gold underline.

### The tool-wide pass (2026-12-14)

Nate picked concept A (one frame, one column) with concept C's link between the charts, and asked for 5★s in the highlight. Built as `experiment` commits.

- **The band:** the frame's actions stay put in every view (Add an export, then ⋯ with How it works, Report a problem, and Remove the history); Odds' Defaults and Copy link sit just before them. From history moved into the column.
- **Each view opens the same way:** a headline in the readout type (Odds' chance, the chosen chase's wishes, the cursor wish's pity), one control row, the chart, the legend.
- **The side column** (`TrackerAside.svelte`), groundless on night: Now, the 50/50 record, the highlighted character's copies, and the view's choice (the chase, or the cursor's session as its 4★s and 5★s). Below 1024px it follows the chart, its sections side by side. Knobs: `--wt-aside-w` and `--wt-aside-gap` (`+page.svelte`), `--ta-gap`.
- **Shared state:** the highlight and the chosen wish live on the page. Choosing a chase puts the Timeline's cursor on its 5★; moving the cursor chooses that chase; a copy or a session row in the column takes both there.
- **The highlight** (`HighlightPicker.svelte`) lists 5★s, then 4★s, with faces and copies. A 5★ dims everyone else (`DIM_OTHERS`); a 4★ in the Timeline is an avatar at every copy, the rest dots.
- **§ Next 2 and 3:** the chase under way has a least height (`OPEN_MIN`), a faint fill, and a dim count; the chosen column is a short gold line under its count (`SEL_W`, `SEL_GAP`).
- **The Timeline's lane labels** hold to the view's left edge while their span runs past it.
- The numbers come from `lib/readouts.ts` (`readouts.test.ts`). Gates and Chrome e2e (74) green.

### The column takes the readout (2026-12-14)

Nate's read of the first pass: the big headline and the column split the eye, and the column needed weight.

- The column is one box in the Planner aside's material and holds the readout (Odds hands its headline over through `headless`), then Now and the 50/50s as figure tiles, the highlighted character's copies, and the record of every 4★ and 5★ (Nate: users will want it all the time), following the cursor.
- The Timeline's cursor stops only on 4★s and 5★s, weapons included.
- A highlighted 5★ wears gold: a ring on circles, and a gold edge traced around the Chases' bust. Picking someone in the Timeline backs out until every copy fits and puts the cursor on the newest.
- The 3★ tally is a quiet button at the legend's end (Nate's easter egg).
- After the other banners: a highlighted character's copies stacked across banners (the plan's §4.4).
- Not rechecked below 1024px in this pass (the window wouldn't resize).

### The gold, and the close of the session (2026-12-14)

- A highlighted character's own ring turns gold, Radiance's included; nothing is drawn outside it. A won 50/50's ring is gold already, so it doesn't change (Nate's call whether the highlight needs a brighter gold).
- A likely Radiance's ring is one gradient ring: the tilted oval second ring is gone (⚓ Nate, replacing the earlier ruling on it).
- In the Chases the gold is on the bars that led to the highlighted 5★ (the whole chase for a featured one, the loss's block for one a 50/50 gave), never on the avatars. Knob: `HIGHLIGHT.bar` (`marks.ts`).
- The Timeline opens on 4★ characters and weapons; a 4★ dot is `DOT_R` (3). Clearing a highlight returns the Timeline to its zoom, scroll, and cursor from before it.
- The column is the Planner bench's slate (`ctx-dark` `--surface`).
- Gates and Chrome e2e (74) green at `632765f5`.

### The wording round (2026-12-14)

Claude read every string in the column against two questions (the most natural way to say it, and what the player wants to know), and Nate approved the list, with his own line for the Timeline's headline.

- **Dates** carry no time, and no year when it's this year's. The list of every 4★ and 5★ is headed by day, not by session. The history's span is in months.
- **The Timeline's readout:** "77 pity" on the figure's line (Nate's layout), then "Qiqi, Nov 8", then on a 5★ how it went in the legend's words, then the banners by their featured 5★s ("On Mitya and Furina's banners, 7.2"). The session line ("3 wishes from pity 3") is gone.
- **The Chases' readout:** "at pity" written out, and the banner's title dropped for "Nov 10, in 7.2", since the chase already names its character. A chase under way after a loss no longer repeats that the guarantee is held.
- **Now:** the guarantee tile is "Next 5★", reading "50/50" or "Guaranteed".
- **The record:** "wishes per featured 5★, on average", counts with separators, the list's number column labeled "Pity", and the kind tags "guaranteed" and "likely Radiance".
- **Pulls and wishes** (⚓ Nate): pulls for ones you have or will make, wishes for ones you've made. The copy already split that way; the rule is in the glossary.
- The eight strings the old readout used, the session line, "Held", and the old column's "This chase" and "This session" are removed. ja and zh follow.

### The feed (2026-12-14, experiment)

Nate's idea: the highlighted row of the 4★ and 5★ list already said what the readout said, so the list becomes the readout. Claude's four picks, which Nate approved:

- **Each view's list follows its chart's unit:** a row for every 4★ and 5★ in the Timeline (its pity, under "Pity"), and a row for every chase in the Chases (its wishes, under "Wishes"). Newest first.
- **The chosen row is enlarged and held at one height** (the pin, `--ta-pin`), with the newer rows above it fading out. The Timeline's enlarged row is the name and pity, then the day and how a 5★ went, then the banners. A chase's is the name and wishes, then the day and version, then how it ended, with room for two lines so the height never changes. A day heading is left out right above the enlarged row, which already says the day.
- **Scrolling is free;** choosing a row or moving the cursor in a chart brings the choice back to the pin.
- **Odds keeps its chance on top, in the same room.** The feed (and Odds' readout) takes the box's spare height above `--ta-feed-h`, so Now and the 50/50s sit at the box's foot in every view.
- A hidden live line tells a screen reader the chosen row.
- **With a highlight, hovering the Timeline no longer moves the cursor** (⚓ Nate: crossing the chart after choosing someone carried the feed away). A press still chooses, and the cursor and arrow keys stop only on that character's copies (the keys were Claude's addition, so the chart never rests where the feed has no row; Nate hasn't ruled on it).
- **Hover never scrolls the Timeline.** A pointer near an edge could pick a 4★ or 5★ just past it; bringing that into view jumped the chart half a width, which put another stop under the pointer, and so on. The pointer now takes only a stop on screen, and a cursor it moved never scrolls the view.
- **The highlight filters the feed** (⚓ Nate): with a character chosen, the feed in either view is their copies, as wishes with their pity, under their name and count; the copies section is gone. The enlarged row is the copy the Timeline's cursor is on, or the newest copy in the Chases' chosen chase, and none when the charts are on someone else.
- New drafts, held for Nate: "Wishes" (the Chases' number column), "Under way" (the chase under way's row), and "Lost the 50/50 to {lost} at pity {pity}" (that row's line after a loss). The old readout's strings (`tr_pity_unit`, `tr_hd_wish`, `tr_hd_chase`, `tr_hd_open_held`) and the copies section's (`tr_copy_lost`, `tr_copy_five`, `tr_copy_four`) go once Nate keeps this shape.

### Held for Nate

1. Two new strings: the toggle, "From history", and its note while on, "Pity, the guarantee, and the counter come from your wish history."
2. The Timeline's zoom buttons borrow the Planner's "Zoom in" and "Zoom out" messages.

### Still open from earlier rounds

- Held for Nate: the Help chapter's flavor line (brainstorm together), the radiant's silhouette (Nate is drawing it), then the phone tile art, the landing card, and the feedback form's "Where?" for the Tracker. The fourth tool door needs a look on a real phone, and the views a look in real Safari.
- The Help chapter covers only Wish odds; Chases and the Timeline need sections (new copy).
- Data gaps: the Luna version names and the banner names in Japanese and Chinese (`banners.ts`).
- Next in the plan (§5): round 3 (exact 50/50s for 5★s and 4★s from the archive, which also lets a 4★'s ring show its own 50/50), round 4 (Roster seeding), and round 5 (gap detection, the other banners, and further views). Then the launch, with the announcement and the end of beta (§8).
