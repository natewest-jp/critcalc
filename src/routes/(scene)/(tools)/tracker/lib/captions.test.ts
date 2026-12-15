import { describe, expect, it } from 'vitest';
import { placeEnds, type EndWidths } from './captions';

const R = 12;
const end = (at: number): EndWidths => ({ at, line: 100, number: 20, words: 78 });
const width = { line: 100, stacked: 78, number: 20 };

describe('placeEnds', () => {
	it('starts the shortest at its face and ends the longest at its own', () => {
		const p = placeEnds([end(10), end(360)], 400, R);
		expect(p.mode).toBe('line');
		expect(p.ends[0]).toMatchObject({ face: 12, x: 0 });
		expect(p.ends[1]).toMatchObject({ face: 360, x: 272 });
	});

	it('never lets two captions or faces touch, at any width or distance', () => {
		for (let w = 120; w <= 700; w += 29)
			for (let a = 0; a <= w; a += 7)
				for (let b = a; b <= w; b += 7) {
					const { mode, ends } = placeEnds([end(a), end(b)], w, R);
					const [s, l] = ends;
					expect(l.face - s.face).toBeGreaterThanOrEqual(2 * R + 1.99);
					expect(s.x + width[mode]).toBeLessThan(l.x);
					expect(s.x).toBeGreaterThanOrEqual(0);
					expect(l.x + width[mode]).toBeLessThanOrEqual(w + 0.01);
				}
	});

	it('puts the words over the numbers before it drops them', () => {
		expect(placeEnds([end(5), end(170)], 200, R).mode).toBe('stacked');
		expect(placeEnds([end(5), end(100)], 130, R).mode).toBe('number');
	});

	it('takes a single chase', () => {
		expect(placeEnds([end(30)], 300, R).ends[0]).toMatchObject({ x: 18, align: 'start' });
		expect(placeEnds([end(290)], 300, R).ends[0]).toMatchObject({ x: 200, align: 'end' });
	});
});
