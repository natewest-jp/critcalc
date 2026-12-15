import { describe, expect, it } from 'vitest';
import { characterHistory } from './history';
import {
	chaseColumns,
	columnOf,
	copiesOf,
	defaultColumn,
	fiftyFiftyRecord,
	pulledCharacters,
	sessionOf,
	threeStarTally,
	cursorAt,
	cursorStops
} from './readouts';
import type { LogRow } from '$lib/storage/wishLog';

// Made-up wishes, never a player's export (as in `history.test.ts`).
const t = (day: string, s = 0) => {
	const d = new Date(Date.parse(day + 'T10:00:00Z') + s * 1000);
	return d.toISOString().slice(0, 19).replace('T', ' ');
};
const run = (n: number, day: string, from = 0): LogRow[] =>
	Array.from({ length: n }, (_, i) => [t(day, from + i), 'Slingshot', 3, 0]);
const five = (name: string, day: string, s = 500): LogRow => [t(day, s), name, 5, 1];
const four = (name: string, day: string, s = 600, character: 0 | 1 = 1): LogRow => [
	t(day, s),
	name,
	4,
	character
];

describe('what the frame reads from a history', () => {
	// A loss and its guarantee (15 wishes), another (4), a likely Radiance
	// (8), then 3 wishes under way.
	const rows: LogRow[] = [
		...run(9, '2025-01-01'),
		five('Jean', '2025-01-01'),
		...run(4, '2025-01-02'),
		five('Ineffa', '2025-01-02'),
		...run(2, '2025-01-03'),
		five('Qiqi', '2025-01-03'),
		five('Flins', '2025-01-04'),
		...run(6, '2025-01-05'),
		four('Bennett', '2025-01-05'),
		five('Flins', '2025-01-05', 700),
		...run(2, '2025-01-06'),
		four('Favonius Sword', '2025-01-06', 600, 0)
	];
	const h = characterHistory(rows);
	const cols = chaseColumns(h);

	it('makes one column per chase, then the one under way, each with its wishes', () => {
		expect(cols.map((c) => [c.top?.name ?? null, c.total, c.from, c.to])).toEqual([
			['Ineffa', 15, 0, 14],
			['Flins', 4, 15, 18],
			['Flins', 8, 19, 26],
			[null, 3, 27, 29]
		]);
		expect(cols[3].open).toBe(true);
	});

	it('finds the column a wish is in, and opens on the newest finished chase', () => {
		expect(columnOf(cols, 0)).toBe(0);
		expect(columnOf(cols, 16)).toBe(1);
		expect(columnOf(cols, 29)).toBe(3);
		expect(defaultColumn(cols)).toBe(2);
	});

	it('counts the 50/50s and the wishes per featured 5★', () => {
		expect(fiftyFiftyRecord(h)).toEqual({ won: 0, lost: 2, radiance: 1, chases: 3, average: 9 });
	});

	it('lists the characters pulled, 5★s first, most copies first, without weapons', () => {
		expect(pulledCharacters(h)).toEqual([
			{ name: 'Flins', star: 5, copies: 2 },
			{ name: 'Ineffa', star: 5, copies: 1 },
			{ name: 'Jean', star: 5, copies: 1 },
			{ name: 'Qiqi', star: 5, copies: 1 },
			{ name: 'Bennett', star: 4, copies: 1 }
		]);
	});

	it('gives each copy of a 5★ with what it was, and of a 4★ without', () => {
		expect(copiesOf(h, 'Flins')).toEqual([
			{ i: 18, time: t('2025-01-04', 500), pity: 1, kind: 'guarantee' },
			{ i: 26, time: t('2025-01-05', 700), pity: 8, kind: 'radiance' }
		]);
		expect(copiesOf(h, 'Bennett')).toEqual([
			{ i: 25, time: t('2025-01-05', 600), pity: 7, kind: undefined }
		]);
	});

	it('finds the session a wish is in', () => {
		expect(sessionOf(h, 0)).toBe(0);
		expect(h.sessions[sessionOf(h, 29)].to).toBe(29);
	});

	it('tallies 3★ weapons across every banner, most first', () => {
		const weapon: LogRow[] = [
			[t('2025-02-01'), 'Cool Steel', 3, 0],
			[t('2025-02-01', 1), 'Slingshot', 3, 0]
		];
		expect(threeStarTally({ v: 1, banners: { character: rows, weapon } })).toEqual([
			{ name: 'Slingshot', count: 24 },
			{ name: 'Cool Steel', count: 1 }
		]);
		expect(threeStarTally(null)).toEqual([]);
	});

	it('stops the cursor on 4★s and 5★s, and rests on the last one at or before a wish', () => {
		const stops = cursorStops(h);
		expect(stops).toEqual([9, 14, 17, 18, 25, 26, 29]);
		expect(cursorAt(stops, -1)).toBe(29);
		expect(cursorAt(stops, 20)).toBe(18);
		expect(cursorAt(stops, 3)).toBe(9);
		expect(cursorAt([], 3)).toBe(-1);
	});
});
