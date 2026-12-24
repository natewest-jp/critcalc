# Accolades: a party buff a Seal re-deals (2026-12-23)

Branch `feat/accolades`, stacked on `fix/polestar-field-timing`. Second of the engine rounds before Anastasya's kit round (`party-seal-2026-12-23.md`, "Left for the kit round"). Her character file doesn't exist yet, so the tests run on the stand-in in `src/lib/sim/seals.test.ts` and nothing on the live site changes.

## The mechanic

For 20s after Polestar's Divine Judgment, everyone holds one share of Accolades: +12% CRIT DMG. While someone is Sealed, their share is divided equally among those who aren't, until 8s after that Seal ends. C1 adds +15% ATK (Cryo characters) or +60 Elemental Mastery (everyone else), lets the Sealed keep their own, and triples what Anastasya's own Seal gives out. C4 makes it all 130%.

CRIT DMG in a party of four:

|           | Before the Seal | From the Seal until 8s after it | After that, until 20s |
| --------- | --------------- | ------------------------------- | --------------------- |
| Love, C0  | 12              | teammates 16, her none          | 12                    |
| Love, C1  | 12              | teammates 24, her 12            | 12                    |
| Honor, C0 | 12              | her 48, teammates none          | 12                    |
| Honor, C1 | 12              | her 48, teammates 12            | 12                    |

Everything ends 20s after her skill, a re-dealt share included (Nate, in game: gone by 22s).

## What was built

- **A bar per character, on their own row** (Claude's proposal, approved by Nate). Each holds a different amount, so one team bar could not say it. A bar that changes is stepped, brighter for more, with a seam at each change; the value under the pointer is in the tooltip. Where the amount is none, the bar stops.
- **Buff bars run behind the swap connectors** (⚓ Nate, on seeing the demo). They crossed over them. This covers every buff bar on a character's row, weapon cooldown bars included, on screen and in the PNG. Branch `polish/buffs-behind-swaps`.
- `BuffEffect.splitWhileSealed` marks the buff, and `src/lib/sim/splitBuffs.ts` makes the windows once the rotation has run, because it needs every Seal's end. No gate or timing reads the amount.
- `receiverElement`, a condition on who the buff reaches, for C1. It resolves only on such a buff.
- `abilityId` on an `onCast` trigger: Doom and Triumph are skill casts too, and grant no Accolades.
- Lint B.22 checks all three.

## Choices

- The split counts the characters on the chart, as the Sealed bars do.
- If two Seals' splits overlap, each stands on its own and the shares add up. Nothing found says what the game does.
- The bar opens at the skill's effect frame, as every on-cast buff does.
- The Team Builder's capabilities still read a plain +12% CRIT DMG team buff.

## Left

- Anastasya's file: her passive, C1 and C4 as in the stand-in.
- C6 has no round of its own; it goes in the kit round (⚓ Nate, on Claude's plan, since nobody here has her at C6):
  - **Built from the game's text:** Love's hit when the next other character switches in (200% of Triumph's, waiting up to 30s, once every 15s), which needs a small engine trigger. It is a proc, so it adds no time; its delay is borrowed from Triumph's and marked as an estimate. Also the Stellar Glimmer elevations: 10% for the party in Love, 20% for her in Honor, read as lasting the full 30s.
  - **Kit text only, a marked data gap:** Honor's extra Doom attack on the next tap E. The text doesn't say whether she performs the whole attack or whether the tap uses her skill's cooldown, and a wrong guess would move everything after it. A C6 video would settle it, and Nate will look for one: hold E, Burst, then a tap E while the teammates are still Sealed, with the skill icon in view.
