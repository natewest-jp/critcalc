/**
 * The entry skill's mark (entry skills round, 2026-12-20): `takesField`, saying
 * no key was pressed — the swap-in made the cast (`InputBlock.entry`,
 * `TimelineBar.entry`). On the input block it leads the game's name; on the
 * skill pill it stands where the key's letter would. Read by `ActiveStrip.svelte`
 * and `RotationTimeline.svelte`, and mirrored by the PNG export, so the two
 * cannot drift.
 *
 * 🎛️ Tunable by eye (Nate), in CSS px. Two sizes because the rows differ: the
 * active row is 30px tall, the skill pill 14px, where 12 nearly fills it.
 */
/** The mark on the input block, before the name. */
export const ENTRY_MARK_PX = 12;
/** The gap between that mark and the name. */
export const ENTRY_MARK_GAP_PX = 3;
/** The mark on the skill pill, in the letter's place. */
export const ENTRY_PILL_MARK_PX = 10;
