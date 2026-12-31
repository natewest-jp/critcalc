import { describe, expect, it } from 'vitest';
import { bannerHistory, characterHistory } from './history';
import {
	bannersIn,
	chaseColumns,
	columnOf,
	copiesOf,
	defaultColumn,
	fiftyFiftyRecord,
	landings,
	pulledItems,
	sessionOf,
	cursorAt,
	cursorStops,
	chaseExtremes,
	logTotals,
	luck,
	MODEL_CHASE,
	MODEL_PITY,
	nextFeatured,
	nextFeaturedPmf,
	nextFive,
	otherBanners
} from './readouts';
import { BANNERS, cdfStats, dropPmf, toCdf } from './wish';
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
		expect(pulledItems(h)).toEqual([
			{ name: 'Flins', star: 5, copies: 2, character: true },
			{ name: 'Ineffa', star: 5, copies: 1, character: true },
			{ name: 'Jean', star: 5, copies: 1, character: true },
			{ name: 'Qiqi', star: 5, copies: 1, character: true },
			{ name: 'Bennett', star: 4, copies: 1, character: true }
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

	it('counts every wish across every banner, and the span they cover', () => {
		const weapon: LogRow[] = [[t('2024-12-01'), 'Cool Steel', 3, 0]];
		const standard: LogRow[] = [[t('2025-02-01'), 'Slingshot', 3, 0]];
		expect(logTotals({ v: 1, banners: { character: rows, weapon, standard } })).toEqual({
			wishes: rows.length + 2,
			first: t('2024-12-01'),
			last: t('2025-02-01')
		});
		expect(logTotals(null)).toBeNull();
		expect(logTotals({ v: 1, banners: {} })).toBeNull();
	});

	it('stops the cursor on 4★s and 5★s, and rests on the last one at or before a wish', () => {
		const stops = cursorStops(h);
		expect(stops).toEqual([9, 14, 17, 18, 25, 26, 29]);
		expect(cursorAt(stops, -1)).toBe(29);
		expect(cursorAt(stops, 20)).toBe(18);
		expect(cursorAt(stops, 3)).toBe(9);
		expect(cursorAt([], 3)).toBe(-1);
	});

	it('reads the next 5★ as guaranteed, a 50/50, or featured at a full counter', () => {
		// After the Radiance the counter is back at 3 and nothing is held.
		expect(nextFive(h)).toBe('fifty');
		// Qiqi's loss left the counter at 9 and the guarantee held: the
		// guarantee comes first.
		expect(nextFive(characterHistory(rows.slice(0, 18)))).toBe('guaranteed');
		// Flins on the guarantee, counter still 9: the next 5★ is featured.
		expect(nextFive(characterHistory(rows.slice(0, 19)))).toBe('radiance');
	});

	it('says a Radiance is next only when the counter is likely full', () => {
		const at = (nine: number) => ({
			pity: 0,
			guaranteed: false,
			counter: 9 as const,
			spread: [0, 0, 0, 0, 0, 0, 1 - nine, 0, 0, nine]
		});
		expect(nextFive(at(0.95))).toBe('radiance');
		expect(nextFive(at(0.6))).toBe('fifty');
		expect(nextFeatured(at(0.6))).toBeCloseTo(0.6 + 0.4 * 0.505, 12);
	});

	it("gives the model's chance the next 5★ is featured", () => {
		expect(nextFeatured(h)).toBe(0.5); // counter 3
		expect(nextFeatured(characterHistory(rows.slice(0, 18)))).toBe(1); // guaranteed
		expect(nextFeatured(characterHistory(rows.slice(0, 19)))).toBe(1); // counter 9
		expect(nextFeatured(characterHistory(rows.slice(0, 10)))).toBe(1); // after Jean's loss
		// No 5★ since 5.0: the counter 5.0 set every account to.
		expect(nextFeatured(characterHistory(run(5, '2025-01-01')))).toBe(0.5);
		// Before 5.0 there was no counter: an even 50/50.
		expect(nextFeatured(characterHistory(run(5, '2023-01-01')))).toBe(0.5);
	});

	it('sets average pity per 5★ and 50/50s lost against what the model expects', () => {
		// Pity 10, 5, 3, 1, 8. Three 50/50s: Jean at counter 3 (a loss is
		// 1/2), Qiqi at 6 (0.495, a Radiance being 1%), Flins at 9 (none).
		const l = luck(h);
		expect(l.pity).toEqual({ fives: 5, average: 5.4, expected: MODEL_PITY });
		expect(l.fifty.rolled).toBe(3);
		expect(l.fifty.lost).toBe(2);
		expect(l.fifty.won).toBe(1);
		expect(l.fifty.radiance).toBe(1);
		expect(l.fifty.expected).toBeCloseTo(0.5 + 0.495, 12);
	});
});

describe('the luck figures', () => {
	it("takes the model's wishes per featured 5★ from its long-run 50/50s lost (44.7%)", () => {
		expect(MODEL_CHASE).toBeCloseTo(MODEL_PITY * 1.4473, 2);
	});

	it('finds the quickest and longest chases, the newer on a tie', () => {
		const h = characterHistory([
			...run(9, '2025-01-01'),
			five('Ineffa', '2025-01-01'), // 10
			...run(3, '2025-01-02'),
			five('Flins', '2025-01-02'), // 4
			...run(3, '2025-01-03'),
			five('Lauma', '2025-01-03'), // 4
			...run(5, '2025-01-04'),
			five('Jean', '2025-01-04'),
			...run(4, '2025-01-05'),
			five('Nefer', '2025-01-05'), // 6 + 5: a loss under its guarantee
			...run(30, '2025-01-06') // under way, never a record
		]);
		const x = chaseExtremes(h)!;
		expect([x.quickest.top.name, x.quickest.total]).toEqual(['Lauma', 4]);
		expect([x.longest.top.name, x.longest.total]).toEqual(['Nefer', 11]);
		expect(chaseExtremes(characterHistory(run(30, '2025-01-01')))).toBeNull();
	});

	it("takes the model's mean pity from the character banner's own odds", () => {
		expect(MODEL_PITY).toBe(cdfStats(toCdf(dropPmf(BANNERS.character))).mean);
		expect(MODEL_PITY).toBeGreaterThan(62);
		expect(MODEL_PITY).toBeLessThan(63);
	});

	it('counts a 50/50 before 5.0 as an even one', () => {
		const h = characterHistory([
			...run(19, '2023-05-01'),
			five('Diluc', '2023-05-01'),
			...run(29, '2023-06-01'),
			five('Nahida', '2023-06-01'),
			...run(39, '2023-07-01'),
			five('Yelan', '2023-07-01')
		]);
		// Diluc lost, Nahida the guarantee, Yelan a win: two 50/50s.
		expect(luck(h)).toEqual({
			pity: { fives: 3, average: 30, expected: MODEL_PITY },
			fifty: { rolled: 2, lost: 1, won: 1, radiance: 0, expected: 1 }
		});
	});

	it('reads nothing from a history without a 5★', () => {
		expect(luck(characterHistory(run(12, '2025-01-01')))).toEqual({
			pity: { fives: 0, average: 0, expected: MODEL_PITY },
			fifty: { rolled: 0, lost: 0, won: 0, radiance: 0, expected: 0 }
		});
	});
});

describe("the other banners' pity", () => {
	const weapon: LogRow[] = [
		...run(20, '2025-01-01'),
		[t('2025-01-01', 500), 'Skyward Harp', 5, 0],
		...run(6, '2025-02-01'),
		four('Favonius Sword', '2025-02-01', 600, 0)
	];

	it("counts the wishes since the last 5★, against that banner's own hard pity", () => {
		// A 4★ never resets it. The weapon banner is certain at 77, the others at 90.
		expect(
			otherBanners({
				v: 1,
				banners: { weapon, standard: run(12, '2025-01-01'), chronicled: run(80, '2025-03-01') }
			})
		).toEqual([
			{ banner: 'weapon', pity: 7, hard: 77, left: 70 },
			{ banner: 'standard', pity: 12, hard: 90, left: 78 },
			{ banner: 'chronicled', pity: 80, hard: 90, left: 10 }
		]);
	});

	it('carries Chronicled pity from one Chronicled Wish to the next', () => {
		const chronicled = [...run(30, '2024-03-20'), ...run(5, '2026-03-01')];
		expect(otherBanners({ v: 1, banners: { chronicled } })[0].pity).toBe(35);
	});

	it('reads 0 right after a 5★', () => {
		expect(otherBanners({ v: 1, banners: { weapon: weapon.slice(0, 21) } })).toEqual([
			{ banner: 'weapon', pity: 0, hard: 77, left: 77 }
		]);
	});

	it("leaves out a banner with no wishes, and the character and beginners' banners", () => {
		const rows = run(5, '2025-01-01');
		expect(
			otherBanners({ v: 1, banners: { character: rows, beginner: rows, weapon: [] } })
		).toEqual([]);
		expect(otherBanners(null)).toEqual([]);
	});

	it('never says hard pity has passed, when wishes are missing from the history', () => {
		const [w] = otherBanners({ v: 1, banners: { weapon: run(85, '2025-01-01') } });
		expect(w).toEqual({ banner: 'weapon', pity: 85, hard: 77, left: 1 });
	});
});

describe('when the next featured 5★ is likely to land', () => {
	const at = (pity: number) => characterHistory(run(pity, '2025-01-01'));
	// Jean is a loss, so the guarantee is held; `n` wishes since.
	const held = (n: number) =>
		characterHistory([
			...run(9, '2025-01-01'),
			five('Jean', '2025-01-01'),
			...run(n, '2025-01-02')
		]);

	it('gives one spike on a guarantee, at soft pity', () => {
		const [a, ...rest] = landings(held(0));
		expect(rest).toEqual([]);
		expect([a.from, a.to]).toEqual([74, 82]);
		expect(a.chance).toBeGreaterThan(0.97);
	});

	it('gives two on a 50/50: won at the first soft pity, or lost and held to the second', () => {
		const [won, lost, ...rest] = landings(at(0));
		expect(rest).toEqual([]);
		expect([won.from, won.to]).toEqual([74, 82]);
		expect([lost.from, lost.to]).toEqual([149, 162]);
	});

	it('brings both nearer as pity builds', () => {
		expect(landings(held(40))[0]).toMatchObject({ from: 34, to: 42 });
		expect(landings(at(40)).map((l) => l.from)).toEqual([34, 109]);
		// The next wish is certain to be a 5★, and it is a coin flip.
		expect(landings(at(89))[0]).toMatchObject({ from: 1, to: 1 });
		expect(landings(at(89))[0].chance).toBeCloseTo(0.5, 12);
	});

	it('gives the chance of having it by the end of each spike, off the same curve', () => {
		const cdf = toCdf(nextFeaturedPmf(at(0)));
		for (const l of landings(at(0))) expect(l.chance).toBeCloseTo(cdf[l.to], 12);
		expect(cdf[cdf.length - 1]).toBeCloseTo(1, 12);
	});

	it('ends the curve at the longest the next featured 5★ can take', () => {
		expect(nextFeaturedPmf(held(10)).length - 1).toBe(80);
		expect(nextFeaturedPmf(at(10)).length - 1).toBe(170);
	});
});

describe('the highlight on the other banners', () => {
	const at = (s: number) => `2025-01-01 10:00:${String(s).padStart(2, '0')}`;
	const rows: LogRow[] = [
		[at(1), 'The Flute', 4, 0],
		[at(2), 'Bennett', 4, 1],
		[at(3), 'The Flute', 4, 0],
		[at(4), 'Skyward Harp', 5, 0],
		[at(5), 'Slingshot', 3, 0]
	];

	it('takes weapons too, and leaves them out on the character banner', () => {
		expect(pulledItems(bannerHistory('weapon', rows))).toEqual([
			{ name: 'Skyward Harp', star: 5, copies: 1, character: false },
			{ name: 'The Flute', star: 4, copies: 2, character: false },
			{ name: 'Bennett', star: 4, copies: 1, character: true }
		]);
		expect(pulledItems(bannerHistory('character', rows)).map((p) => p.name)).toEqual(['Bennett']);
	});

	it("finds a weapon's copies", () => {
		expect(copiesOf(bannerHistory('weapon', rows), 'The Flute').map((c) => c.i)).toEqual([0, 2]);
	});
});

describe('the banners a history can show', () => {
	const row: LogRow = ['2025-01-01 10:00:00', 'Slingshot', 3, 0];
	it('lists those with wishes, and only the ones with a chase for the Chases', () => {
		const log = { v: 1 as const, banners: { standard: [row], weapon: [row], beginner: [row] } };
		expect(bannersIn(log, 'timeline')).toEqual(['weapon', 'standard']);
		expect(bannersIn(log, 'chases')).toEqual(['weapon']);
		expect(bannersIn(null, 'timeline')).toEqual([]);
	});
});
