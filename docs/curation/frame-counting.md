# Counting frames from a recording

How we time an action in game when gcsim has no answer yet, from a screen recording on an iPad. It adapts gcsim's frame-counting guide (docs.gcsim.app/mechanics/frames) and KQM's frames pages (library.keqingmains.com/combat-mechanics/frames and its evidence page). Their setup assumes a PC with a key-press overlay and macros. This one needs neither, because every count runs from one thing on screen to another.

Agreed with Nate on 2026-12-20. The first use is Danica's Will to Protect (`docs/rounds/intro-skills-2026-12-20.md`).

## Setup

- Set the game's frame rate to 60 and record the screen at 60fps. KQM and gcsim both count at 60, and some of the game's animations and timers change with the frame rate.
- Use a character trial. Its tutorial stage has a passive enemy that never attacks, which suits cancels and durations. ⚠️ That enemy staggers only slightly and is never launched, so under an attack with large effects its reaction can't be read.
- Pick a trial whose enemy carries an aura the character's element reacts with, when you can. On an enemy with no aura, a hit's element shows as its icon over the enemy's head. On an enemy that already has one, a different element shows instead as a glow on the enemy's body, which appears fastest and is the easiest cue to spot (Nate's find). A slime suits this best, because its aura is permanent: Anastasya's trial has an Electro slime, and the Cryo glow appears on it the frame each Cryo hit lands. The glow also shows for a Stellar hit, which carries no element, and on an enemy in a Polestar Field after its aura has been used up (Nate's finds; why is not known).
- Read the recording in DaVinci Resolve: it jumps to any frame and copies its timecode (`hh:mm:ss:ff`, 60 frames a second), so a reading is an exact frame and needs no conversion. Send results as timecodes. QuickTime's seconds are good only to a few hundredths. Claude can also pull frames from a clip with `ffmpeg`.

## A count is a difference

Write down two frame numbers as the stepper shows them, the start and the end, and subtract. Whether the stepper calls its first frame 0 or 1 never matters. gcsim's guide defines a count as "end frame - start frame".

## Where a count starts

- **An action after a swap:** the first frame the incoming character is on screen. It's the start of their turn in the planner and gcsim's "swap frame". When an entry skill keeps them off screen (Anastasya's Triumph shows her only as its hit lands), start from the frame the party portraits change.
- **Any other action:** the first frame it visibly begins. The party icons graying out is the clearest cue. gcsim marks that frame as where a dash starts.

## What to time

- **A hit (hitmark):** the frame the hit lands, by gcsim's rules:
  - If the hit freezes the animation (hitlag), take the first frozen frame.
  - Otherwise, if it applies an element or shows the glow, take the frame the element first shows on the enemy: its icon, or its glow (Setup says when the glow shows).
  - Which tell is the hit is under study, frame by frame against gcsim's known hits, in `docs/curation/hit-tells/`. So far the glow lands on gcsim's hitmark, and the element icon a frame later.
  - Otherwise, take the frame before the enemy's own hit flash. That's the enemy's model lighting up, not the attack's effects.
  - When the attack's effects hide the enemy, take the frame before the enemy first reacts: it staggers or is launched. ⚠️ Judge its movement against the floor and scenery, never the screen: the camera can move on its own (it follows a falling attack), and then the enemy's HP bar moves on screen with everything else. This needs an enemy whose poise can break.
  - Also note the frame the damage number appears. It is a rough guide only: from an element's icon appearing on the enemy to the damage number, Nate counted 2 to 7 frames over twelve hits (median 4). When nothing else shows, the number minus 4 is the best reading, good to about 3 frames, and agreeing with the impact as seen is the best check. A few frames rarely change anything the planner draws, so stop there rather than chase it.
- **The earliest next action (a cancel):** press as fast as you can and take the frame the action visibly starts. Every action has its own earliest frame, and mashing is the only way to find it.
- **The earliest swap:** watch the party icons. The frame they turn back from gray is when the game will take a swap, and it doesn't depend on how fast you press. A swap starts about 2 frames after its input is taken (KQM's input lag), so a frame-perfect swap starts at the ungray frame plus 2. Record the ungray frame and the start frame for every swap run. ⚠️ The icons gate only the swap: Danica's Normal Attack, Burst, and dash after her on-field E all started before the ungray frame (`docs/rounds/intro-skills-2026-12-20.md`).
- **A duration (a shield, a buff, a summon):** from the frame its icon appears to the frame it goes. The icon is the game's own clock. A visual fade usually plays on after the effect has ended.

## Runs

- **When a model predicts a count, test it blind.** Send the inputs first (the hits, the casts, the attacks), hold the outcome back (a crack, a shatter, an expiry), and let Claude write the prediction into the round record before the answer comes.

- **Three runs at least for each count.** For a cancel, keep the smallest: gcsim takes the shortest input that still works. A hit should land on the same frame every run. If runs disagree by more than two or three frames, do more.
- **For a cancel, make the hit miss when you can.** Stand away from the enemy. Hitlag slows the animation while a hit connects, which stretches the count. gcsim records cancels hitting nothing. A hitmark needs the enemy, so it is its own recording.
- **Drop a run with a dropped frame.** While stepping through the counted stretch, if two neighboring frames look the same while something should be moving, the game or the recording skipped a frame.

## Writing a count down

For each count: what it is, the start cue and its frame, the end cue and its frame, the count, and each run's count. For example: "Earliest swap after Will to Protect: Danica appears (112), the party icons ungray (187), the swap starts (189) = 77; runs 77, 78, 77." Also say whether the hit landed.
