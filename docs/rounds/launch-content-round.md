# The launch's content (2026-12-16)

On `round/launch-content`, from `docs/launch-plan` (on `round/tracker-cleanup`) with local `main` merged in, so it holds the Tracker and version 7.3's Abyss and avatars together.

## What was built

- **The 7.3 Phase I banners:** Anastasya and Danica, and Silverdawn and Torrents of Spring. The audit agrees with the wiki. enka.network lacked the two icons, so `fetch-weapon-icons.mjs` asks lunaris.moe next.
- **Art ahead of data:** the Tracker shows a character's portrait once the art is in, before the character is (`idFromName` in `portraits.ts`; `portraits.test.ts` checks every featured item has a picture).
- **The Tracker in Japanese and Chinese:** the 41 strings of the Overview and the share card that showed English. Checked in Chrome at 1440 and 390 wide with a made-up history.

## Still open

- The share card's two weapons (Debate Club, Eye of Perception) show English names in Japanese and Chinese: `gameNames.generated.ts` covers only weapons with a data file.
- Phase II (Nicole and Varka), once the wiki has its dates.

## Leaving beta, and the returning-user notice

On `round/leaving-beta`, stacked on `round/launch-content`. Nate approved all the copy (2026-12-16), with "on every banner" cut from the What's new entry.

- **Leaving beta:** the top bar's tag, the Beta page, and the FAQ's entry are gone. `/beta` redirects to `/contribute` in all three languages, and Contribute asks for reports from other devices and about character data.
- **The notice** (`ReturnNoticeDialog.svelte`) keeps the redesign dialog's form with two pages, Wish odds has moved and See your wish history. Screenshots replace the clips (⚓ Nate), one per language, from Help's shot list (`notice-odds`, `notice-history`).
- **Who sees it:** the old flag marked only data from before the redesign. A store now records the last notice it answered (`noticeSeen`), a store made today starts with the current one (`RETURN_NOTICE` in `storage/db.ts`), and any other store is due it once. The next announcement needs only a new name there. The redesign's own notice is retired: someone who last came before October sees this one, and What's new has the rest.
- **Checked in Chrome:** a new visitor doesn't see it, a returning one sees it once, and a phone gets the list without pictures, in Japanese and Chinese too.
- **The What's new entry** carries 2026-12-16; it takes the launch's date on the day.
- **Help's Overview pictures** in Japanese and Chinese are retaken, now that the Overview is translated.

## The demo history

Help's invented history (`scripts/help-shots/wishExport.mjs`) is the one for demos and posts too (⚓ Nate). `npm run demo-history` writes it to `scratch/demo-wish-history.xlsx`. Add it to a new profile, since imports merge.

## Where it stands

Nate approved the notice in Safari (2026-12-16). Both engines' e2e was green on the finished round (149 passed, 1 skipped). Merged into local `main`, not pushed. What's left before the launch is in `docs/todo.md`, under Now.

## The last checks (2026-12-16)

- **The feedback forms** have the Tracker in "Where?" (Nate): Wish tracker, 祈願トラッカー, 祈愿追踪, read back from the three live forms. `/tracker`'s reports now carry it.
- **7.3's wishes:** the banner audit agrees with the wiki on all 227 banners. A made-up export with Anastasya, Danica, Silverdawn, and Torrents of Spring was read by the importer's own code: each lands on its 7.3 banner, on the Asia, Europe, and America clocks, with its picture, and so do the featured 4★s checked.
