import { describe, expect, it } from 'vitest';
import {
	isLoss,
	radianceMatters,
	readAnswers,
	replay,
	replayHistory,
	type Answer
} from './wishHistory';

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
	it('starts at 1; two losses in a row reach 3, and the next 50/50 is a Radiance back to 1', () => {
		// lost, guarantee, lost, guarantee, Radiance
		const r = replay([false, true, false, true, true]);
		expect(r.steps.map((s) => `${s.kind}${s.counter}`)).toEqual([
			'lost2',
			'guarantee2',
			'lost3',
			'guarantee3',
			'radiance1'
		]);
		expect(r).toMatchObject({ counter: 1, guaranteed: false });
	});

	it('a plain win steps down, to 0 at the least; from 0 it takes three losses', () => {
		const r = replay([true, true, false, true, false, true, false, true, true]);
		expect(r.steps.map((s) => s.counter)).toEqual([0, 0, 1, 1, 2, 2, 3, 3, 1]);
		expect(r.steps.at(-1)!.kind).toBe('radiance');
	});

	it('ends holding a guarantee after a loss', () => {
		expect(replay([false])).toMatchObject({ counter: 2, guaranteed: true });
	});

	it('takes a start, for a sequence counted from a remembered Radiance', () => {
		expect(replay([], { counter: 1, guaranteed: false })).toMatchObject({ counter: 1 });
		expect(replay([true], { counter: 3, guaranteed: true }).steps[0].kind).toBe('guarantee');
	});
});

describe('readAnswers — the interview, newest 5★ first', () => {
	const read = (...a: Answer[]) => readAnswers(a);

	it('before any answer, every counter is possible', () => {
		expect(read().counters).toEqual([0, 1, 2, 3]);
	});

	it('a Radiance pins the counter to 1 in one answer', () => {
		expect(read('featured-radiance')).toEqual({ counters: [1], guaranteed: false });
	});

	it('no 5★ since 5.0 is the 5.0 start', () => {
		expect(read('none')).toEqual({ counters: [1], guaranteed: false });
		// a loss, and nothing before it since 5.0: 1 → 2, holding the guarantee
		expect(read('standard', 'none')).toEqual({ counters: [2], guaranteed: true });
	});

	it('a standard 5★ newest means a guarantee held, the counter still open', () => {
		expect(read('standard')).toEqual({ counters: [1, 2, 3], guaranteed: true });
	});

	it('three featured 5★s in a row end on 0 whatever came before', () => {
		expect(read('featured', 'featured', 'featured').counters).toEqual([0]);
	});

	it('the development history: Radiance, then nothing to add', () => {
		// newest: Vodyanitsa with the animation
		expect(read('featured-radiance').counters).toEqual([1]);
		// without remembering it: Vodyanitsa, Odette (the guarantee), Qiqi lost, Mavuika (a
		// guarantee), Tighnari lost. Three answers leave 0 or 1; five pin it.
		expect(read('featured', 'featured', 'standard').counters).toEqual([0, 1]);
		expect(read('featured', 'featured', 'standard', 'featured', 'standard')).toEqual({
			counters: [1],
			guaranteed: false
		});
	});

	it('answers that can’t all be true leave nothing', () => {
		expect(read('standard', 'standard').counters).toEqual([]);
		// a guarantee never plays the animation
		expect(read('featured-radiance', 'standard').counters).toEqual([]);
	});

	it('asks about the animation only when the answer would change the counter', () => {
		expect(radianceMatters([])).toBe(true);
		// right after a standard 5★, the older featured one was a 50/50 on any counter: yes → 1+1
		expect(radianceMatters(['standard'])).toBe(true);
		// once the counter is pinned, nothing older changes it
		expect(radianceMatters(['featured-radiance'])).toBe(false);
	});
});

describe('replayHistory', () => {
	it('counts from 5.0; a loss before it only carries its guarantee across', () => {
		const r = replayHistory([
			{ name: 'Jean', time: '2024-08-20 10:00:00' }, // 4.8: lost
			{ name: 'Mualani', time: '2024-08-29 10:00:00' }, // 5.0: the guarantee
			{ name: 'Qiqi', time: '2024-09-10 10:00:00' }, // lost: 1 → 2
			{ name: 'Mualani', time: '2024-09-12 10:00:00' }
		]);
		expect(r.steps.map((s) => `${s.name}:${s.kind}${s.counter}`)).toEqual([
			'Mualani:guarantee1',
			'Qiqi:lost2',
			'Mualani:guarantee2'
		]);
		expect(r).toMatchObject({ counter: 2, guaranteed: false });
	});

	it('a pre-5.0 guarantee already spent before 5.0 carries nothing', () => {
		const r = replayHistory([
			{ name: 'Diluc', time: '2024-07-01 10:00:00' },
			{ name: 'Arlecchino', time: '2024-07-05 10:00:00' },
			{ name: 'Kinich', time: '2024-09-20 10:00:00' }
		]);
		expect(r.steps.map((s) => s.kind)).toEqual(['won']);
		expect(r.counter).toBe(0);
	});
});
