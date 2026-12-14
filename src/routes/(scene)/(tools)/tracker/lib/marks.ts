// The Tracker's marks: one place for the values Nate tunes by eye
// (docs/design/wish-history-plan.md §6). Colors are roles in app.css
// (§ THE TRACKER'S MARKS); sizes are here.

import type { StepKind } from './wishHistory';

/**
 * A pull's ring, around its avatar (⚓ Nate's idea, 2026-12-13): wide enough
 * to carry meaning, with empty space between it and the face. A 4★'s is a
 * hairline (⚓ Nate 2026-12-14). The half pixel is safe here: a circle has no
 * straight edge to land between two pixels, so every engine antialiases it
 * the same at any width.
 * 🎛️ `width` 2–3px, `four` 1px, `gap` 1px.
 */
export const RING = { width: 2.5, four: 1, gap: 1 };

/**
 * A likely Radiance's ring is the Intertwined Fate's: the circle, and a
 * second, slightly oval ring around it that shows only past the circle on
 * two diagonal sides (⚓ Nate 2026-12-14). 🎛️ `reach` is the oval's long
 * radius over the ring's, `squash` its short radius over its long one (under
 * 1/`reach`, so it hides inside the ring there), `tilt` in degrees.
 */
export const FATE_BAND = { reach: 1.18, tilt: -45, squash: 0.82, width: 1.5 };

/** A ring's kind: a 5★'s step, or a 4★. */
export type RingKind = StepKind | 'four';

/** The role each ring paints with; a Radiance paints the gradient instead. */
export const RING_COLOR: Record<Exclude<RingKind, 'radiance'>, string> = {
	lost: 'var(--wish-lost)',
	guarantee: 'var(--wish-guarantee)',
	won: 'var(--wish-won)',
	four: 'var(--wish-four)'
};

/**
 * The Timeline's avatar radii at the default zoom and closer; zoomed out,
 * avatars shrink toward `timelineMin` before 4★s give way to dots. 🎛️
 */
export const AVATAR_R = { timeline: 15, timelineFour: 11, timelineMin: 7 };

/**
 * The Chases' avatars (⚓ Nate 2026-12-14): the featured 5★ as the game's
 * full bust, standing on its bar, `full` px square; a loss's standard
 * character as the circle portrait cut into its block, at `circle` of the
 * full's size, which puts the two faces at one size (Nate's measure in
 * Affinity: 60%). The bar is sized to the circle (ChasesView's CUT and RIM),
 * and `column` leaves room between busts. 🎛️
 */
export const CHASE_AVATAR = { full: 42, circle: 0.6, column: 56 };

/**
 * The Timeline's spacing: a blend, where `share` of the width goes to elapsed
 * days and the rest to wishes (⚓ Nate 2026-12-13: 35%, by eye on the demo).
 * The share follows the zoom (⚓ Nate's idea 2026-12-14, a demo): zoomed all
 * the way out it is `share.out`, so wishes even out into a sawtooth; zoomed
 * all the way in it is `share.in`, so time opens up between sessions. In
 * between it moves with the zoom's logarithm.
 *
 * Zoom is the width each wish gets, on average (⚓ Nate 2026-12-14: zoomable,
 * and closer by default). 🎛️ `pxPerWish` is where it opens, `maxPx` the
 * closest in, and `step` each zoom step's factor. The farthest out is the
 * whole history in the view's width.
 */
export const TIMELINE = {
	share: { out: 0.1, in: 0.65 },
	pxPerWish: 9,
	maxPx: 40,
	step: 1.5
};

/**
 * A highlighted character's gold (⚓ Nate 2026-12-14). 🎛️ On a circle, a gold
 * ring `gap` past its own ring, `width` wide; on the Chases' full bust, a gold
 * edge traced around its shape, `bust` wide, so it never reads as a box.
 */
export const HIGHLIGHT = { gap: 1.5, width: 1.5, bust: 1.5 };
