# The Radiant: the landing's fourth card

2026-12-16, on `round/radiant`. Nate's silhouette for the Tracker, a meteor shower over a horizon, replaces the stand-in on the phone menu's tile and gives the landing its fourth card.

- **The art** is copied verbatim from `assets-src/landing/radiant.svg` into `heroArt.ts`. The export's figure is the hover gold (`#e4d4ae`), but like the others it rests in `--accent` and lights on hover.
- **The name** is Radiant (Nate, 2026-12-13): the point a meteor shower's trails fan out from.
- **Desktop and tablet:** four across, at the three cards' height wherever the window is wide enough for it.
- **Phones: two by two** (Nate). Four across was tried: each card is 82px wide at 390, and "Observatory" runs out of its card. The horizon crosses the lower pair 53% of the way down on every screen (Nate: the iPhone SE's balance, everywhere), or a little lower down the card where the band would otherwise meet the footer. It is measured in `lvh`, the scene's own unit.
- **Interlocked rows** (Nate's idea): each row shifts a quarter of a step, so the points nest. The plate's points are shallow, so it saves only about a tenth of a card, and it needs half a card more width. Built behind `--stagger` in `+page.svelte`; Claude recommends the straight stack, because the rest of the landing is symmetric. Nate's call.
- **The card's kicker is the full "Wish tracker"** (Nate); the top bar and the menu keep "Tracker".
- **In dev, an expired status band still shows,** so the landing is judged with it.
- **The tall phone card is gone.** It filled the height that three width-bound cards left empty, and two rows fill it themselves.
- **The phone menu's tiles** are two by two, with art at 5.5rem.
- **The top bar:** four tool buttons at their old 8.5rem floor overflowed their column below about 960px and ran under "Add a profile", and below about 840px under the profile picture too. "Add a profile" now hides below 61rem (it stays in the profile menu), the floor is 7rem, and the bar's gaps tighten there. Measured clear from 761 to 1440px in English and Japanese, with the language button showing.

Not checked: real Safari, and a real iPhone.
