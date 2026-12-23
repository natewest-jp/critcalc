# The Polestar Field's timing, and Anastasya's extra stack (2026-12-23)

Branch `fix/polestar-field-timing`. It came out of the engine check for Anastasya's kit round (`party-seal-2026-12-23.md`, "Left for the kit round"): her second passive changes the field, and testing it showed the field itself was drawn wrong for every Stellar-Conduct team.

## The right answer

Nate's clip, 60fps, one Stellar-Conduct with Anastasya in the party:

| Timecode    | What              | From the field's appearance |
| ----------- | ----------------- | --------------------------- |
| 01:00:04:20 | Stellar-Conduct   | -2                          |
| 01:00:04:22 | field and badge   | 0                           |
| 01:00:10:22 | begins to fade    | 360                         |
| 01:00:11:15 | fully faded       | 413                         |
| 01:00:12:19 | the badge is gone | 477                         |

gcsim's `stellarconduct_gadget.go` has a 6s field granting a 4s buff at 0s and every 4s: 360 and 480. The two agree, so the wiki's 7s is retired. It likely counts the fade.

- **The field stands 6s.** It was drawn at 7s.
- **A grant runs its full 4s,** past the field's end. It was cut off with the field. Radiance: Stellar-Conduct is the buff's status in gcsim, so everything that asks for the field (Cyno, Diona, Valeriy, the Cryo Traveler, and a Seal's Stellar hits) now follows the buff: 8s from one Stellar-Conduct.
- **A repeat Stellar-Conduct keeps the field up and waits for the 4s tally** (Nate, in game: the badge updates only then). The planner already did this.
- **Anastasya adds 1 stack to every tally,** the first included (Nate, in game: the badge reads 1 and the bonus 29% at once). Four guides also say +1; one search summary said 2. `CharacterData.extraFieldStacks`, which her kit round gives her. The 12-stack cap is kept, since nothing found says she passes it.

## Left

- Her other half, for Stellar Swirl (vortices at Level 2, the base multiplier +10%), draws nothing, because the planner draws no vortices. It stays in the kit text and `_curatorNotes`.
- The bar's tooltip now reads "Stacks" and the number (it was "Recorded hits", "{count} in the previous 4s"), since her stack is not a hit (⚓ Nate, on Claude's proposal).
