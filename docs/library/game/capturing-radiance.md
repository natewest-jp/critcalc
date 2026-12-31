# Capturing Radiance: the counter model

Compiled 2026-11-02 for the Wish Odds rework, and rewritten 2026-12-31 for OneBST's revised model. Capturing Radiance (since 5.0) is the
mechanism behind the character banner's 55% consolidated featured rate. The official facts
are in `wish-mechanics.md` § Featured-character rules. This file covers what the community
has reverse-engineered on top of them, how strong that evidence is, and what is still open.

⚠️ **Only the official facts are official.** Everything below them is a community model. HoYoverse
has not confirmed it.

## 1. Official facts (for reference)

- Radiance applies only to a non-guaranteed 5★ on the Character Event Wish and Wish-2.
  When it triggers, that 5★ is the featured character. It never affects a guarantee.
- Consolidated featured rate, Radiance included: 55%.
- "The base probability of triggering Capturing Radiance is 0.018%" (in the banner details
  since 5.4).
- "If the promotional 5-star character is the second 5-star character you obtain on three
  consecutive occasions, Capturing Radiance is guaranteed to be triggered the next time you
  obtain a 5-star character."
- A triggered Radiance plays its own animation (an extra Intertwined Fate over the gold
  shine), so players can tell a Radiance win from an ordinary one. Wish history does not
  record which kind of win it was.

## 2. The model

By OneBST (the author of GGanalysis), published 2026-12-27 and replacing the four-step model they
proposed in December 2024 (§6). They fitted it by maximum likelihood to wish histories uploaded
to feixiaoqiu.com: about 100 million pulls on the character banners since 5.0, holding over 1.07
million identifiable 50/50s. The shape came from histories whose Radiances were confirmed by hand.

A hidden **counter**, which the site shows as 0 to 9:

- **Start:** 3 for everyone when 5.0 went live.
- **A lost 50/50** adds 3.
- **A 50/50 won without Radiance** takes off 2, not below 0.
- **A Radiance** sets it back to 3.
- **Only 50/50s move it.** A guarantee can't trigger a Radiance and leaves the counter alone.
- **It is shared** by both character banners and carries over between banners and versions. The
  weapon banner, the standard banner, and the Chronicled Wish have no part in it.

| Counter     | 0–5 | 6     | 7     | 8     | 9 or more |
| ----------- | --- | ----- | ----- | ----- | --------- |
| Radiance    | 0%  | 1%    | 5%    | 25%   | 100%      |
| Featured 5★ | 50% | 50.5% | 52.5% | 62.5% | 100%      |

The counter can pass 9 (8 and a loss is 11), but nothing changes there, so 9 stands for all of it.

What follows from it:

- A loss and then a win come out 1 ahead, so the counter can fill with no two losses in a row.
- In the long run 55.27% of 50/50s are won, 10.5% of 50/50s are a Radiance, about 90% of
  Radiances come at a full counter, and 36% come after three losses in a row.
- 95% of players reach C6 within 798 pulls from nothing, and 99% within 855 (843 and 917 on a
  plain 50/50).

## 3. Evidence

Checked on 2026-12-31 against OneBST's public dataset (`GI_gacha_dataset_04`: 5,970 accounts, 22.8
million pulls). Each 50/50 was scored on what each model said from the 50/50s before it. The strict
set is the 3,235 accounts whose history runs from before 5.0 (or from a new account's first wish)
with no gap over 45 days and no impossible result: 31,332 50/50s.

- **Where the two models differ, the new one is right.** The 50/50s the old model put at its
  counter 2 (54.5% featured), by the new counter, where that is clear:

  | New counter | New model | Featured | 50/50s |
  | ----------- | --------- | -------- | ------ |
  | 6           | 50.5%     | 50.7%    | 3,091  |
  | 7           | 52.5%     | 52.1%    | 1,290  |
  | 8           | 62.5%     | 64.7%    | 402    |
  | 9           | 100%      | 98.1%    | 54     |

- **Where the old model said certain, so does the new one**, and 99.5% of those 2,158 were won.
- **The likelihood favors it** by 116 log units on the strict set, 9 standard deviations counted
  by account.
- **The step sizes are the data's own.** Sixteen counters with other steps and resets, each with
  free chances, were fitted on half the accounts and scored on the other half. None clearly beat +3, −2,
  and a reset to 3 (full at 10 instead of 9 ties with it). The nearest other (+4, −3) was 5 log units behind; the old +1, −1 was 45 behind.
- **The bias is small.** The same accounts won 50.6% of their 50/50s before 5.0, when the rate was
  exactly 50%, so a figure here may run about half a point high.
- ⚠️ This is not independent confirmation: the public accounts come from the site whose uploads the
  model was fitted to.
- **The test history used for development** (a Paimon.moe export, 30 character banner 5★s from
  2025-07 to 2026-11) fits: four full counters, four wins. The player remembers the
  animation on three of them for certain and the fourth less clearly, and not on the other two
  wins, both at 6.

## 4. Open questions

- **The slow way to 9.** Two losses straight after a Radiance are well tested. Reaching 9 by
  alternating losses and wins is rarer: 53 of 54 were won in the strict set. OneBST has found no
  verified counterexample and asks for more marked histories.
- **The official 0.018%.** OneBST's model has no place for it. It would mean a small Radiance chance
  at any counter. The 19,594 50/50s surely below 6 were won 51.0% of the time, against the
  50.6% of the same accounts before 5.0, so the data doesn't show one and can't rule out a very
  small one.
- **The 5% and the 25%** rest on fewer cases than the rest. On the strict set alone the best fit is
  1% at 7 and 24% at 8, which 1,290 and 402 50/50s can't tell from OneBST's figures.

## 5. Reading the counter from a wish history

Replay every character banner 5★ since 5.0 from counter 3 (`wishHistory.ts`):

- A 5★ that is not the banner's featured character is a loss, and the next 5★ is a guarantee.
- A guarantee leaves the counter alone.
- A featured 5★ that was not guaranteed is a win.

**5.0 begins at 15:00 on 2024-08-27, server time.** The last 4.8 banners closed at 14:59:59 on
every server's own clock, and the update reached the American server that same evening by its
clock. In the public dataset, every featured 5★ from that day before 15:00 is a 4.8 character, and
every one after it a 5.0 character.

**A win at 6, 7, or 8 leaves the counter open.** A history doesn't record whether a win was a
Radiance, and the two go to different places: from 8, 6 or 3. The chance it was one is 2% at 6, 10%
at 7, and 40% at 8. So the replay carries a spread over the values, and the odds take all of it. In
the strict set 8% of accounts end with no value at 90% or more, and the next full counter closes it.

**Without a history,** the same replay runs on the 5★s a player remembers (`radianceLine.ts`). It
starts from the counter's long-run spread, and is settled by a Radiance they saw, by reaching 5.0,
or once one value holds 90%.

**A gap sometimes shows.** A lost guarantee, and a 50/50 lost at a full counter, are both impossible
under the model. Either means missing wishes or a wrong model.

A Paimon.moe export ("Wish History Export"; a workbook with one sheet per banner type, and Type,
Name, Time, ⭐, Pity, #Roll, Group, Banner and Part columns) carries everything the replay needs. A
loss is a standard-pool 5★, so the replay needs the standard 5★ list with the date each joined the
pool.

## 6. The four-step model it replaced

The site used OneBST's first model from 2026-11-02 to this change: a counter from 0 to 3 starting at
1, plus 1 for a loss, minus 1 for a win, a certain Radiance at 3, and a small unknown chance at 2
(the site used 1/11). It was never wrong about a certain Radiance, but a loss and a win canceled
out, so it saw 75% of Radiances coming where the new one sees 90%. Its 0, 1, 2, and 3 sit closest to
0, 3, 6, and 9, which is how a saved counter or an old link is converted.

⛔ The "75%" figure that still circulates for two losses in a row came from an earlier model still.

## Sources

- OneBST, "What 100 Million Pulls Taught Us About Capturing Radiance in Genshin Impact",
  2026-12-27: youtube.com/watch?v=hIFkBA7XHYw. The model of record.
- OneBST, `GI_gacha_dataset` (github.com/OneBST/GI_gacha_dataset), set 04. Its readme allows
  research and study only, so none of it is in this repo.
- For §6: OneBST, "Understanding Genshin Impact's Capturing Radiance: In-Depth Analysis of 4 Million
  Pulls", r/Genshin_Impact, 2024-12-13 (`/comments/1hd1sqa/`), and its comment thread. The
  video version (Chinese, English subtitles): youtube.com/watch?v=nk6Ty6SLLJo, bilibili
  BV13XBiYZErT.
- "Reminder on Updated Capturing Radiance Theory" (`/comments/1le3avp/`) and "Re-design of
  Updated Capturing Radiance Theory Chart" (`/comments/1leo4ph/`), r/Genshin_Impact,
  2025-06-18/19. The flowchart there draws counter 2 as about 10% Radiance, 50% win and 40%
  loss, marked as uncertain.
- GGanalysis `games/genshin_impact/gacha_model.py`: `CapturingRadianceModel`,
  `capturing_radiance_dp`, and `CR_P = [0, 0, 0, 1]`, the cautious default (no Radiance
  below 3).
- Genshin Impact Wiki, `Character_Event_Wish` § Capturing Radiance (official text, via the
  MediaWiki API); HoYoverse news 125274.
