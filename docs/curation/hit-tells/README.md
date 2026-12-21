# Hit tells

How a hit shows on the enemy, frame by frame: Nate's study, begun on 2026-12-21, to settle which frame of a recording is the hit (`docs/curation/frame-counting.md`). Each folder is one hit, recorded at 60fps, with every frame from before the first tell to after the last, and a README holding Nate's frame-by-frame reading, Claude's checks against the frames, and the comparison with gcsim where gcsim knows the hit.

## The series

- `kaeya-skill-on-hilichurl/`: Kaeya's Elemental Skill, Cryo, no hitlag. The glow on the enemy lands on gcsim's hitmark (28); the element icon and the stagger follow a frame later.

## Next (Nate's recording, with gcsim's numbers fixed in advance)

- **Kaeya's N1:** physical, with hitlag. gcsim's hitmark is 14, and its hitlag 0.03s, about 2 frames (`internal/characters/kaeya/attack.go`). KQM adds 0.06s against an enemy whose poise is unbroken. Tests whether a hit with no element shows the glow, and where the tells sit against the freeze.
- **Lisa's N1 by itself:** Electro, no hitlag. gcsim's hitmark is 26 (`internal/characters/lisa/attack.go`). A second elemental hit, from a catalyst.

## Adding a series

1. Name the folder `<character>-<attack>-on-<enemy>`, and each frame `f<frame>`, with frame 0 the attack's first frame.
2. Crop every frame of a series the same way, to the enemy and the attacker, and leave out the UID and the player's name: the repo is public.
3. Commit WebP at quality 90, which looks the same as the PNG at a twelfth of the size; full-quality originals stay out of the repo. An export from Affinity carries the original screenshot's canvas around the crop as transparency, so find the visible area, check that every frame shares it, then crop and convert:

```bash
ffmpeg -i 25.png -vf "alphaextract,bbox=min_val=1" -f null -      # prints x1, y1, w, h
ffmpeg -i 25.png -vf "crop=w:h:x1:y1" -c:v libwebp -quality 90 f25.webp
```
