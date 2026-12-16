import { describe, expect, it } from 'vitest';
import { BANNERS } from './banners';
import { faceOf } from './portraits';

describe('the Tracker’s pictures', () => {
	it('has one for every featured item in the banner archive', () => {
		const names = new Set(BANNERS.flatMap((b) => [...b.five, ...b.four]));
		const missing = [...names].filter((n) => !faceOf(n, false));
		expect(missing).toEqual([]);
	});

	it('draws nothing for a name it has no art for', () => {
		expect(faceOf('Not A Real Character', false)).toBeNull();
	});
});
