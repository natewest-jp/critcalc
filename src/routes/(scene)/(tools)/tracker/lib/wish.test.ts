import { describe, expect, it } from 'vitest';
import {
	BANNERS,
	cdfAt,
	cdfStats,
	copiesCdfs,
	walkCopies,
	dropPmf,
	featuredChance,
	featuredPmf,
	COUNTERS,
	nextCounter,
	RADIANCE_RESET,
	SETTLED_SPREAD,
	rateAt,
	sumCdf,
	toCdf,
	toPmf,
	worstCasePulls,
	type RadianceCounter
} from './wish';

const CHAR = BANNERS.character;
const WEAP = BANNERS.weapon;

describe('rateAt — pinned to the community pity tables', () => {
	it('character: 0.6% flat, 6.6% at 74, 96.6% at 89, certain at 90', () => {
		expect(rateAt(CHAR, 1)).toBeCloseTo(0.006, 12);
		expect(rateAt(CHAR, 73)).toBeCloseTo(0.006, 12);
		expect(rateAt(CHAR, 74)).toBeCloseTo(0.066, 12);
		expect(rateAt(CHAR, 89)).toBeCloseTo(0.966, 12);
		expect(rateAt(CHAR, 90)).toBe(1);
	});

	it('weapon: 0.7% flat, 7.7% at 63, 98.7% at 76, certain at 77', () => {
		expect(rateAt(WEAP, 62)).toBeCloseTo(0.007, 12);
		expect(rateAt(WEAP, 63)).toBeCloseTo(0.077, 12);
		expect(rateAt(WEAP, 76)).toBeCloseTo(0.987, 12);
		expect(rateAt(WEAP, 77)).toBe(1);
	});
});

describe('dropPmf', () => {
	it('sums to 1 and never exceeds the hard-pity horizon', () => {
		for (const pity of [0, 30, 73, 89]) {
			const pmf = dropPmf(CHAR, pity);
			expect(pmf.reduce((a, b) => a + b, 0)).toBeCloseTo(1, 10);
			expect(pmf.length - 1).toBe(CHAR.hard - pity);
		}
	});

	it('at pity 89 the next pull is certain', () => {
		expect(dropPmf(CHAR, 89)).toEqual([0, 1]);
	});

	it('mean from zero pity matches the consolidated-rate ballpark (~62.3)', () => {
		// 1 / 1.6% consolidated ≈ 62.5; the exact model mean is ≈ 62.3
		const { mean } = cdfStats(toCdf(dropPmf(CHAR, 0)));
		expect(mean).toBeGreaterThan(62);
		expect(mean).toBeLessThan(63);
	});

	it('soft pity makes pull 76 the modal outcome from zero pity', () => {
		const pmf = dropPmf(CHAR, 0);
		const mode = pmf.indexOf(Math.max(...pmf));
		expect(mode).toBeGreaterThanOrEqual(74);
		expect(mode).toBeLessThanOrEqual(78);
	});
});

describe('featuredPmf', () => {
	it('guaranteed collapses to the first-5★ pmf', () => {
		expect(featuredPmf(CHAR, 40, true)).toEqual(dropPmf(CHAR, 40));
	});

	it('sums to 1 and spans two pity cycles worst-case', () => {
		const pmf = featuredPmf(CHAR, 0);
		expect(pmf.reduce((a, b) => a + b, 0)).toBeCloseTo(1, 10);
		expect(pmf.length - 1).toBe(180);
	});

	it('character mean = 1.45 five-stars (official 55% consolidated)', () => {
		const { mean } = cdfStats(toCdf(featuredPmf(CHAR, 0)));
		const fiveStarMean = cdfStats(toCdf(dropPmf(CHAR, 0))).mean;
		expect(mean).toBeCloseTo(fiveStarMean * (1 + (1 - CHAR.featured)), 6);
	});

	it('weapon mean = 1.625 five-stars (37.5% charted, 1 fate point)', () => {
		const { mean } = cdfStats(toCdf(featuredPmf(WEAP, 0)));
		const fiveStarMean = cdfStats(toCdf(dropPmf(WEAP, 0))).mean;
		expect(mean).toBeCloseTo(fiveStarMean * (1 + (1 - WEAP.featured)), 6);
	});

	it('cdf at the full horizon is certainty', () => {
		const cdf = toCdf(featuredPmf(CHAR, 50));
		expect(cdf[cdf.length - 1]).toBeCloseTo(1, 10);
		// within 90 pulls from pity 50: must beat the single-cycle chance
		expect(cdf[40]).toBeGreaterThan(0.5);
	});
});

describe('rateAt — the 4★ table', () => {
	it('5.1% through 8, 56.1% on the 9th, certain on the 10th', () => {
		const FOUR = BANNERS.fourStar;
		expect(rateAt(FOUR, 1)).toBeCloseTo(0.051, 12);
		expect(rateAt(FOUR, 8)).toBeCloseTo(0.051, 12);
		expect(rateAt(FOUR, 9)).toBeCloseTo(0.561, 12);
		expect(rateAt(FOUR, 10)).toBe(1);
	});
});

// Oracle: GGanalysis (github.com/OneBST/GGanalysis), regenerated 2026-10-04 —
// `up_4star_specific_character`, `DualPityModel(PITY_5STAR, [0, 0.55, 1])` (the
// 55% consolidated rate, independent per 5★) and `up_5star_ep_weapon`. Each row is
// [copies, pity, guaranteed, mean, median, p90]. Record:
// docs/rounds/wish-odds-pass-2026-10-04.md §1.
const ORACLE: Record<
	'character' | 'fourStar' | 'weapon',
	[number, number, boolean, number, number, number][]
> = {
	fourStar: [
		[1, 0, false, 34.449, 26, 73],
		[7, 0, false, 241.145, 231, 345],
		[7, 5, true, 233.741, 224, 338]
	],
	character: [
		[1, 0, false, 90.331, 79, 155],
		[2, 0, false, 180.662, 174, 253],
		[7, 0, false, 632.318, 631, 778],
		[1, 40, true, 33.891, 37, 41]
	],
	weapon: [
		[1, 0, false, 86.532, 79, 133],
		[5, 0, false, 432.659, 434, 538]
	]
};

describe('copiesCdfs — agrees with GGanalysis', () => {
	for (const [id, rows] of Object.entries(ORACLE)) {
		for (const [need, pity, guaranteed, mean, median, p90] of rows) {
			it(`${id}: ${need} cop${need === 1 ? 'y' : 'ies'} from pity ${pity}${guaranteed ? ', guaranteed' : ''}`, () => {
				const cdfs = copiesCdfs(BANNERS[id as keyof typeof ORACLE], need, pity, guaranteed);
				const s = cdfStats(cdfs[need]);
				expect(s.mean).toBeCloseTo(mean, 2);
				expect(s.median).toBe(median);
				expect(s.p90).toBe(p90);
			});
		}
	}

	it('one copy of a 5★ is exactly the closed form', () => {
		for (const g of [false, true]) {
			const walked = copiesCdfs(CHAR, 1, 30, g)[1];
			const closed = toCdf(featuredPmf(CHAR, 30, g));
			for (let n = 1; n < closed.length; n++) expect(cdfAt(walked, n)).toBeCloseTo(closed[n], 5);
		}
	});

	it('every level is a cdf, and a lower level is never behind a higher one', () => {
		const cdfs = copiesCdfs(BANNERS.fourStar, 7);
		for (let j = 1; j <= 7; j++) {
			for (let n = 1; n < cdfs[j].length; n++) {
				expect(cdfs[j][n]).toBeGreaterThanOrEqual(cdfs[j][n - 1]);
				if (j > 1) expect(cdfs[j - 1][n]).toBeGreaterThanOrEqual(cdfs[j][n]);
			}
		}
		expect(cdfAt(cdfs[7], 1e6)).toBeGreaterThan(1 - 1e-5);
	});
});

describe('sumCdf — a character and its weapon', () => {
	it('the means add, and the total is never ahead of either goal alone', () => {
		const c = copiesCdfs(CHAR, 1)[1];
		const w = copiesCdfs(WEAP, 1)[1];
		const both = sumCdf(c, w);
		expect(cdfStats(both).mean).toBeCloseTo(90.331 + 86.532, 2);
		for (let n = 1; n < both.length; n++) {
			expect(both[n]).toBeLessThanOrEqual(cdfAt(c, n) + 1e-12);
			expect(both[n]).toBeLessThanOrEqual(cdfAt(w, n) + 1e-12);
		}
	});
});

// Oracle: a dynamic program over 5★s and copies under OneBST's counter model,
// written apart from this file, its 5★ counts convolved with the character
// pity table. A different algorithm from the walk (5★s, not pulls), so
// agreement means something. It also gives the figures OneBST published with
// the model (youtube.com/watch?v=hIFkBA7XHYw): 95% of players at C6 within 798
// pulls and 99% within 855, against 843 and 917 on a plain 50/50, and a
// featured rate of 55.27%. Each row is [counter, copies, mean, median, p90],
// from pity 0 with no guarantee. Model: docs/library/game/capturing-radiance.md.
const RADIANCE_ORACLE: [RadianceCounter, number, number, number, number][] = [
	[0, 1, 93.446, 80, 155],
	[0, 7, 641.656, 644, 775],
	[3, 1, 93.446, 80, 155],
	[3, 2, 186.736, 183, 265],
	[3, 7, 636.038, 639, 766],
	[5, 2, 182.998, 179, 249],
	[6, 1, 93.135, 80, 155],
	[6, 7, 622.698, 626, 747],
	[7, 2, 170.539, 169, 233],
	[8, 1, 85.659, 78, 154],
	[8, 7, 616.244, 619, 741],
	[9, 1, 62.297, 76, 80],
	[9, 2, 155.743, 155, 231],
	[9, 7, 607.113, 611, 730]
];

describe('copiesCdfs with the Radiance counter — agrees with the oracle', () => {
	for (const [counter, need, mean, median, p90] of RADIANCE_ORACLE) {
		it(`counter ${counter}: ${need} cop${need === 1 ? 'y' : 'ies'}`, () => {
			const s = cdfStats(copiesCdfs(CHAR, need, 0, false, counter)[need]);
			expect(s.mean).toBeCloseTo(mean, 2);
			expect(s.median).toBe(median);
			expect(s.p90).toBe(p90);
		});
	}

	it('gives the published figures: C6 within 798 pulls for 95%, 855 for 99%, and 55.27% featured', () => {
		const c6 = copiesCdfs(CHAR, 7, 0, false, 3)[7];
		const within = (q: number) => c6.findIndex((p) => p >= q);
		expect([within(0.95), within(0.99)]).toEqual([798, 855]);
		expect(featuredChance(CHAR, SETTLED_SPREAD)).toBeCloseTo(0.5527, 4);
	});

	it('the next 50/50: even to 5, then 50.5%, 52.5%, and 62.5%, and certain at 9', () => {
		expect(COUNTERS.map((k) => featuredChance(CHAR, k))).toEqual([
			0.5, 0.5, 0.5, 0.5, 0.5, 0.5, 0.505, 0.525, 0.625, 1
		]);
		expect(featuredChance(CHAR, null)).toBe(0.55);
		// the counter belongs to the character banner alone
		expect(featuredChance(WEAP, 9)).toBe(WEAP.featured);
	});

	it('a loss and then a win come out one ahead, so the counter fills with no two losses in a row', () => {
		let k: RadianceCounter = RADIANCE_RESET;
		const seen: number[] = [];
		for (const o of ['lost', 'won', 'lost', 'won', 'lost', 'won', 'lost'] as const)
			seen.push((k = nextCounter(k, o)));
		expect(seen).toEqual([6, 4, 7, 5, 8, 6, 9]);
	});

	it('one copy is exactly the closed form at every counter', () => {
		for (const k of COUNTERS) {
			const walked = copiesCdfs(CHAR, 1, 30, false, k)[1];
			const closed = toCdf(featuredPmf(CHAR, 30, false, k));
			for (let n = 1; n < closed.length; n++) expect(cdfAt(walked, n)).toBeCloseTo(closed[n], 5);
		}
	});

	it('a guarantee leaves the counter alone: guarantee then a full counter is two featured 5★s in a row', () => {
		const s = cdfStats(copiesCdfs(CHAR, 2, 0, true, 9)[2]);
		const one5Star = cdfStats(toCdf(dropPmf(CHAR, 0))).mean;
		expect(s.mean).toBeCloseTo(2 * one5Star, 6);
	});

	it('a spread is its values, each at its weight', () => {
		const spread = COUNTERS.map((k) => (k === 3 ? 0.4 : k === 6 ? 0.6 : 0));
		const mixed = copiesCdfs(CHAR, 3, 10, false, spread)[3];
		const at3 = copiesCdfs(CHAR, 3, 10, false, 3)[3];
		const at6 = copiesCdfs(CHAR, 3, 10, false, 6)[3];
		for (const n of [90, 160, 240, 320])
			expect(cdfAt(mixed, n)).toBeCloseTo(0.4 * cdfAt(at3, n) + 0.6 * cdfAt(at6, n), 5);
		expect(featuredChance(CHAR, spread)).toBeCloseTo(0.4 * 0.5 + 0.6 * 0.505, 12);
	});
});

describe('worstCasePulls', () => {
	it('unknown counter: only the official cap on lost 50/50s in a row', () => {
		expect(worstCasePulls(CHAR, 1)).toBe(180);
		// lose three, then a certain Radiance (4 copies, 7 drops), then lose three more
		expect(worstCasePulls(CHAR, 7)).toBe(13 * 90);
		// a held guarantee is already one loss of the streak, and pity counts down the first drop
		expect(worstCasePulls(CHAR, 1, 40, true)).toBe(50);
		expect(worstCasePulls(CHAR, 7, 0, true)).toBe(12 * 90);
	});

	it('known counter: the counter model', () => {
		expect(worstCasePulls(CHAR, 1, 0, false, 9)).toBe(90);
		expect(worstCasePulls(CHAR, 1, 0, false, 8)).toBe(180);
		// from 0: three losses and a Radiance, then two losses and a Radiance, then one loss
		expect(worstCasePulls(CHAR, 7, 0, false, 0)).toBe(12 * 90);
		expect(worstCasePulls(CHAR, 7, 0, false, 9)).toBe(11 * 90);
		// a spread is as bad as its worst value
		const spread = COUNTERS.map((k) => (k === 0 ? 0.1 : k === 9 ? 0.9 : 0));
		expect(worstCasePulls(CHAR, 7, 0, false, spread)).toBe(12 * 90);
	});

	it('the weapon banner: a fate point makes every second drop certain; a 4★ has no cap', () => {
		expect(worstCasePulls(WEAP, 1)).toBe(154);
		expect(worstCasePulls(WEAP, 5, 10, true)).toBe(67 + 8 * 77);
		expect(worstCasePulls(BANNERS.fourStar, 1)).toBeNull();
	});

	it('the walk is done by then (to its 10⁻⁶ tail)', () => {
		for (const k of [null, ...COUNTERS]) {
			const cdf = copiesCdfs(CHAR, 3, 20, false, k)[3];
			const worst = worstCasePulls(CHAR, 3, 20, false, k)!;
			expect(cdfAt(cdf, worst)).toBeGreaterThan(1 - 1e-5);
		}
	});
});

describe('walkCopies — how the last copy came', () => {
	const sum = (a: number[]) => a.reduce((x, y) => x + y, 0);

	it('the three outcomes add up to the chance on each pull, on every banner', () => {
		for (const [banner, need, counter] of [
			[CHAR, 1, null],
			[CHAR, 3, 8],
			[CHAR, 7, 0],
			[WEAP, 2, null],
			[BANNERS.fourStar, 2, null]
		] as [typeof CHAR, number, RadianceCounter | null][]) {
			const { cdfs, last } = walkCopies(banner, need, 20, false, counter);
			const pmf = toPmf(cdfs[need]);
			for (let n = 1; n < pmf.length; n++)
				expect(last.guarantee[n] + last.won[n] + last.radiance[n]).toBeCloseTo(pmf[n], 10);
		}
	});

	it('one copy on a 50/50: won half the time, else on the guarantee', () => {
		const { last } = walkCopies(CHAR, 1, 0, false, 3);
		expect(sum(last.won)).toBeCloseTo(0.5, 5);
		expect(sum(last.guarantee)).toBeCloseTo(0.5, 5);
		expect(sum(last.radiance)).toBe(0);
	});

	it('a held guarantee is all guarantee, and a full counter all Radiance', () => {
		const held = walkCopies(CHAR, 1, 0, true, 3).last;
		expect(sum(held.guarantee)).toBeCloseTo(1, 5);
		const full = walkCopies(CHAR, 1, 0, false, 9).last;
		expect(sum(full.radiance)).toBeCloseTo(1, 5);
		expect(sum(full.won)).toBe(0);
	});

	it('a win at 8 counts as won, though it may have been a Radiance', () => {
		const { last } = walkCopies(CHAR, 1, 0, false, 8);
		expect(sum(last.won)).toBeCloseTo(0.625, 5);
		expect(sum(last.radiance)).toBe(0);
	});

	it('without the counter, every win is won: the flat 55% names no Radiance', () => {
		const { last } = walkCopies(CHAR, 1);
		expect(sum(last.won)).toBeCloseTo(0.55, 5);
		expect(sum(last.radiance)).toBe(0);
	});
});
