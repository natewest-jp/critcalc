# Anastasya's kit (2026-12-24)

Branch `feat/anastasya-kit`. Her character file, on genshin-db 5.2.17, after three engine rounds (`party-seal-2026-12-23.md`, `polestar-timing-2026-12-23.md`, `accolades-2026-12-23.md`). gcsim has no Anastasya on main or in a pull request, so every frame here is Nate's count (`intro-skills-2026-12-20.md`), and the gauge and ICD of her hits come from lunaris 7.3.0's `attacks` table, which lists all 53.

## What her data settled

- **Hits that apply no Cryo:** both kinds of Stellar hit are 0U and independent, so Honor's Burst, Triumph, and Doom's last hits apply nothing. The engine rounds' stand-in had the first two applying it.
- **The Crown's first attack is 20 frames after the E's hit** (17 to 21 in runs C, D, F, G, and the early-Triumph run). Each attack applies Cryo once: its two Cryo hits share a counter of 2 hits in 1.6s.
- **Love is not a timed Blessing.** She holds it whenever she doesn't hold Honor (the game's "Blessed" tooltip). The `blessingOfLove` state only marks that the Burst has a Crown to lengthen.
- **The Burst costs 50 Energy.** The stand-in had 60.

## Built

- **Three gaps the engine check missed**, each small: `normalIcdWindow` (the Blessed Spear applies on every second hit, not every third), `stellarFinalHit` (in Radiance, the last hit of each of its attacks applies nothing), and the stat `stellarGlimmerCritDmg` for C2.
- **C6 in Love:** `directStellarOnSwapOut`. A 0U hit moves nothing on the chart but her own Seal, which it cuts once. Its frame is Triumph's 24, an estimate.
- `src/lib/sim/anastasya.test.ts` drives her own data. It was written before the engine fields: the C2 and C6 tests failed first, and the two Blessed Spear tests were checked by taking the fields out of her data, which fails both.

## Not drawn

- Her bow string, Aimed Shots, and plunges have no counts, so they draw at generic timings and the Team Builder still marks her as not frame-curated. Honor's string keeps plain ink beside them: the amber label follows the string (`InputBlock.measured`), not the character (Nate).
- C2 in Honor (130% of the original DMG for 15s): no stat says that.
- C6 in Honor (Doom's third attack on the next tap E): the text leaves the animation and the cooldown open. A caveat on C6 says it isn't shown.
- Stellar Swirl's vortices, and particles.

## Left

- (Marked since, all but Mitya's and Vesna's: `direct-stellar-hits-2026-12-24.md`.) Direct Stellar hits on the other kits whose text names them: Cyno, Mitya, Sandrone, Vesna, Wriothesley, Yae Miko, and Yumemizuki Mizuki. (Qiqi and Valeriy were on this list, but their text only raises Stellar damage and names no hit of their own.)
  - Hits on a cast or a swing: Sandrone (the E's second Prism Shot, the Burst's Convective Inhibition Ray, and her Charged Attack's beams, with more at C4 and C6), Cyno (three bolts on a Judication E), and Wriothesley (the third and fifth Repelling Fists, and Luster: Vaulting Fist).
  - Hits a reaction arms, once every 2.5s: Yae Miko (an enhanced Sesshou Sakura bolt) and Yumemizuki Mizuki (an enhanced Dreamdrifter tick).
  - No frames yet: Mitya (Gradient Beacons, and a constellation's Detection Core hit) and Vesna (Spirit Blades). Each cuts her Love Seal. Until they are marked, her Seal can run long beside them (up to 25 frames a hit).
- (Fixed since, below.) After the Burst ends, the Crown's marks drift about 2 frames an attack (2.04s authored, 2.00s in game).

## Before the push (branch `feat/anastasya-release`)

- **The Crown has both of its measured gaps.** `summonTick.stateInterval` gives the gap after an attack that fell while its owner held a state: 2.04s in To the New World, whose third hit it waits for, and 2.00s otherwise. So Triumph moves the attacks after it. With no Burst, 2.00s is assumed, not timed.
- **The Sealed bar's ice is more even** (⚓ Nate: each stage keeps its gradients, in a slightly more even tone). The five blues sit about 45% closer to their average, and the blooms went from 0.5 to 0.32. The cracks, the frost from stage to stage, and the shade before each crack are unchanged. Knobs: `ICE.body` and `ICE.bloom.alpha`, `sealRows.ts`.
- **The What's new entry** is dated 2026-12-24, with Nate's edits, and drafted in Japanese and Chinese from the game's own names for her Blessings and Seals.
