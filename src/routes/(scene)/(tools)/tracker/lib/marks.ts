// The Tracker's marks: one place for the values Nate tunes by eye
// (docs/design/wish-history-plan.md §6). Colors are roles in app.css
// (§ THE TRACKER'S MARKS); sizes are here.

import type { FiveKind } from './history';

/**
 * A pull's ring, around its avatar (⚓ Nate's idea, 2026-12-13): wide enough
 * to carry meaning, with empty space between it and the face. A 4★'s is a
 * hairline (⚓ Nate 2026-12-14). The half pixel is safe here: a circle has no
 * straight edge to land between two pixels, so every engine antialiases it
 * the same at any width.
 * 🎛️ `width` 2–3px, `four` 1px, `gap` 1px.
 */
export const RING = { width: 2.5, four: 1, gap: 1 };

/** A ring's kind: what a 5★ was, or a 4★. */
export type RingKind = FiveKind | 'four';

/** The role each ring paints with; a Radiance paints the gradient instead. */
export const RING_COLOR: Record<Exclude<RingKind, 'radiance'>, string> = {
	lost: 'var(--wish-lost)',
	guarantee: 'var(--wish-guarantee)',
	won: 'var(--wish-won)',
	plain: 'var(--wish-guarantee)',
	four: 'var(--wish-four)'
};

/** A 4★ with no room for its avatar is a dot this wide (its radius). 🎛️ */
export const DOT_R = 3;

/**
 * The Timeline's avatar radii at the default zoom and closer; zoomed out,
 * avatars shrink toward `timelineMin` before 4★s give way to dots. `overview`
 * is a 5★'s on the Overview's small Timeline, where a 4★ is always a dot. 🎛️
 */
export const AVATAR_R = { timeline: 15, timelineFour: 11, timelineMin: 7, overview: 9 };

/** The faces in the Timeline's banner lane. 🎛️ */
export const LANE_FACE_R = 9;

/**
 * The Chases' avatars (⚓ Nate 2026-12-14): the featured 5★ as the game's
 * full bust, standing on its bar, `full` px square; a loss's standard
 * character as the circle portrait on the seam above its block, at `circle` of the
 * full's size, which puts the two faces at one size (Nate's measure in
 * Affinity: 60%). `column` leaves room between busts. A history
 * too short to fill the view widens its columns, up to `columnMax`, where the
 * bust is `fullMax`. 🎛️
 */
export const CHASE_AVATAR = { full: 42, circle: 0.6, column: 56, fullMax: 50, columnMax: 96 };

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
 * A highlighted character's gold (⚓ Nate 2026-12-14). On a ring, its own ring
 * turns gold (RingAvatar `gold`); in the Chases, the bars that led to them
 * are outlined in gold, 🎛️ `bar` wide, inside their edge.
 */
export const HIGHLIGHT = { bar: 1.5 };

/**
 * The history panel's faces, ring included, in px: a 5★'s or a chase's, a
 * 4★'s, and the chosen row's. `pin` is how far down the list the chosen row
 * is held as the choice moves. 🎛️
 */
export const LOG_FACE = { five: 36, four: 26, chosen: 48, pin: 58 };

/**
 * The Chases' and the Timeline's y axes: as wide as their longest number, so
 * it starts on the view's left edge, under the tabs and over the legend, as
 * Odds' does. `AXIS_GAP` is the room between a number and the plot (Odds'
 * own 7px). 🎛️
 */
export const AXIS_GAP = 7;
/** A tabular digit's width at the axes' 11px. */
const AXIS_DIGIT = 6.6;
export const axisWidth = (levels: number[]) =>
	Math.ceil(Math.max(...levels.map((v) => String(v).length)) * AXIS_DIGIT) + AXIS_GAP;
