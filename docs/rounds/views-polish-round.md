# The other tabs, polished: Odds, Chases, Timeline, and the history panel (2026-12-15)

On `round/views-polish`, from local `main`. Nate asked for each tab but the Overview to get attention: the Overview's fill and no line down in the Timeline, the Chases' standard portraits cut half out of each bar, a more professional history panel with a fade at both ends, and Odds' headline back at its top left. No wording changed.

## What was built

- **Odds** has the whole width and its own headline again. From history moved from the side column to the toolbar, beside the settings it fills in. The sentence that used to appear while it is on is its tooltip, so the chart no longer moves as it turns on and off.
- **The history panel** (`TrackerAside.svelte`, rebuilt) takes the Overview's language: sheer glass in place of the slate, faces in the charts' rings, white names in place of gold and violet ones, and bold numbers. A 5★ or a chase takes two lines, a 4★ one. Days moved from headings onto the rows, and a heading marks each change of year. The chosen row has a larger face, its number as a figure, and its run on a track.
- **The pin gives way at the list's ends.** The chosen row is still held at one height, but the newest rows now start at the top. Before, the list opened on an empty band.
- **Chases:** the standard character sits on the seam (`faceY`). With no wish made since a loss, the empty dashed outline is gone and the portrait stands half on night.
- **Timeline:** the glass fill, and no line down. Claude's additions: a denser fill for a climb with the guarantee held, in place of the gold strip (gold means a won 50/50 everywhere else); each 5★'s pity over its avatar; the featured 5★s' faces in the banner lane; and a cursor that passes behind the avatars with a halo on the chosen one.
- **Fixed along the way:** the lane cut names to their first word ("Hu", "Kamisato"), and now shows the site's names; months no longer print over each other zoomed out; both charts fade only at an edge with more past it (the first bar used to be dimmed at rest); both grow past 640px tall on a large screen; and the Chases scroll to a chase chosen in the panel or the Timeline, where the chosen column could be off screen.

## Nate's second look (2026-12-15)

Nate kept all of it, and asked for four changes:

- **The chosen column's count sits in a solid pill,** and its bars are lit a little. The gold line under the count went unnoticed. A pane of glass behind the column came next, and framed a 50/50 loss into a Poké Ball (Nate): a ringed face between two shades. Dimming the others was turned down, since a chase is always chosen and dimming already means a highlighted character.
- **Hovering a bar or its row lights both** (`hot`, held by the page). A bar whose row is out of view brings it in, and leaving the chart puts the list back. A row never scrolls the chart; its click does.
- **The hover has no fade, and the cutouts are clips instead of masks.** Nate felt a hitch in Chrome. The fade repainted the masked bars about nine times a hover: 47.7ms of raster over 13 hovers, now 3.8ms with the cutouts and 1.3ms without any, so the portraits stay on the seam.
- **A 4★'s bar is its own ten:** steps filled to its place since the last 4★ (`pity4`, tested), while the number stays its 5★ pity. A 5★ doesn't reset that count, so a 4★ it displaces is drawn on eleven steps.
- **Dates stand left of the faces,** once a day, and with more wishes that day a line hangs from the date and turns in at the last of them. The panel is 21.5rem wide for it. A chosen row that isn't its day's first says the date itself, since the date may have scrolled away.
- **No version shading** in the Timeline: the lane at the top says it, and the fills read clearly.

## Checked

Made-up histories (six years, a history ending on a loss, and 5★s one or two wishes apart) and a real export, in Chrome at 390, 1060, 1440, and 2400 wide.

## Knobs

`marks.ts`: `LOG_FACE` (the panel's faces and the pin), `LANE_FACE_R`. `TrackerAside.svelte`: `--ta-glass`, `--ta-plate`, `--ta-fig`, `--ta-bar`, and the list's `--scroll-fade`. `--ta-date-w`, `--ta-thread`. `ChasesView.svelte`: `CUT`, `PILL`, `.cv-lit`. `TimelineView.svelte`: `.tv-climb` (the two fills), `HALO`, `PITY_FROM`.

## Held for Nate

- A look in real Safari and on an iPhone. Nate has checked the hover in Chrome.
- **Other banners in the two charts** (agreed, ⚓ Nate 2026-12-15: a round of its own before launch). Claude recommended the Timeline for every banner, and the Chases for the weapon banner as well, as a round of its own before launch. Pity is exact on every banner. The archive can say whether a weapon 5★ was one of the two featured, but never which one was charted (plan §4.7). The site has art for few 5★ weapons, so the art comes first: genshin-db names an icon for all 75 that have been featured. The HoYoverse address it lists has only 37 of them; enka.network/ui and gi.yatta.moe/assets/UI answer for all 75 (checked 2026-12-15). Nate asked for the 4★ weapons too, since some are wished for as much: 45 have been featured, and enka has them all. At 128px webp, the 75 come to about 460 KB and the 45 to about 230 KB, loaded only as they show.
- **Wider columns on a short history in the Chases** (kept, ⚓ Nate 2026-12-15, in place of the ruling of 2026-12-14 that bars never stretch). A column widens from 56px to at most 96 to fill the view, and its bust from 42px to at most 50 (`CHASE_AVATAR` `columnMax` and `fullMax`), so most of the width goes to the night between.

## Where it stands

Merged into local `main` on 2026-12-15, not pushed. Both engines' e2e was green on the finished round (149 passed, 1 skipped).

**Next, in a fresh session: the other banners.** Start by proposing the wording: the control that picks a banner, and what a weapon chase's outcomes are called, since "won the 50/50" is wrong there (75% for the two featured, and the export never says which was charted). Then the weapon icons (75 5★ and 45 4★, named by genshin-db's `filename_icon`), the Timeline for every banner, and the Chases for the weapon banner. The standard banner stays out of the Chases, having no featured 5★ to chase. Made-up exports to test with are in `scratch/tracker-made-up-histories/` (character banner only, so the new round needs weapon rows too).
