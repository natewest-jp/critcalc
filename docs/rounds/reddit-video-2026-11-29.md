# The Reddit video (2026-11-29)

A short screen recording of the site for r/Genshin_Impact and r/GenshinImpact. Nate pastes each
subreddit's rules into a session, since Claude cannot read Reddit. The Chinese request on NGA went
first (`zh-community-outreach-2026-11-26.md`).

## 1. Recording (⚓ Nate)

- A Chrome window whose page area is 1728×972 points (3456×1944 on Retina), cropped and framed in
  DaVinci Resolve, exported as 1080p H.264 MP4.

## 2. The Planner (⚓ Nate)

- **Skill recast:** Sac Frags Mizuki, the first-visit sample (`mizuki-sac-frags` in
  `src/lib/data/plannerSamples.ts`).
- **VV uptime:** the Flins Lunar-Charged sample, swapping to Sucrose twice in a rotation to keep
  VV's shred up.
- **The aura log:** the same Lunar-Charged sample.

## 3. The Visualizers (⚓ Nate, with Claude's suggestions)

In this order, so the video keeps one thread (Lunar-Charged and VV) before a broad closer:

1. **Gauge Explorer, the double Swirl.** 1U of Anemo removes 0.5U of aura (Swirl's 0.5
   modifier). On an Electro and Hydro aura, Anemo swirls Electro first; only when the Electro has
   decayed below what the Anemo can remove does the rest go on to swirl Hydro. In the explorer's
   model: Anemo 0.1s after a fresh Electro and Hydro aura swirls Electro alone; 5s later
   (Electro at about 0.37U) it swirls both. On screen: place the Anemo early, then drag it later
   until the second Swirl appears. The explorer names the reaction Electro-Charged (it has no
   Lunar mode); the aura behaves the same under Lunar-Charged (⚓ Nate).
2. **Enemy RES & DEF, VV.** VV takes Electro RES from 10% to −30%, where the instrument marks
   that RES below 0 counts half. Then the switch for hits that ignore DEF: DEF shred does nothing
   for Lunar-Charged damage, while RES shred still counts. Optional: Flins's C2 (−25% Electro RES,
   Moonsign teams) as a what-if, since the sample's Flins is C1. Shreds from outside the team
   (Raiden, Nahida, Zhongli) are left out to keep one story.
3. **Wish Odds, Capturing Radiance.** Setting the Radiance counter changes the chance a 50/50
   goes your way. Off the rotation theme, but it speaks to nearly every player.

## 4. Open

- The Reddit post's text and title, after each subreddit's rules are read.
