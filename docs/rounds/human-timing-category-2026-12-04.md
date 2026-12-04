# Human timing as a category (2026-12-04)

## Why

An NGA reader asked whether Human timing switched on, with the delay at 0, differed from switched off. It did not (with Full animations off, `humanTimingOf` produced a no-op), so the switch in Settings was a layer that explained nothing. They suggested dropping it and naming the delay plainly.

## What Nate ruled

- **Human timing stays, as the category's name** and the planner hand's label. Nate's reasoning: "human" says it is normal to need reaction time, so the setting doesn't read as a judgment of the player's skill, which "delay" might.
- **Settings has no switch.** The group shows its two values, the delay and Full animations, always, so nothing jumps. Editing either lights the planner's hand.
- **The hand beside Total is the only on/off**, a comparison against frame-perfect. It hides when the values add nothing (0 and off), and `humanTimingOf` returns `null` then, so the export footer says frame-perfect.
- **Mark padding is gone; the hatch is always drawn.** Nate asked whether the marks risked confusion with cooldown gaps. Claude's argument, which he asked for: it is the reverse. A cooldown wait is a bare gap on the active strip, and the hatch is the only thing that tells padding apart from one. Removing the switch also removed the row that appeared and vanished with the delay.

## Held as proposals

The renamed delay (Claude's pick "Reaction time", Nate's "Input timing"), the category note, and the Help, FAQ and export-footer strings that still name "Input padding", "Mark padding" or a Settings switch.

## Tests

`humanTiming.test.ts`: a delay of 0 with Full animations off adds nothing (`addsHumanTiming`) and is frame-perfect; written failing first. `settingsBackup.test.ts`: a backup's retired `showHumanPadding` is dropped.
