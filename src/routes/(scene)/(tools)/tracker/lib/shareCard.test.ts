import { describe, expect, it } from 'vitest';
import type { LogRow, WishLog } from '$lib/storage/wishLog';
import { characterHistory } from './history';
import { cardFacts, cardYears, MAX_CHASES, weaponCount } from './shareCard';

/** `n` wishes on a day, the last of them `name` at `star`. */
function run(day: string, n: number, name: string, star: 4 | 5 = 5): LogRow[] {
	return Array.from({ length: n }, (_, i): LogRow => {
		const time = `${day} 10:${String(Math.floor(i / 60)).padStart(2, '0')}:${String(i % 60).padStart(2, '0')}`;
		return i === n - 1 ? [time, name, star, 1] : [time, 'Debate Club', 3, 0];
	});
}
const character: LogRow[] = [
	...run('2025-03-01', 10, 'Mavuika'),
	// Lost late in 2025, and the guarantee paid in 2026.
	...run('2025-12-30', 70, 'Jean'),
	...run('2026-01-20', 30, 'Columbina'),
	...run('2026-06-01', 5, 'Bennett', 4)
];
const log: WishLog = {
	v: 1,
	banners: {
		character,
		standard: [
			['2024-11-02 09:00:00', 'Raven Bow', 3, 0],
			['2026-02-02 09:00:00', 'Raven Bow', 3, 0]
		]
	}
};
const h = characterHistory(character);

describe('cardYears', () => {
	it('lists the years the character banner was wished on, newest first', () => {
		expect(cardYears(h)).toEqual(['2026', '2025']);
	});
});

describe('cardFacts', () => {
	it('reads the whole history', () => {
		const f = cardFacts(h, log, null);
		expect(f.luck.pity.fives).toBe(3);
		expect(f.record.chases).toBe(2);
		expect(f.totals?.wishes).toBe(117);
		// The card is the character banner's, so its dates are too.
		expect(f.span?.first).toBe('2025-03-01 10:00:00');
		expect(f.weapon).toEqual({ name: 'Debate Club', count: 111 });
	});

	it('counts a 5★ in the year it came, and a chase in the year it ended, whole', () => {
		const y25 = cardFacts(h, log, '2025');
		expect(y25.luck.fifty).toMatchObject({ rolled: 2, lost: 1, won: 1 });
		expect(y25.chases.map((c) => c.total)).toEqual([10]);

		const y26 = cardFacts(h, log, '2026');
		// The guarantee came in from 2025, so 2026 rolled no 50/50.
		expect(y26.luck.fifty.rolled).toBe(0);
		expect(y26.luck.pity).toMatchObject({ fives: 1, average: 30 });
		expect(y26.chases.map((c) => c.total)).toEqual([100]);
		expect(y26.record.average).toBe(100);
	});

	it('counts wishes and 3★ weapons on every banner, in the period alone', () => {
		const f = cardFacts(h, log, '2026');
		expect(f.totals?.wishes).toBe(36);
		expect(f.weapon).toEqual({ name: 'Debate Club', count: 33 });
	});

	it('keeps the newest chases that fit, and says how many there were', () => {
		const rows = Array.from({ length: 30 }, (_, k) =>
			run(
				`2026-${String(1 + Math.floor(k / 28)).padStart(2, '0')}-${String(1 + (k % 28)).padStart(2, '0')}`,
				k + 1,
				'Mavuika'
			)
		).flat();
		const f = cardFacts(characterHistory(rows), { v: 1, banners: { character: rows } }, null);
		expect(f.record.chases).toBe(30);
		expect(f.chases).toHaveLength(MAX_CHASES);
		expect(f.chases.at(-1)?.total).toBe(30);
	});
});

describe('weaponCount', () => {
	it('names one or many of a weapon', () => {
		expect(weaponCount('Debate Club', 1)).toBe('Debate Club');
		expect(weaponCount('Debate Club', 300)).toBe('Debate Clubs');
		expect(weaponCount('Harbinger of Dawn', 2)).toBe('Harbingers of Dawn');
		expect(weaponCount('Thrilling Tales of Dragon Slayers', 2)).toBe(
			'Thrilling Tales of Dragon Slayers'
		);
	});
});
