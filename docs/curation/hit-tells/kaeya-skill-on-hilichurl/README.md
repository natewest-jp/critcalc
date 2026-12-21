# Kaeya's Elemental Skill on a hilichurl

Recorded by Nate on 2026-12-21, at 60fps on an iPad, in Danica's character trial (the tutorial stage's hilichurl). Kaeya holds Favonius Sword. Frame 0 is the first frame of Kaeya's skill, and each file is named for its frame (`f25.webp` to `f60.webp`). The crops are WebP at quality 90; Nate holds the full-quality originals.

## The tells, frame by frame (Nate's reading)

| Frame   | What shows                                                                                                                                |
| ------- | ----------------------------------------------------------------------------------------------------------------------------------------- |
| f25     | The frame before Kaeya's skill effect.                                                                                                    |
| f26–f27 | Kaeya's own elemental effect (the beam).                                                                                                  |
| f28     | The elemental glow on the enemy, and the splash on the enemy begins: the enemy's area brightens substantially.                            |
| f29     | The enemy's stagger begins, the element icon appears over it, and the splash distorts the light around it, like a mirage over hot ground. |
| f30     | The element icon's glow begins.                                                                                                           |
| f31–f33 | The enemy still staggering, the icon's glow growing, the splash fading.                                                                   |
| f34     | The damage number appears. Favonius triggers: only a pink, hazy ring around Kaeya on this frame.                                          |
| f35–f36 | Staggering, the splash fading, the icon's glow growing, the number shrinking, the Favonius effect growing.                                |
| f37     | The splash on the enemy disappears.                                                                                                       |
| f38     | Staggering, the icon's glow growing, the number shrinking, the Favonius effect growing.                                                   |
| f39     | The stagger ends (subtle).                                                                                                                |
| f40–f47 | The icon's glow fading, the number shrinking, the Favonius effect growing.                                                                |
| f48     | The icon's glow disappears, and Favonius's clear particle appears.                                                                        |
| f49–f59 | The number shrinking.                                                                                                                     |
| f60     | The number has stopped shrinking.                                                                                                         |

What first looked like the splash on the enemy, on f26 and f27, is Kaeya's own effect. The splash on the enemy is the one that, a frame or two after it appears, bends the light around it.

## Checked against the frames (Claude)

- f25 to f30 show the same sequence: the beam over the enemy on f26 and f27, a bright rim along the enemy's body from f28, the Cryo icon above its HP bar on f29, and the icon brighter on f30 as the stagger starts.
- The damage number's first frame is faint: on f34 it is large and nearly transparent, and it is solid by f37. Its appearance can be misread by a frame.
- The Favonius trigger is the pink haze on f34, then a yellow ring around Kaeya; the clear particle is the white orb at the left on f48.

## Against gcsim

gcsim puts Kaeya's skill hit at frame 28, with no hitlag (`skillHitmark = 28`, `internal/characters/kaeya/skill.go`). Here that is the glow and the start of the splash. The element icon and the stagger follow 1 frame later, and the damage number 6 frames later. One example; the next series repeats the comparison where gcsim knows the hit.

| Tell                          | Frame | From the hit |
| ----------------------------- | ----- | ------------ |
| Glow, splash begins           | 28    | 0            |
| Icon, stagger, light bends    | 29    | +1           |
| Icon's glow begins            | 30    | +2           |
| Damage number (faint)         | 34    | +6           |
| Splash gone                   | 37    | +9           |
| Stagger ends                  | 39    | +11          |
| Icon's glow gone              | 48    | +20          |
| Damage number stops shrinking | 60    | +32          |

## Side finding: Favonius

Favonius Sword triggers 6 frames after the hit (f34, with the damage number), and its clear particle appears on f48, 14 frames after the trigger and 20 after the hit.
