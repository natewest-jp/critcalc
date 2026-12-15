# The banner archive

`banners.json` holds every event wish since 1.0, one entry per kind and phase: the character banner (both of a phase's banners in one entry, since they share pity and the guarantee), the weapon banner, and the Chronicled Wish. The standard and beginners' banners never change, so they aren't here. The wish tool reads it through `src/routes/(scene)/(tools)/tracker/lib/banners.ts`, whose tests check its shape and its timing; the plan it serves is `docs/design/wish-history-plan.md` §3.

## The fields

- `kind`: `character`, `weapon` or `chronicled`. The wiki's Lightrace Wish (Heavenlit Prophecy) is `chronicled`: it was a Chronicled Wish under another name, a mix of older characters from more than one region, and shared the Chronicled pity (⚓ Nate).
- `version`: the version the phase belongs to, as a number. The game names 6.0 to 6.7 Luna I to Luna VIII. On screen the Luna name leads, with the number after it in parentheses where there's room: "Luna I (6.0)" (⚓ Nate). From 7.0 the game numbers its versions again.
- `names`: the banner's name; on the character banner, one per featured 5★, in the same order as `five`.
- `start`, `end`: `YYYY-MM-DD HH:MM:SS`, as a wish history writes times, with `startZone` and `endZone` saying which clock. `server` is the player's own server clock: a second-half phase starts at 18:00 on it, and phases end at 17:59:59 or 14:59:59 on it. `utc+8` is one instant for every server, written as a UTC+8 clock: a phase that opens with a version update, and the one end moved to an update (2.6's, on 2022-05-31).
- `five`, `four`: the featured 5★s and 4★s by their English names, as the game and a Paimon.moe export write them. A Chronicled Wish's `five` is every item it lets you chart.

## Where it came from

Built on 2026-12-13 from Paimon.moe's `src/data/banners.js` and `bannersDual.js` (MIT; commit `159bc5b`, its notice is in `THIRD_PARTY_NOTICES.md`), with Paimon.moe's own ids turned into names through its `characters.js` and `weaponList.js`. Every banner was then checked against the Genshin Impact Fandom wiki's banner pages, which agreed on every date, and on every featured item but one. Where the two disagreed, the archive follows the wiki:

- The 5.7 second-half weapon banner (2025-07-08) charts Lumidouce Elegy, Emilie's signature weapon, beside A Thousand Blazing Suns; Paimon.moe has Calamity Queller.
- The Heron's Court takes its apostrophe.
- The Chronicled Wish of 2026-02-25 is in 6.4; Paimon.moe has 6.0.
- Times of day are the announced ones the wiki gives. Paimon.moe opens an update phase at 06:00, when maintenance starts, and rounds some ends to the minute.

The record of the build is `docs/rounds/wish-tool-round.md`.

## Keeping it up to date

The daily check-in runs `node scripts/audit-banners.mjs`, which compares this file with the wiki and names any phase the wiki has and the archive doesn't. Add a new phase by hand, from the wiki's banner pages (and Paimon.moe's list, once it has the phase), at the end of the list in start order, then run `node scripts/fetch-weapon-icons.mjs` for the icon of any weapon featured for the first time, the audit, and the tests. The audit agrees with the archive before the phase is committed.
