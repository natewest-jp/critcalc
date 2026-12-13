import { describe, expect, it } from 'vitest';
import {
	EMPTY_LOG,
	logSize,
	logSpan,
	mergeLogs,
	readWishLog,
	type LogRow,
	type WishLog
} from './wishLog';

// Made-up wishes, never a player's export.
const r = (time: string, name: string, star: 3 | 4 | 5 = 3, ch: 0 | 1 = 0): LogRow => [
	time,
	name,
	star,
	ch
];
const log = (character: LogRow[], extra: Partial<WishLog['banners']> = {}): WishLog => ({
	v: 1,
	banners: { character, ...extra }
});

describe('merging exports', () => {
	const a = log([r('2026-01-01 10:00:00', 'A'), r('2026-01-02 10:00:00', 'B')]);
	const b = log([
		r('2026-01-02 10:00:00', 'B'),
		r('2026-01-03 10:00:00', 'C'),
		r('2026-01-04 10:00:00', 'D')
	]);

	it('joins two exports that overlap, with no wish twice', () => {
		const { log: m, added } = mergeLogs(a, b);
		expect(m.banners.character?.map((x) => x[1])).toEqual(['A', 'B', 'C', 'D']);
		expect(added).toBe(2);
	});

	it('takes an older export after a newer one just as well', () => {
		expect(mergeLogs(b, a).log).toEqual(mergeLogs(a, b).log);
		expect(mergeLogs(b, a).added).toBe(1);
	});

	it('adds nothing when the same export comes in twice', () => {
		const { log: m, added } = mergeLogs(a, a);
		expect(m).toEqual(a);
		expect(added).toBe(0);
	});

	it('keeps a ten-pull whole: the pulls in one second count once, in their order', () => {
		const ten = Array.from({ length: 10 }, (_, i) => r('2026-02-01 12:00:00', `P${i}`));
		const { log: m, added } = mergeLogs(log(ten), log(ten));
		expect(m.banners.character).toEqual(ten);
		expect(added).toBe(0);
		// one export cut short inside the second: the whole of it wins
		expect(mergeLogs(log(ten.slice(0, 4)), log(ten)).log.banners.character).toEqual(ten);
	});

	it('keeps banners apart, and a banner only one side has', () => {
		const w = [r('2026-01-01 10:00:00', 'The Flute', 4)];
		const { log: m } = mergeLogs(a, { v: 1, banners: { weapon: w } });
		expect(m.banners.character).toEqual(a.banners.character);
		expect(m.banners.weapon).toEqual(w);
		expect(mergeLogs(EMPTY_LOG, a).added).toBe(2);
	});

	it('counts and spans every banner', () => {
		const m = log(a.banners.character!, { weapon: [r('2025-12-31 09:00:00', 'Rust', 4)] });
		expect(logSize(m)).toBe(3);
		expect(logSpan(m)).toEqual({ first: '2025-12-31 09:00:00', last: '2026-01-02 10:00:00' });
		expect(logSpan(EMPTY_LOG)).toBeNull();
	});
});

describe('reading a stored log back', () => {
	it('keeps a sound log as it is', () => {
		expect(readWishLog(JSON.parse(JSON.stringify(b())))).toEqual(b());
	});

	it('drops what isn’t a log, and a row that doesn’t fit, and puts time order back', () => {
		expect(readWishLog(null)).toBeNull();
		expect(readWishLog({ v: 2, banners: {} })).toBeNull();
		expect(readWishLog({ v: 1 })).toBeNull();
		const got = readWishLog({
			v: 1,
			banners: {
				character: [
					['2026-01-02 10:00:00', 'B', 3, 0],
					['2026-01-01 10:00:00', 'A', 4, 1],
					['2026-01-01 10:00:00', 'A2', 3, 0],
					['bad time', 'X', 3, 0],
					['2026-01-03 10:00:00', 'Y', 6, 0],
					'not a row'
				],
				gacha: [['2026-01-01 10:00:00', 'Z', 3, 0]]
			}
		});
		expect(got).toEqual({
			v: 1,
			banners: {
				character: [
					['2026-01-01 10:00:00', 'A', 4, 1],
					['2026-01-01 10:00:00', 'A2', 3, 0],
					['2026-01-02 10:00:00', 'B', 3, 0]
				]
			}
		});
	});

	function b(): WishLog {
		return log([r('2026-01-01 10:00:00', 'A', 5, 1)], {
			standard: [r('2026-01-01 11:00:00', 'B')]
		});
	}
});
