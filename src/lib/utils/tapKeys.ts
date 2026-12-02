/**
 * A key that fires on LIFT, not on `click`, for buttons that must never take
 * focus from the notation editor (the key row, the character picker).
 *
 * ⚠️ The press's pointerdown is cancelled so a tap never takes focus (the
 * phone's keyboard stays up, the desk's caret stays put), and in WebKit's
 * touch path that swallows the click as well (measured, the mobile round).
 * So a tap is a pointerup within TAP_SLOP of where it landed, which also
 * means swiping a row sideways never presses. `click` stays for KEYBOARD
 * activation only (`detail === 0`).
 *
 * Spread the result onto a button: `<button {...tap(() => act())}>`.
 */

/** px a finger may travel and still count as a tap (the dock's rule). */
export const TAP_SLOP = 10;

/** One tap rule; `tap(act)` makes a button's handlers. One press at a time,
 *  so the handlers a rule makes share one record of the press. */
export function tapRule() {
	let down: { id: number; x: number; y: number } | null = null;
	return function tap(act: () => void) {
		return {
			onpointerdown(e: PointerEvent) {
				e.preventDefault();
				down = { id: e.pointerId, x: e.clientX, y: e.clientY };
			},
			onpointerup(e: PointerEvent) {
				const d = down;
				down = null;
				if (!d || d.id !== e.pointerId) return;
				if (Math.hypot(e.clientX - d.x, e.clientY - d.y) <= TAP_SLOP) act();
			},
			onpointercancel() {
				down = null;
			},
			// ⚠️ iOS WebKit may follow a tap with a synthesized mousedown that the
			// cancelled pointerdown does not suppress. On a button (never focusable
			// there) it moves focus to <body>, and the box loses its caret.
			// Whether it fires depends on WebKit's content-change heuristic, so the
			// loss looked random (measured on an iPhone, the key-row round).
			onmousedown(e: MouseEvent) {
				e.preventDefault();
			},
			onclick(e: MouseEvent) {
				if (e.detail === 0) act();
			}
		};
	};
}
