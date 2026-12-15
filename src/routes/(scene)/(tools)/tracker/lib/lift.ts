// Keeping a timeline's 5★ avatars apart: the Timeline's and the Overview's
// small one place them the same way.

/**
 * The height each avatar is drawn at, so that no two centers are closer than
 * `need`: its own height, or lifted (a smaller `y`) above the whole cluster
 * it would overlap. Points come in the order they were pulled, and a lifted
 * one never sinks below where its pull is.
 */
export function liftClear(points: readonly { x: number; y: number }[], need: number): number[] {
	const placed: { x: number; y: number }[] = [];
	for (const { x, y } of points) {
		let at = y;
		const near = placed.filter((o) => Math.abs(o.x - x) < need);
		for (let moved = true; moved; ) {
			moved = false;
			for (const o of near)
				if (Math.hypot(o.x - x, o.y - at) < need - 0.01) {
					at = o.y - Math.sqrt(Math.max(0, need * need - (o.x - x) ** 2));
					moved = true;
				}
		}
		placed.push({ x, y: at });
	}
	return placed.map((p) => p.y);
}
