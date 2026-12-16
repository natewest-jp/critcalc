# The Radiant: the landing's fourth card

2026-12-16, on `round/radiant`. Nate's silhouette for the Tracker, a meteor shower over a horizon, replaces the stand-in on the phone menu's tile and gives the landing its fourth card.

- **The art** is copied verbatim from `assets-src/landing/radiant.svg` into `heroArt.ts`. The export's figure is the hover gold (`#e4d4ae`), but like the others it rests in `--accent` and lights on hover.
- **The name** is Radiant (Nate, 2026-12-13): the point a meteor shower's trails fan out from.
- **Desktop and tablet:** four across, at the three cards' height wherever the window is wide enough for it.
- **Phones: two by two** (Nate). Four across was tried: each card is 82px wide at 390, and "Observatory" runs out of its card. The horizon crosses the lower pair 53% of the way down on every screen (Nate: the iPhone SE's balance, everywhere), or a little lower down the card where the band would otherwise meet the footer. It is measured in `lvh`, the scene's own unit.
- **The rows' points stand as far apart as the cards do side by side** (Nate): one `--gap`.
- **Interlocked rows, for a fifth tool** (Nate's idea; stacked for now, his ruling): each row shifts a quarter of a step, the upper left and the lower right, so the points nest. Tried and taken out. For next time: the plate's slanted edges stay one gap apart when the rows are 0.902 of a card plus 1.05 gaps apart, which saves about a tenth of a card, and two cards a row need the width of two and a half.
- **The card's kicker is the full "Wish tracker"** (Nate); the top bar and the menu keep "Tracker".
- **The status band reads 7.3** (Nate) ahead of Anastasya and Danica: the endgame and the Tracker's banners are current, and the two follow genshin-db. It expires on 2027-01-27, when 7.4 is due.
- **A shorter card on phones.** Two rows are bound by height, so at the desktop proportion the cards stopped well short of the edges, and Nate wanted them to reach further. `heroArt.ts` takes 190 units out of the plate's straight sides (`PHONE_TRIM`), and the label drops its rule there (Nate); the art, the points, and the corners are as drawn. The cards reach the gutters on a tall phone, and stop about 35px from the edge on a short one. This replaces the taller phone card, which filled the height three cards left empty.
- **The phone menu's tiles** are two by two, with art at 5.5rem.
- **The top bar:** four tool buttons at their old 8.5rem floor overflowed their column below about 960px and ran under "Add a profile", and below about 840px under the profile picture too. "Add a profile" now hides below 61rem (it stays in the profile menu), the floor is 7rem, and the bar's gaps tighten there. Measured clear from 761 to 1440px in English and Japanese, with the language button showing.

Not checked: real Safari, and a real iPhone.
