import { describe, expect, it } from 'vitest';
import { characterHistory, fourStarCharacters, historyOdds } from './history';
import type { LogRow } from '$lib/storage/wishLog';

// Made-up wishes, never a player's export. `run(n, at)` is n 3★ pulls a
// second apart from `at`; `five`/`four` are single pulls.
const t = (day: string, s = 0) => {
	const d = new Date(Date.parse(day + 'T10:00:00Z') + s * 1000);
	return d.toISOString().slice(0, 19).replace('T', ' ');
};
const run = (n: number, day: string, from = 0): LogRow[] =>
	Array.from({ length: n }, (_, i) => [t(day, from + i), 'Slingshot', 3, 0]);
const five = (name: string, day: string, s = 500): LogRow => [t(day, s), name, 5, 1];
const four = (name: string, day: string, s = 600): LogRow => [t(day, s), name, 4, 1];

describe('the character banner history', () => {
	// Since 5.0, the counter starts at 1: a loss and its guarantee, again
	// (the counter at 3), then a featured win at 3, which is a likely Radiance.
	const rows: LogRow[] = [
		...run(9, '2025-01-01'),
		five('Jean', '2025-01-01'), // 10: lost, counter 2
		...run(4, '2025-01-02'),
		five('Ineffa', '2025-01-02'), // 5: guarantee
		...run(2, '2025-01-03'),
		five('Qiqi', '2025-01-03'), // 3: lost, counter 3
		five('Flins', '2025-01-04'), // 1: guarantee
		...run(6, '2025-01-05'),
		four('Bennett', '2025-01-05'),
		five('Flins', '2025-01-05', 700), // 8: radiance, counter 1
		...run(3, '2025-01-06')
	];
	const h = characterHistory(rows);

	it('counts pity up to each 5★ and starts again after it', () => {
		expect(h.fives.map((f) => [f.name, f.pity])).toEqual([
			['Jean', 10],
			['Ineffa', 5],
			['Qiqi', 3],
			['Flins', 1],
			['Flins', 8]
		]);
		expect(h.pity).toBe(3);
	});

	it('counts 4★ pity from the last 4★, straight through a 5★', () => {
		const at = characterHistory([
			...run(3, '2025-02-01'),
			four('Bennett', '2025-02-01'), // 4
			...run(9, '2025-02-02'),
			five('Jean', '2025-02-02'), // on the 10th, so the 4★ waits for the 11th
			four('Fischl', '2025-02-02'),
			four('Sucrose', '2025-02-03') // and the next one straight after
		]);
		expect(at.wishes.filter((w) => w.star === 4).map((w) => w.pity4)).toEqual([4, 11, 1]);
	});

	it('names each 5★ as the Radiance helper’s model does, with the counter after it', () => {
		expect(h.fives.map((f) => [f.kind, f.counter])).toEqual([
			['lost', 2],
			['guarantee', 2],
			['lost', 3],
			['guarantee', 3],
			['radiance', 1]
		]);
		expect(h.counter).toBe(1);
		expect(h.guaranteed).toBe(false);
	});

	it('keeps the counter before each 5★ too, so the Chases can step it', () => {
		// starts at 1 (5.0), and a guarantee leaves it where the loss put it
		expect(h.fives.map((f) => f.before)).toEqual([1, 2, 2, 3, 3]);
	});

	it('stacks a loss under the guarantee it gave, one chase', () => {
		expect(
			h.chases.map((c) => ({ lost: c.lost?.name, top: c.top.name, total: c.total, from: c.from }))
		).toEqual([
			{ lost: 'Jean', top: 'Ineffa', total: 15, from: 0 },
			{ lost: 'Qiqi', top: 'Flins', total: 4, from: 15 },
			{ lost: undefined, top: 'Flins', total: 8, from: 19 }
		]);
	});

	it('keeps the chase under way, and a loss it already holds', () => {
		expect(h.open).toEqual({ from: 27, wishes: 3, lost: undefined });
		const held = characterHistory([
			...run(3, '2025-01-01'),
			five('Diluc', '2025-01-01'),
			...run(2, '2025-01-02')
		]);
		expect(held.open).toMatchObject({ from: 0, wishes: 2, lost: { name: 'Diluc' } });
		expect(held.guaranteed).toBe(true);
		expect(characterHistory([five('Ineffa', '2025-01-01')]).open).toBeNull();
	});

	it('groups wishes made within two minutes of each other into a session', () => {
		// run(9) and Jean (500s later) are two sessions on the first day
		expect(h.sessions.slice(0, 2)).toEqual([
			{ from: 0, to: 8 },
			{ from: 9, to: 9 }
		]);
	});

	it('reads 5★s before 5.0 without a counter: a loss, then its guarantee', () => {
		const old = characterHistory([
			five('Diluc', '2023-01-01'),
			five('Raiden Shogun', '2023-01-02'),
			five('Nahida', '2023-01-03'),
			five('Furina', '2024-09-01')
		]);
		expect(old.fives.map((f) => [f.kind, f.counter])).toEqual([
			['lost', null],
			['guarantee', null],
			['won', null],
			['won', 0]
		]);
		expect(old.fives.map((f) => f.before)).toEqual([null, null, null, 1]);
	});

	it('lists the 4★ characters by copies', () => {
		const h4 = characterHistory([
			four('Xingqiu', '2025-01-01', 1),
			four('Bennett', '2025-01-01', 2),
			four('Bennett', '2025-01-01', 3),
			[t('2025-01-01', 4), 'The Flute', 4, 0]
		]);
		expect(fourStarCharacters(h4)).toEqual([
			{ name: 'Bennett', copies: 2 },
			{ name: 'Xingqiu', copies: 1 }
		]);
	});

	it('gives Odds its pity, guarantee, counter, and weapon pity', () => {
		const weapon: LogRow[] = [
			...run(3, '2025-01-01'),
			[t('2025-01-01', 900), 'Mistsplitter Reforged', 5, 0],
			...run(4, '2025-01-02')
		];
		expect(historyOdds(h, weapon)).toEqual({
			pity: 3,
			guaranteed: false,
			counter: 1,
			weaponPity: 4
		});
		expect(historyOdds(h, undefined).weaponPity).toBeNull();
		// since 5.0 with no 5★ yet, the counter is where 5.0 set it
		expect(historyOdds(characterHistory(run(5, '2025-01-01')), []).counter).toBe(1);
		expect(historyOdds(characterHistory(run(5, '2024-01-01')), []).counter).toBeNull();
	});
});
