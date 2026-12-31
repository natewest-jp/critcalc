import { describe, expect, it } from 'vitest';
import { isLoss, replay, replayHistory } from './wishHistory';
import { BANNERS, featuredChance, isSure, spreadOf } from './wish';

// Model: docs/library/game/capturing-radiance.md. Histories here are made up;
// the shapes are the ones the threads and the development history show.

const H = '2025-01-01 12:00:00';

describe('isLoss — a standard-pool 5★ on the character banner', () => {
	it('is a loss once that character is in the standard pool', () => {
		expect(isLoss('Diluc', H)).toBe(true);
		expect(isLoss('Mavuika', H)).toBe(false);
		// Mizuki joined the pool in 5.5: on her own banner in 5.4 she was the featured 5★
		expect(isLoss('Yumemizuki Mizuki', '2025-02-20 10:00:00')).toBe(false);
		expect(isLoss('Yumemizuki Mizuki', '2025-08-23 17:34:44')).toBe(true);
	});
});

describe('replay — the counter model', () => {
	const L = false; // a standard 5★
	const F = true; // the featured one
	const trail = (...five: boolean[]) => replay(five).steps.map((s) => `${s.kind}${s.counter}`);

	it('starts at 3; two losses in a row fill it, and the next 50/50 is a Radiance back to 3', () => {
		expect(trail(L, F, L, F, F)).toEqual([
			'lost6',
			'guarantee6',
			'lost9',
			'guarantee9',
			'radiance3'
		]);
		expect(replay([L, F, L, F, F])).toMatchObject({ counter: 3, guaranteed: false });
	});

	it('a plain win takes 2 off, to 0 at the least; from 0 it takes three losses', () => {
		const r = replay([F, F, L, F, L, F, L, F, F]);
		expect(r.steps.map((s) => s.counter)).toEqual([1, 0, 3, 3, 6, 6, 9, 9, 3]);
		expect(r.steps.at(-1)!.kind).toBe('radiance');
	});

	it('fills with no two losses in a row, which the four-step model could not see', () => {
		// lost, won, lost, won, lost, won, lost: 6 4 7 5 8 6 9
		const r = replay([L, F, F, L, F, F, L, F, F, L, F]);
		expect(r.steps.filter((s) => s.kind !== 'guarantee').map((s) => s.counter)).toEqual([
			6, 4, 7, 5, 8, 6, 9
		]);
		// The last win was at 8, where 2 in 5 wins are a Radiance, so it isn't sure to be
		// full. The figures are from a separate script.
		expect(isSure(r.spread)).toBe(false);
		expect(r.spread[9]).toBeCloseTo(0.541437, 6);
		expect(featuredChance(BANNERS.character, r.spread)).toBeCloseTo(0.776287, 6);
	});

	it('a win at 6 to 8 leaves both readings: a plain win, or a Radiance back to 3', () => {
		const at8 = replay([F], { spread: spreadOf(8), guaranteed: false });
		expect(at8.steps[0].kind).toBe('won');
		expect(at8.spread[3]).toBeCloseTo(0.25 / 0.625, 12);
		expect(at8.spread[6]).toBeCloseTo(0.375 / 0.625, 12);
		// and at 5 there is only one
		expect(replay([F], { spread: spreadOf(5), guaranteed: false }).spread).toEqual(spreadOf(3));
	});

	it('gives each 5★ the chance it had going in', () => {
		expect(replay([L, F, L, F, F]).steps.map((s) => s.chance)).toEqual([0.5, 1, 0.505, 1, 1]);
	});

	it('ends holding a guarantee after a loss', () => {
		expect(replay([L])).toMatchObject({ counter: 6, guaranteed: true });
	});

	it('takes an impossible loss at a full counter without breaking: it stays full', () => {
		const r = replay([L], { spread: spreadOf(9), guaranteed: false });
		expect(r).toMatchObject({ counter: 9, guaranteed: true });
		expect(r.spread).toEqual(spreadOf(9));
	});
});

describe('replayHistory', () => {
	it('counts from 5.0; a loss before it only carries its guarantee across', () => {
		const r = replayHistory([
			{ name: 'Jean', time: '2024-08-20 10:00:00' }, // 4.8: lost
			{ name: 'Mualani', time: '2024-08-29 10:00:00' }, // 5.0: the guarantee
			{ name: 'Qiqi', time: '2024-09-10 10:00:00' }, // lost: 3 → 6
			{ name: 'Mualani', time: '2024-09-12 10:00:00' }
		]);
		expect(r.steps.map((s) => `${s.name}:${s.kind}${s.counter}`)).toEqual([
			'Mualani:guarantee3',
			'Qiqi:lost6',
			'Mualani:guarantee6'
		]);
		expect(r).toMatchObject({ counter: 6, guaranteed: false });
	});

	it('counts the American server’s first evening of 5.0, August 27 by its clock', () => {
		const r = replayHistory([
			{ name: 'Yelan', time: '2024-08-27 11:00:00' }, // 4.8's last day, before it closed at 15:00
			{ name: 'Jean', time: '2024-08-27 21:04:28' }, // 5.0: lost, 3 → 6
			{ name: 'Mualani', time: '2024-08-27 22:53:52' }
		]);
		expect(r.steps.map((s) => `${s.name}:${s.kind}${s.counter}`)).toEqual([
			'Jean:lost6',
			'Mualani:guarantee6'
		]);
	});

	it('a pre-5.0 guarantee already spent before 5.0 carries nothing', () => {
		const r = replayHistory([
			{ name: 'Diluc', time: '2024-07-01 10:00:00' },
			{ name: 'Arlecchino', time: '2024-07-05 10:00:00' },
			{ name: 'Kinich', time: '2024-09-20 10:00:00' }
		]);
		expect(r.steps.map((s) => s.kind)).toEqual(['won']);
		expect(r.counter).toBe(1);
	});
});
