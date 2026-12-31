# Wish History Plan

**Status:** Agreed (⚓ Nate 2026-12-13): the direction, the visual direction (§6), two views with split purposes (§6, ⚓ Nate 2026-12-13), and the move to a tool of its own (§7). Agreed (⚓ Nate 2026-12-15): the Overview (§6) and the share card (§9). Open: the weapon banner's charted weapon (§4.7), and the tool's name and copy.
**Scope:** A player's own wish history, read from an export and drawn as a timeline, in a new wish tool beside the Wish odds instrument it grows out of, with a banner archive behind it. Leaving beta is announced with it (§8).

---

## 1. Why, and what it isn't

The Wish odds instrument already imports a Paimon.moe export to read the Capturing Radiance counter. The same import holds the whole history, and players want to see it: pity at each 5★, how each 50/50 went, and where Radiance fired.

Nate's worry was attention from HoYoverse. The research (2026-12-13) found no takedown or notice against Paimon.moe or any other wish tracker; HoYoverse's enforcement has targeted leaks. The FTC's 2025 settlement with HoYoverse requires it to disclose odds, so a tool that helps players read their own odds runs with that, not against it. critcalc's version reads a file the player already has, keeps it in the browser, and aggregates nothing across players, which is a smaller footprint than Paimon.moe's.

What it leaves out: real-money totals. A summary of a year, a banner type, or the whole history is welcome on the share card (§9), as long as the player can leave out any figure, such as how many wishes they made (⚓ Nate 2026-12-15).

## 2. Settled

- **Two views, each with one job** (⚓ Nate 2026-12-13). **Chases** counts: one column per chase, with no time axis. **Timeline** places: a line through every wish at its own timestamp, over versions and banner periods. They split because a chase isn't bound to a time: pity and a guarantee carry across banners and versions (in the sample, a loss on one banner became the next 5★ three weeks later, on another banner), so an evenly spaced column labeled with a version claimed a time it didn't have.
- **Chases is one column per 5★** (candidate B of the four drawn in the demo; ⚓ Nate). A column is one run of wishes ending in a 5★, as tall as the pity it took.
- **It scrolls sideways** and opens at the newest pull, because many players' histories are several times longer than the sample's. No continuous zoom: the axis counts 5★s, so zooming reveals nothing new, and pinch or wheel zoom inside a scrolling page is the fiddly part on iPhone and Safari.
- **4★s are hidden in Chases until a character is highlighted** (⚓ Nate: unhighlighted ticks were noise). The highlight shows that character's copies at the wish they came on, with a count. In Timeline, 4★s are dots on the line (⚓ Nate). The highlight takes 5★s too (⚓ Nate 2026-12-14: a standard character's losses, or one character's road to C6), and it is shared by both views.
- **More than one view** (⚓ Nate): History first; a Luck view (pity at each 5★ against the model's odds) and a per-character list are candidates.
- **The Overview comes first** (⚓ Nate 2026-12-15): the tool always opens on it, and the other views are one click away (§6).
- **Kept in the profile, in this browser only.** Copy link never carries the history.
- **Labels say what the model can and can't know.** A Radiance at a full counter (9) is "likely"; a win at 6 to 8 might also have been one, and is labeled as a win. Such a win leaves the counter open between two values, and the odds take both (`docs/library/game/capturing-radiance.md` §5).

## 3. The banner archive

A data file of every banner: name, version, start and end, its featured 5★s and 4★s (and for the weapon banner, its two featured weapons). Built from two public sources cross-checked against each other, with each source's license read and its credit kept before anything is copied. Each patch's banners become a step in the daily check-in.

What it makes possible:

- **An exact 50/50 reading.** A loss is a 5★ not featured on that banner, which replaces the standard-pool list in `wishHistory.ts` (`STANDARD_FIVE_STARS`). That list breaks the day a standard character gets a limited banner of their own.
- **Paimon.moe's own label column** (export format 4, header "Guaranteed": won, lost, or guaranteed per row) is a cross-check for 5★s only (⚓ Nate). On the sample it matched the replay on all 30 5★s, calling a Radiance a win. Its 4★ labels are ignored: they mark 4★ weapons as featured on the character banner, put a loss straight after a loss, and give a guarantee with no loss before it.
- **Chronicled and weapon histories split by banner,** since neither carries a Fate Point across banners.
- **4★ 50/50s and 4★ guarantees** (⚓ Nate: valuable; many players wish for the 4★s alone).

Versions show as the game names them, the Luna name first and the number after it where there's room: "Luna I (6.0)" (⚓ Nate). The Lightrace Wish is a Chronicled Wish (⚓ Nate). The archive's README holds both.

## 4. What it unlocks, in Nate's order of interest

1. **Seeding the Roster from the history** (⚓ Nate, who had the idea too). Offered, never automatic, and only additive: it can add a character or raise a constellation, never remove ownership or lower one. A history misses free characters, Starglitter shop buys, and anything before the player's first export (an export can start after the game's six-month window had already dropped older wishes).
2. **4★ 50/50s and guarantees,** from the archive (§3).
3. **Carry-over made visible:** a guarantee earned on one banner and paid on the next. Visually simple and evident (⚓ Nate).
4. **Every copy of one character, across every banner.** A 4★ can come from any banner (limited character, standard, weapon, Chronicled), so the highlight should stack the banners the character came from, which needs a timeline compact enough vertically to stack (⚓ Nate).
5. **Gap detection:** when the pity count jumps, wishes are missing, and the view says where.
6. **Merging exports** (⚓ Nate: a must). A new export merges with the stored history, duplicates dropped. UIGF import (`docs/todo.md` § Queue) slots in here.
7. **The weapon banner's charted weapon** is not in the export. ⚓ Nate: a big point, to think through carefully before building. Options so far: ask once per banner (like the Radiance helper's questions), or infer it where the pulls allow and say when they don't.

## 5. Rounds

0. Promote Wish odds to a tool of its own, as it is today: a pure move (§7). Done.
1. The banner archive, with tests. Done.
2. The History views: Chases and the Timeline, the highlight, the feed, and merging exports. Done: `docs/rounds/history-views-round.md`.
3. **The Overview** (§6), stacked on round 2. Done: `docs/rounds/overview-round.md`.
   1. The "Next 5★" tile reads the Radiance counter. At a full counter the model makes the next 5★ featured, so "50/50" there contradicts Odds' own chart.
   2. Luck figures with their expected values, in `readouts.ts` with tests: average pity per 5★ against the model's mean, and the 50/50s lost against the number expected. The Overview and the share card both read them.
   3. The Overview view, its state with no history, and the full views slimmed to chart and feed.
4. **Every banner's Now:** pity on the weapon, standard, and Chronicled banners, read from the log the import already keeps. The weapon banner's Fate Points wait for §4.7. Done: `docs/rounds/banner-now-round.md`.
5. **The share card** (§9). Done: `docs/rounds/share-card-round.md`.
6. Exact 50/50s for 5★s and 4★s, and carry-over.
7. Roster seeding.
8. Gap detection and the further views. The other banners' views came early, before launch. Done: `docs/rounds/other-banners-round.md`.

Tests run against made-up fixtures, never a player's export.

## 6. The visual design

### Chases

Agreed (⚓ Nate 2026-12-13) after the first sketch read as cluttered: four fill colors of equal weight, a won 50/50 and a Radiance in nearly the same yellow, ringed dots on every column, rotated names, cut-off banner names, and a seven-item legend. The second sketch (the private demo) draws:

1. **One column per chase.** A lost 50/50 and the guarantee it gave are one chase for one featured character, so they stack: the loss as a dim block under the guarantee, a small gap between them. The column's height is the wishes the chase took. A 5★ that ends a chase on its own (a win, a Radiance, or a guarantee carried from a loss on an earlier history) is a column of its own.
2. **Neutral bars, color for moments.** Slate for a guarantee, dim slate for a loss, gold for a won 50/50, and the Intertwined Fate's gradient for a likely Radiance (⚓ Nate 2026-12-14, replacing gold with a star).
3. **4★s only when highlighted:** the chosen character's ticks across the columns at the wish they came on.
4. **Avatars, with no rings** (⚓ Nate 2026-12-14): the bars already say how each run ended. The featured 5★ stands on its bar as the game's full bust; a loss's standard character is the circle portrait at 60% of the bust, so the faces match, centered on the seam between the two runs and cut half out of each, with 2px of night around it (⚓ Nate 2026-12-15). With no wish made since the loss, its upper half stands on night. The bar is 1px inside the bust each side. Names and details are in a readout line above the chart, which shows the chosen column (the newest by default; click, or the arrow keys).
5. **No time axis** (⚓ Nate 2026-12-13, replacing the versions along the bottom): the banner and version a chase ended on are in the readout. Time is the Timeline's job.
6. **The Radiance counter as stacked strips** (⚓ Nate 2026-12-14) under the counts: three slate strips of three points each, filled from the foot, so a loss adds a whole strip and a win takes off two thirds of one. They run level through each column at the counter its 50/50 was rolled on and step between columns, so a Radiance shows as two strips ending at once.
7. **Numbers only where they say something:** each column's wish count under it. Every other figure is in the readout.
8. **A legend of four:** lost then guaranteed, won, likely Radiance, the Radiance counter.

The chosen chase's count sits in a solid pill and its bars are lit a little (⚓ Nate 2026-12-15); nothing is drawn behind the column. A history too short to fill the view widens its columns, and its busts far less (⚓ Nate 2026-12-15).

The scale runs from 0 to the longest chase (up to 180) with faint lines at each 90. The soft-pity band from the first sketch is gone from the main view; the Luck view is where soft pity shows.

### Timeline (⚓ Nate 2026-12-13, drawn in the private demo)

A line of pity against each wish's timestamp: it climbs through a session over a faint glass fill, starts again from the floor after each 5★ with no line down (⚓ Nate 2026-12-15), and runs flat while pity is held. A climb with the guarantee held is filled with a denser glass, each 5★ has its pity over it where there's room, and a banner period shows its featured 5★s' faces. 4★s are dots on the line. Versions and banner periods sit behind it, from the archive (§3), so a held guarantee shows as a flat stretch across banners.

Neither pure spacing is the shape (⚓ Nate): by date, a ten-pull lands within seconds, so each session is a vertical step with its 4★ dots stacked on it; by wish, the chart says little the Chases don’t. The shape is one blend (⚓ Nate), where a share of the width goes to elapsed days and the rest to wishes, so a session spreads into a ramp and a wait still takes room in proportion to its length. The demo's slider runs from all wishes to all dates. The share follows the zoom (⚓ Nate 2026-12-14): wishes dominate zoomed out, evening into a sawtooth, and time zoomed in. A wish climbs on a diagonal and time passes on a flat shelf. The view zooms, opens close on the newest wishes, and its cursor steps one wish at a time. A 5★ is never hidden: one that would overlap another is lifted above it, with a line to its pull.

**Avatars once the charts have room** (⚓ Nate's idea 2026-12-13, to try at full size): the Timeline's dots, 4★s included, become round character avatars, and a ring around each says what the pull was. The ring is 2–3px wide, with 1px of empty space between it and the avatar. A loss, a guarantee, and a win each get their own ring; a likely Radiance's ring is the Intertwined Fate's blue-to-pink gradient (Nate's reference picture), one ring like the rest (⚓ Nate 2026-12-14). A highlighted character's ring turns gold. A 4★'s ring reads its own 50/50 from the archive (§4.2). Where avatars would overlap, as in a ten-pull at whole-history scale, the chart falls back to dots. The Chases use the same ringed avatars for their portraits (⚓ Nate), so a pull looks the same in both views.

### The other banners (⚓ Nate 2026-12-15)

A Banner menu leads the Chases' and the Timeline's row, with only the banners the history has wishes on: Character, Weapon, Standard, and Chronicled in the Timeline, and the first two in the Chases. On the weapon banner a standard 5★ is a lost 75/25, the 5★ after it is guaranteed, and any other is "featured", never "won", because a Fate Point may have paid for it and the export doesn't say (§4.7). Either featured weapon ends a chase. A standard or Chronicled 5★ has its pity in a slate ring, with no outcome. Each banner keeps its own scale (77 on the weapon banner). Weapons are the game's icons on a slate disc, in the same rings.

### The frame (⚓ Nate 2026-12-14: concept A, with C's link)

The three views share one frame. The band's right end holds the frame's actions in every view, with a view's own (Odds' Defaults and Copy link) just before them. Each view opens with a headline in the readout type, then one control row, the chart, and its legend. Odds keeps the instrument's own headline at its top left and has a sidebar of its own beside its control row and chart, always open (⚓ Nate 2026-12-31; before it, Odds took the whole width). Its two tabs, Radiance counter and From history, say whose numbers the chart uses: the player's own, with their line of 5★s, or the history's. The weapon and 4★ banners have no Radiance, so there the chart has the whole width. The Chases and the Timeline have the history panel on their right: every chase, or every 4★ and 5★, newest first, filtered to the highlighted character's copies. It is also the readout. It speaks the Overview's language (⚓ Nate 2026-12-15): sheer glass, faces in the charts' rings, white names, and bold numbers, with two lines to a 5★ or a chase and one to a 4★. The chosen row opens up, with its number as a figure and its run on a track. Days stand left of the faces, once each, with a line from the date to the last of its day's wishes. A 4★'s track is ten steps, its place since the last 4★ (⚓ Nate 2026-12-15). The list fades at either end when there is more past it. The Timeline's cursor stops on 4★s and 5★s. In the Chases, a highlighted 5★'s gold is on the bars that led to them. The highlight and the chosen wish are shared: choosing a chase puts the Timeline's cursor on its 5★, and moving the cursor chooses that chase.

Odds' companion strip is painted by how the goal's last copy came (⚓ Nate 2026-12-15: as the Overview's curve is): gold for a won 50/50, the Fate gradient for a likely Radiance, slate for the guarantee, each pull's chance split between them. The character and weapon together stay one plain color, since that goal ends on two banners' outcomes at once.

**Edges:** a chart's y axis is as wide as its longest number, which starts on the view's left edge, and its lines run to the view's right edge (`marks.ts` `axisWidth`). In the Timeline only the wishes keep off the edges, for their avatars.

### The Overview (⚓ Nate 2026-12-15)

A dashboard: every answer front and center in big, readable numbers, with small charts neatly laid out below them. It is the first of four tabs (Overview, Odds, Chases, Timeline), and the tool always opens on it. A small chart is a link to its full view, another banner's pity is a link to that banner's Timeline (⚓ Nate 2026-12-15), and the Overview tab is always the way back, so the tool stays one level deep.

- **It answers in the order a player asks** (⚓ Nate 2026-12-15): when am I likely to get the next character I want, how lucky have I been, and then the history.
- **Two ranks of figure, two sizes** (⚓ Nate 2026-12-15: text of the same importance is the same size, and that size may scale with the screen). The first rank is the character banner's pity, the chance the next 5★ is the featured character (with the guarantee or the Radiance counter under it), and the three luck figures. The second is the pity on the other banners, the wishes made, and the pulls at which the next featured 5★ is likely.
- **When, as numbers** (⚓ Nate: numbers, not a bare odds chart). The curve runs over the pulls from now to the next featured 5★, with one spike, or two on a 50/50. Beside each spike stand its range of pulls and the chance of having the character by its end. A spike is painted as the Chases paint that outcome: gold for a 50/50 won, the Fate gradient for a likely Radiance, slate for the guarantee.
- **Mostly night, one sheet of glass** (⚓ Nate 2026-12-15: mostly night, with tasteful use of glass). The glass holds the first question, and is Odds' door. Everything else is kept tidy by alignment: every row splits at one column, the figures in the glass stand on the same thirds as the other banners under it, the luck tracks share a left edge, and every tile has one inset. The Chases', the Timeline's, and the other banners' glass comes up under the pointer. No kicker heads a group on night (⚓ Nate 2026-12-15: the gold-ruled header lives in full-screen text sections and inside grounds, not on night).
- **Luck is three figures against the model:** average pity per 5★, the 50/50s won (⚓ Nate: won, not lost), and wishes per featured 5★ (⚓ Nate: more useful than a count) with the shortest and longest chases on its track. Pity luck and 50/50 luck move independently, so one figure would hide that. Each is a fill on a track, with the model's expectation as a tick, and under it the number and the one word "expected" (⚓ Nate: not "The model expects" three times, and a line of its own under the tracks went unnoticed). The figures are whole numbers (⚓ Nate 2026-12-15). No wall of the 5★s pulled (⚓ Nate: players know their own pool, and the Roster shows it).
- **It fills the tool** (⚓ Nate 2026-12-15: dynamic, bold, readable, and no vast dead space at any size). On a desk the rows stretch to the tool's height; below it everything stands in one column and scrolls, with the other banners' pity snug under Now so the pity on every banner is together (⚓ Nate 2026-12-15).
- **Each small chart answers one question by itself, and is never a crop of the full view.** Chases is the newest chases with their busts, as many as fit. The Timeline is a recent stretch short enough to read at that size, as many wishes as fit, its climbs filled, its 5★s as small ringed avatars (⚓ Nate 2026-12-15) and its 4★s as dots.
- **With no history yet,** the Overview invites an export and says that Odds works without one (⚓ Nate: Odds is useful alone, and must not get lost for players who don't track wishes). The invitation is the larger panel, with the tab's own chart drawn beside it, unlabeled. Under it stands the Overview's own Odds tile, already working: it reads what Odds is set to, so a player who sets their pity there sees it here (`NoHistory.svelte`, `NowTile.svelte`). The Chases and the Timeline show the invitation alone.
- **On a phone,** the spikes' numbers stand in a row above the curve when they don't fit beside their spikes, and the other banners stack.

## 7. A tool of its own

The tool is the **Tracker** (Wish Tracker), and its figure is **a meteor watcher's chart**: a round star chart with trails fanning out from the shower's radiant, a few in gold and purple (⚓ Nate 2026-12-13). Beside the ephemeris, the astrolabe and the observatory, the figure is the **radiant**, the point a meteor shower's trails fan out from (⚓ Nate). The silhouette is Nate's to draw. Nothing ships until the whole tool is ready: it goes live together with its announcement and the end of beta (⚓ Nate, §8).

Agreed (⚓ Nate 2026-12-13): Wish odds leaves the Visualizers and becomes a fourth tool, with History beside it, before History is built, so the move happens while there's least to move.

- **Why:** an instrument is one chart you work in, with at most one companion strip, and has to work tiled (`docs/design/visualizers-design.md` §1–§2, §7). This has several views, its own stored data, imports, and a way to change the Roster. A route of its own also gets its own page title and description for search.
- **What the move takes:** a new route with redirects from old Wish odds links (Copy link URLs must keep working), its `seo.ts` entry and sitemap line, Help chapters, messages in every drafted locale, and the e2e specs.
- **The phone top bar** already has 30px doors about 2px apart at 320 (`docs/todo.md` § Queue, Touch and small screens). A fourth door needs Nate's look on a real phone.
- **The rule for later (Claude's proposal):** an instrument becomes a tool when it needs its own stored data, more than one view, or reaches outside itself. Artifact odds, with its reroll simulator, is the next candidate (⚓ Nate).

## 8. Leaving beta

⚓ Nate (2026-12-13): the site leaves beta, announced together with the new tool. The site has been stable, the groundwork is solid, and leaving beta doesn't end the improving. What it touches, each item's wording Nate's: the BETA tag, the Beta page, mentions of beta in Help and the pages, and the What's new entry that announces both.

## 9. The share card

A PNG the player makes to share their wishing, built thoughtfully as a round of its own (⚓ Nate 2026-12-15).

- **The card says what the Overview says:** its figures come from the same readouts and it draws them the same way, at a fixed width of 1200. Its height is what it holds, so a figure left out leaves no hole.
- **One canvas is both the preview and the PNG** (`shareCardPaint.ts`), so the two can't differ. It stands on the timeline export's ground (⚓ Nate 2026-12-15): the night scene with the stars low behind the content, and the site's lockup, shared through `exportPage.ts`. An SVG was considered and dropped: drawn onto a canvas it can't reach the page's fonts or images.
- **The whole history, or one year,** of the character banner. The other banners' cards wait for their own views (§5, round 8), since they could only show average pity today. A 5★ counts in the year it came, with all its pity, and a chase in the year its featured 5★ came.
- **Every figure can be left out,** and the wishes made start out (⚓ Nate), so nobody shares their total by accident. Real-money totals are never on it (§1).
- **The Chases are an option, the Timeline isn't** (⚓ Nate): bars with busts stay legible at card size, while the Timeline's sawtooth would not. The newest 24 fit.
- **The usual suspects** (⚓ Nate 2026-12-15, in place of the 3★ weapon pulled most): how many Debate Clubs, Eyes of Perception, and Qiqis, the pulls everyone groans at, one to a rarity, on every banner. They show even at none, and whether or not the wishes made do (⚓ Nate): a count of one weapon gives only a loose idea of the total. They live on the card alone.
- **The nemesis** (⚓ Nate 2026-12-15, Claude's idea): the standard character who won the most of the player's 50/50s, the latest on a tie. It stands beside the suspects under a heading of its own, and when it is Qiqi she stands twice, for two different counts.
- **The dialog holds room for the card with everything on it** (⚓ Nate), so the choices never move as the card changes.
- **Luck's three figures share a checkbox** (⚓ Nate 2026-12-15): it sets all three, and is on while any of them is.
- **Nothing identifies the player:** no UID, no profile name, and a fixed title.
