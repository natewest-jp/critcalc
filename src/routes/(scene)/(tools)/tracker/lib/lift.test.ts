import { describe, expect, it } from 'vitest';
import { liftClear } from './lift';

describe('liftClear', () => {
	it('leaves avatars with room where their pulls are', () => {
		const ys = [40, 100, 10];
		expect(
			liftClear(
				ys.map((y, k) => ({ x: k * 50, y })),
				30
			)
		).toEqual(ys);
	});

	it('lifts back-to-back 5★s clear of every one before them, always upward', () => {
		const points = [
			{ x: 0, y: 100 },
			{ x: 4, y: 98 },
			{ x: 9, y: 101 }
		];
		const ys = liftClear(points, 24);
		ys.forEach((y, k) => expect(y).toBeLessThanOrEqual(points[k].y));
		for (let a = 0; a < ys.length; a++)
			for (let b = a + 1; b < ys.length; b++)
				expect(Math.hypot(points[a].x - points[b].x, ys[a] - ys[b])).toBeGreaterThan(23.9);
	});
});
