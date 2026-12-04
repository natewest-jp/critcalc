# Human timing as a category (2026-12-04)

## Why

An NGA reader asked whether Human timing switched on, with the delay at 0, differed from switched off. It did not (with Full animations off, `humanTimingOf` produced a no-op), so the switch in Settings was a layer that explained nothing. They suggested dropping it and naming the delay plainly.

## What Nate ruled

- **Human timing stays, as the category's name** and the planner hand's label. Nate's reasoning: "human" says it is normal to need reaction time, so the setting doesn't read as a judgment of the player's skill, which "delay" might.
- **Settings has no switch.** The group shows its two values, the delay and Full animations, always, so nothing jumps. Editing either lights the planner's hand.
- **The hand beside Total is the only on/off**, a comparison against frame-perfect. It hides when the values add nothing (0 and off), and `humanTimingOf` returns `null` then, so the export footer says frame-perfect.
- **Mark padding is gone; the hatch is always drawn.** Nate asked whether the marks risked confusion with cooldown gaps. Claude's argument, which he asked for: it is the reverse. A cooldown wait is a bare gap on the active strip, and the hatch is the only thing that tells padding apart from one. Removing the switch also removed the row that appeared and vanished with the delay.

## The Settings layout

- **Order (⚓ Nate):** swap ping, Human timing, key row, coverage strips, which is the order a player should set them.
- **Grouping:** a first cut indented the group's rows, which read as misalignment, since it was the only thing off the name column. Considered: a rail in the left gutter (a mark nothing else on the page uses) and one row with labeled controls (merges the two notes). Nate picked spacing: the rows keep the columns, the group gets room above its heading and after its Preview, and the heading is a step quieter. Knobs: `--sp-group-gap`, `--sp-group-name-size`.

## Copy (approved by Nate)

The delay is "Reaction time" (Claude's pick over Nate's "Input timing", because 0 reads plainly as none); Chinese 反应时间, Japanese 反応時間. The Chinese category is 真人手操, replacing 真人操作时机, in the NGA reader's own word 手操. Help, the FAQ and the group note point to the hand beside Total, and Help says why the hatch is drawn.

## Tests

`humanTiming.test.ts`: a delay of 0 with Full animations off adds nothing (`addsHumanTiming`) and is frame-perfect; written failing first. `settingsBackup.test.ts`: a backup's retired `showHumanPadding` is dropped.
