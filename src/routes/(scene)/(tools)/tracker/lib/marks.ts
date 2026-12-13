// The Tracker's marks: one place for the values Nate tunes by eye
// (docs/design/wish-history-plan.md §6). Colors are roles in app.css
// (§ THE TRACKER'S MARKS); sizes are here.

import type { StepKind } from './wishHistory';

/**
 * A pull's ring, around its avatar (⚓ Nate's idea, 2026-12-13): wide enough
 * to carry meaning, with empty space between it and the face.
 * 🎛️ `width` 2–3px, `gap` 1px.
 */
export const RING = { width: 2.5, gap: 1 };

/**
 * A likely Radiance's ring is the Intertwined Fate's: the circle, and a band
 * crossing it at a tilt that shows only outside the face, like the item's
 * two ribbons. 🎛️ `reach` is the band's half-width over the ring's radius,
 * `tilt` in degrees, `squash` the band's height to its width.
 */
export const FATE_BAND = { reach: 1.38, tilt: -32, squash: 0.36, width: 1.5 };

/** A ring's kind: a 5★'s step, or a 4★. */
export type RingKind = StepKind | 'four';

/** The role each ring paints with; a Radiance paints the gradient instead. */
export const RING_COLOR: Record<Exclude<RingKind, 'radiance'>, string> = {
	lost: 'var(--wish-lost)',
	guarantee: 'var(--wish-guarantee)',
	won: 'var(--wish-won)',
	four: 'var(--wish-four)'
};

/** The avatar's radius in each view. 🎛️ */
export const AVATAR_R = { chases: 15, chasesLost: 9, timeline: 11, timelineFour: 8 };

/**
 * The Timeline's spacing: a blend, where `share` of the width goes to elapsed
 * days and the rest to wishes, so a session spreads into a ramp and a wait
 * still takes room for its days (⚓ Nate 2026-12-13: 35%, by eye on the demo;
 * to look at again full-screen). The width is the view's, or `pxPerWish` for
 * every wish, whichever is wider.
 */
export const TIMELINE = { share: 0.35, pxPerWish: 1 };
