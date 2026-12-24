# Direct Stellar hits on the other kits (2026-12-24)

Branch `feat/direct-stellar-hits`, from the "Left" list of `anastasya-kit-2026-12-24.md`. A teammate's direct Stellar hit cuts Anastasya's Love Seal by 25 frames once the ice has cracked (`party-seal-2026-12-23.md`), and only Odette's were marked. Five more kits are now, on gcsim's frames (`e86d15dd4`).

## Marked

| Character   | Hits                                                                           | When                                                                                |
| ----------- | ------------------------------------------------------------------------------ | ----------------------------------------------------------------------------------- |
| Sandrone    | the E's second Prism Shot, the Burst's last ray, each of Fagio's beams         | either Radiance                                                                     |
| Cyno        | three bolts at once on an E inside Endseer                                     | in a Polestar Field                                                                 |
| Wriothesley | the third and fifth fists in Chilling Penalty, and the Charged Attack          | in a Polestar Field; a second hit on the fifth fist and the Charged Attack at C6    |
| Yae Miko    | 12 frames after an enhanced bolt, which a Superconduct or Stellar-Conduct arms | in a Polestar Field, once every 2.5s                                                |
| Yae Miko    | a strike on a cast with three Sesshou Sakura already out                       | in a Polestar Field; not on the "Left" list, found in gcsim and her passive's notes |
| Mizuki      | 12 frames after the Dreamdrifter tick her own Swirl arms                       | in Radiance: Stellar Swirl, once every 2.5s                                         |

- **Only the Seal hears them.** No mark, bar, or element moves on anyone's chart.
- **Endseer** is a recurring window (`StatePulse`): 328 frames into the Burst, or 265 into the Skill's own Pactsworn, then every 234, for 84.
- **An enhanced tick** is one shape for Yae and Mizuki (`StellarTick`): a reaction arms the next periodic hit. They differ in whose reaction counts and in what the 2.5s is counted from.

## Assumed

- **Each hit cuts, even three at once.** So a Judication E takes 75 frames. Nate's recordings have two Crown hits 14 frames apart each counting, and none on the same frame.
- **Wriothesley is below 60% HP,** which Luster: Vaulting Fist needs and the planner can't know. His heal on the same talent already assumes it.
- **Mizuki's Swirl counts only inside Dreamdrifter,** as the kit text says. gcsim also takes one from before it.
- Mizuki's 12 frames is gcsim's datamined figure; its comment says the damage number shows at about 20.

## Fixed on the way

Wriothesley's Charged Attack and plunges in Chilling Penalty had no frames of their own and drew at the generic timing (the Charged Attack landed at 57 frames, where his lands at 19). gcsim has one set, in the stance or out of it, so the stance has it too.

## Left

- Mitya and Vesna: gcsim has neither, so there are no frames.
- Sandrone's C4 cannon and C6 cluster beam: gcsim marks both hitmarks as TODO.
- Cyno's C6 bolts: they spend Day of the Jackal stacks, which the planner doesn't track. A dash inside Endseer lengthens it by 17 frames in gcsim, not modeled.

## The gauge (follow-up, branch `fix/stellar-hits-apply-no-cryo`)

A hit gcsim turns Stellar has no gauge, and a hit with none takes no count of the elemental application cooldown. So in Radiance these apply no Cryo: Sandrone's second Prism Shot and last ray, and, in a Polestar Field, Wriothesley's third and fifth fists in Chilling Penalty and his Charged Attack.

- On a swing or a charged attack, a mark at `frame: 0` is the landing itself. On a cast, `application[].stellar` names the entry that is the marked hit, because Cyno's bolts land on his own hit's frame and are extra.
- **The third fist's missing count moves the fourth's Cryo** from its first hit to its second, 10 frames later.
- **Sandrone's two Prism Shots are on no counter** in gcsim (`ICDTagNone`). The planner had them on the standard one, which refused the second everywhere, so out of Radiance the E now applies Cryo twice.
- Wriothesley's Charged Attack still assumes HP below 60%.
