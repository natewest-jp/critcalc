# The launch's content (2026-12-16)

On `round/launch-content`, from `docs/launch-plan` (on `round/tracker-cleanup`) with local `main` merged in, so it holds the Tracker and version 7.3's Abyss and avatars together.

## What was built

- **The 7.3 Phase I banners:** Anastasya and Danica, and Silverdawn and Torrents of Spring. The audit agrees with the wiki. enka.network lacked the two icons, so `fetch-weapon-icons.mjs` asks lunaris.moe next.
- **Art ahead of data:** the Tracker shows a character's portrait once the art is in, before the character is (`idFromName` in `portraits.ts`; `portraits.test.ts` checks every featured item has a picture).
- **The Tracker in Japanese and Chinese:** the 41 strings of the Overview and the share card that showed English. Checked in Chrome at 1440 and 390 wide with a made-up history.

## Still open

- The share card's two weapons (Debate Club, Eye of Perception) show English names in Japanese and Chinese: `gameNames.generated.ts` covers only weapons with a data file.
- Phase II (Nicole and Varka), once the wiki has its dates.

## Copy proposed, waiting for Nate

Nothing here is built.

**Leaving beta.** The tag, the Beta page, and the FAQ's "What does the beta tag mean?" go; `/beta` redirects to `/contribute`. Contribute gains a paragraph in Report a problem and a section, Character data. The rest of the Beta page is already said in the FAQ and Settings, or stops being true.

1. Report a problem: "I can only test the site on the few devices I own, so if something doesn’t look right on yours, I’d like to hear about it."
2. Character data: "The character data is where I could use the most help. Every kit is curated by hand from the kit text, and timed against gcsim’s measured frames wherever gcsim has the character. I don’t have every character or constellation, so if you see something wrong with a character you know, please tell me."

**The returning-user notice,** two pages, each with a clip.

3. Title: "critcalc is out of beta"
4. Lead-in: "Everything you saved is still here, and there’s a new tool: the Tracker."
5. Page 1: "Wish odds has moved" / "It’s in the Tracker now, under Odds, and it works the same way."
6. Page 2: "See your wish history" / "Add a Paimon.moe export to see your pity, your 50/50s, and every 5★ you’ve chased. It stays in this browser."

**What’s new.**

7. Title: "The Tracker, and the end of beta"
8. "Wish odds has grown into a tool of its own, the Tracker. Add your wish history from a Paimon.moe export to see your current pity on every banner, how your luck compares with what’s expected, and how many wishes each featured 5★ took. You can also make an image of it to share."
9. "Your wish history stays in this browser, in your profile, and Odds still works without one."
10. "critcalc is also out of beta. New features and characters will keep coming, and reports are as welcome as ever."
