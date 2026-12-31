import { describe, expect, it } from 'vitest';
import {
	counterOf,
	emptyLine,
	isSettled,
	parseLine,
	phasesUpTo,
	place,
	readLine,
	saveLine,
	slotRules,
	type Line,
	type LineFive,
	type LineStart
} from './radianceLine';
import { replay } from './wishHistory';
import { isSure, likeliest, SETTLED_SPREAD, spreadOf } from './wish';

// Model: docs/library/game/capturing-radiance.md.

const S: LineFive = { kind: 'standard' };
const F = (radiance: boolean | null = null, name: string | null = null): LineFive => ({
	kind: 'featured',
	name,
	phase: null,
	radiance
});
/** Newest first, as the player tells it. */
const line = (fives: LineFive[], start: LineStart | null = null): Line => ({ fives, start });
const kinds = (l: Line) => readLine(l).rows.map((r) => r.kind);
const close = (a: readonly number[] | null, b: readonly number[]) =>
	b.forEach((w, k) => expect(a![k]).toBeCloseTo(w, 10));

describe('readLine: how each 5★ came, from who came before it', () => {
	it('the oldest is unknown until something comes before it', () => {
		expect(kinds(line([F()]))).toEqual(['open']);
		expect(kinds(line([F(), S]))).toEqual(['guarantee', 'lost']);
		expect(kinds(line([F(), F()]))).toEqual(['won', 'open']);
		expect(kinds(line([S, F(), S]))).toEqual(['lost', 'guarantee', 'lost']);
	});

	it('asks about the animation only of a 50/50 that can have been a Radiance', () => {
		const asks = (l: Line) => readLine(l).rows.map((r) => r.asks);
		expect(asks(line([F(), S]))).toEqual([false, false]);
		expect(asks(line([F(), F()]))).toEqual([true, false]);
		// from 5.0 the counter is known: a win at 3, then one at 1, can't have been one
		expect(asks(line([F(), F()], 'none'))).toEqual([false, false]);
		// two losses fill it, and the win at 9 can't have been anything else
		const full = line([F(), F(), S, F(), S], 'none');
		expect(readLine(full).rows[0]).toMatchObject({ kind: 'radiance', asks: false, seen: false });
	});

	it('a standard 5★ newest is a guarantee held now', () => {
		expect(readLine(line([S, F()])).guaranteed).toBe(true);
		expect(readLine(line([F(), S])).guaranteed).toBe(false);
	});

	it('reads the same counter as the replay of a whole history, for every history of ten 5★s', () => {
		const walk = (seq: boolean[], held: boolean) => {
			if (seq.length === 10) {
				const five = seq.toReversed().map((f) => (f ? F() : S));
				const r = readLine(line(five, 'none'));
				const want = replay(seq);
				// `replay` forgives a loss at a full counter; the line doesn't
				if (r.spread) close(r.spread, want.spread);
				expect(r.guaranteed).toBe(want.guaranteed);
				return r.spread ? 1 : 0;
			}
			let n: number = walk([...seq, true], false);
			if (!held) n += walk([...seq, false], true);
			return n;
		};
		expect(walk([], false)).toBeGreaterThan(80);
	});
});

describe('readLine: what it makes of the counter', () => {
	it('starts from the long run, and one featured 5★ says nothing more', () => {
		expect(readLine(emptyLine()).spread).toBeNull();
		close(readLine(line([F()])).spread, SETTLED_SPREAD);
	});

	it('a Radiance the player saw settles it, whatever came before; a loss since adds 3', () => {
		const at = (...five: LineFive[]) => {
			const r = readLine(line(five));
			return { counter: likeliest(r.spread!), settled: isSettled(r), sure: isSure(r.spread!) };
		};
		expect(at(F(true), F())).toEqual({ counter: 3, settled: true, sure: true });
		expect(at(S, F(true), F())).toEqual({ counter: 6, settled: true, sure: true });
		expect(at(F(), S, F(), S, F(true), F())).toEqual({ counter: 9, settled: true, sure: true });
		const rows = readLine(line([S, F(true), F(), S])).rows;
		expect(rows.map((r) => r.past)).toEqual([false, false, true, true]);
		expect(rows[1]).toMatchObject({ kind: 'radiance', seen: true });
	});

	it('an animation answer waits while a loss before it makes it the guarantee', () => {
		const r = readLine(line([F(true), S, F()]));
		expect(r.rows[0]).toMatchObject({ kind: 'guarantee', asks: false, seen: false });
		expect(r.anchored).toBe(false);
	});

	it('two losses, a win, and two losses are full from anywhere (OneBST’s own example)', () => {
		const r = readLine(line([F(), S, F(), S, F(false), F(), S, F(), S]));
		expect(likeliest(r.spread!)).toBe(9);
		expect(isSettled(r)).toBe(true);
	});

	it('5.0 settles it at 3, and a loss before 5.0 makes the first one the guarantee', () => {
		expect(readLine(line([], 'unsure'))).toMatchObject({ spread: spreadOf(3), anchored: true });
		expect(readLine(line([F()], 'none')).spread).toEqual(spreadOf(1));
		expect(readLine(line([F()], 'held')).spread).toEqual(spreadOf(3));
		expect(kinds(line([F()], 'held'))).toEqual(['guarantee']);
		// not sure which: a third of accounts held one, and a 50/50 is featured half
		// the time where a guarantee always is, so the two weigh the same
		const open = readLine(line([F()], 'unsure'));
		expect(open.rows[0].kind).toBe('open');
		expect(open.spread![3]).toBeCloseTo(1 / 2, 12);
		expect(open.spread![1]).toBeCloseTo(1 / 2, 12);
		// a loss can't come on a guarantee, so a loss first means none was held
		expect(readLine(line([S], 'held')).spread).toEqual(spreadOf(6));
	});

	it('a line that can’t all be true has no counter, and still draws its rows', () => {
		const four = readLine(line([S, F(), S, F(), S, F(), S]));
		expect(four.spread).toBeNull();
		expect(four.rows).toHaveLength(7);
		// a full counter, and a 50/50 with no Radiance
		expect(readLine(line([F(false), F(), S, F(), S], 'none')).spread).toBeNull();
		// two standard 5★s in a row
		expect(readLine(line([F(), S, S, F()])).spread).toBeNull();
	});

	it('is kept as a number when one is left, and as a spread when open', () => {
		expect(counterOf(spreadOf(6))).toEqual({ counter: 6, spread: null });
		expect(counterOf(SETTLED_SPREAD).spread).toBe(SETTLED_SPREAD);
	});
});

describe('who a 5★ can have been', () => {
	const on = (day: string) => phasesUpTo(Date.parse(`${day}T12:00:00Z`));

	it('is every character banner since 5.0 that has opened, newest first', () => {
		expect(on('2024-08-27')).toEqual([]);
		expect(on('2024-08-29').map((b) => b.five)).toEqual([['Mualani', 'Kaedehara Kazuha']]);
		const later = on('2025-03-01');
		expect(later[0].version).toBe('5.4');
		expect(later.at(-1)!.version).toBe('5.0');
	});

	it('is bounded by the banners on either side, and never a standard beside another', () => {
		const at = (phase: string): LineFive => ({ ...F(), phase }) as LineFive;
		const l = line([at('2025-03-01 00:00:00'), F(), S, at('2024-10-01 00:00:00')]);
		expect(slotRules(l, 'older')).toEqual({
			standard: true,
			until: '2024-10-01 00:00:00',
			since: null
		});
		expect(slotRules(l, 'newer')).toEqual({
			standard: true,
			until: null,
			since: '2025-03-01 00:00:00'
		});
		expect(slotRules(l, 1)).toEqual({
			standard: false,
			until: '2025-03-01 00:00:00',
			since: '2024-10-01 00:00:00'
		});
		expect(slotRules(line([S]), 'older').standard).toBe(false);
	});

	it('goes at either end, or in place of one', () => {
		const l = line([F(), S]);
		expect(place(l, 'older', F(null, 'a')).fives.map((f) => f.kind)).toEqual([
			'featured',
			'standard',
			'featured'
		]);
		expect(place(l, 'newer', S).fives[0]).toEqual(S);
		expect(place(l, 1, F(true)).fives[1]).toEqual(F(true));
	});
});

describe('a saved line', () => {
	it('comes back as it was, and anything else comes back empty', () => {
		const l = line([F(true, 'Mavuika'), S, F()], 'unsure');
		expect(parseLine(JSON.parse(JSON.stringify(saveLine(l))))).toEqual(l);
		for (const bad of [undefined, null, 3, {}, { v: 2, fives: [] }, { v: 1, fives: [{}] }])
			expect(parseLine(bad)).toEqual(emptyLine());
	});
});
