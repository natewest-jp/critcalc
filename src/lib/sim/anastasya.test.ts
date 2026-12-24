/**
 * anastasya.test.ts — her own data through the notation. The rules themselves are
 * tested on a stand-in in `seals.test.ts`; these are what her kit round added.
 * Right answers: docs/rounds/intro-skills-2026-12-20.md (the recordings) and
 * lunaris 7.3.0's gauge and ICD table for her hits.
 */

import { describe, it, expect } from 'vitest';
import { parseNotation, type ParsedRotation } from '$lib/utils/notationParser';
import type { CharacterData } from '$lib/types/character';
import type { CastEvent, TimelineWindow } from '$lib/utils/rotationEvents';
import anastasyaJson from '$lib/data/characters/anastasya.json';
import fischlJson from '$lib/data/characters/fischl.json';

const ANASTASYA = anastasyaJson as unknown as CharacterData;
const FISCHL = fischlJson as unknown as CharacterData;

function parse(notation: string, con = 0): ParsedRotation {
	const team = [ANASTASYA, FISCHL];
	const r = parseNotation(
		notation,
		(n) => team.find((c) => c.displayName === n) ?? null,
		8,
		{ anastasya: con },
		undefined,
		team
	);
	expect(r.unknownTokens, notation).toEqual([]);
	return r;
}
const casts = (r: ParsedRotation, id: string) =>
	r.events.filter((e): e is CastEvent => e.kind === 'cast' && e.abilityId.endsWith(id));
const seal = (r: ParsedRotation) =>
	r.windows.find((w): w is Extract<TimelineWindow, { kind: 'seal' }> => w.kind === 'seal')!;
/** When her Cryo reaches the target, from `from` on. */
const cryo = (r: ParsedRotation, from: number) =>
	r.applications
		.filter((a) => a.element === 'cryo' && a.characterId === 'anastasya' && a.time >= from)
		.map((a) => a.time - from);

describe('the Blessed Spear', () => {
	it('applies Cryo on every second hit', () => {
		const r = parse('Anastasya hE N4');
		const n1 = r.events.find((e) => e.kind === 'action')!.time;
		// Hits at 6 | 19, 32 | 59 | 87, 100, 106: the 1st, 3rd, 5th and 7th.
		expect(cryo(r, n1)).toEqual([6, 32, 87, 106]);
	});

	it('in Radiance the last hit of each attack is Stellar, and applies nothing', () => {
		const r = parse('Fischl E > Anastasya hE N2');
		expect(r.events.some((e) => e.kind === 'reaction' && e.reaction === 'stellarConduct')).toBe(
			true
		);
		const n1 = r.events.find((e) => e.kind === 'action' && e.characterId === 'anastasya')!.time;
		// N1's one hit is Stellar, and so is N2's second: N2's first is all that is left.
		expect(cryo(r, n1)).toEqual([19]);
	});
});

describe('which of her timings are measured', () => {
	const n1 = (notation: string) =>
		parse(notation)
			.tracks.flatMap((t) => t.inputBlocks)
			.find((b) => b.parts[0] === 'N1')!;

	it('Honor’s string is, and her bow’s is not', () => {
		expect(n1('Anastasya hE N1').measured).toBe(true);
		expect(n1('Anastasya N1').measured).toBeUndefined();
	});
});

describe('hits that apply no Cryo', () => {
	it('Honor’s Burst, Doom’s last two stages, and Triumph', () => {
		const r = parse('Anastasya hE Q N5 E E E');
		for (const id of ['the_evernight_yields_to_dawn', 'doom_2', 'doom_3']) {
			const [c] = casts(r, id);
			expect(cryo(r, c.time)).not.toContain(c.firstHitAt! - c.time);
		}
		const love = parse('Anastasya E Q > Fischl N1 > Anastasya N1');
		const [t] = casts(love, 'triumph');
		expect(cryo(love, t.time)).not.toContain(24);
	});

	it('Doom’s first stage applies on all five of its Cryo hits', () => {
		const r = parse('Anastasya hE Q N5 E E E');
		const [d1] = casts(r, 'doom_1');
		expect(cryo(r, d1.time).filter((t) => t < 40)).toEqual([2, 8, 14, 20, 26]);
	});
});

describe('the Palestar Crown', () => {
	const crown = (r: ParsedRotation) =>
		r.windows.find(
			(w): w is Extract<TimelineWindow, { kind: 'summon' }> =>
				w.kind === 'summon' && w.label === 'Palestar Crown'
		)!;

	it('first attacks 20 frames after the E’s hit', () => {
		const r = parse('Anastasya E ~3s');
		const [e] = casts(r, 'judgment');
		expect(cryo(r, e.firstHitAt!).slice(0, 3)).toEqual([0, 20, 140]);
	});

	it('attacks every 2.04s in To the New World, and every 2.00s out of it', () => {
		// The early-Triumph recording: trios 122 or 123 frames apart, then pairs 120
		// or 121 apart. The gap follows from the attack before it.
		const gaps = (r: ParsedRotation) => {
			const t = crown(r).ticks!;
			return t.slice(1).map((x, i) => ({ after: t[i], gap: x - t[i] }));
		};
		const r = parse('Anastasya E Q > Fischl N1 > Anastasya N1');
		const from = casts(r, 'to_the_new_world')[0].firstHitAt!;
		const until = casts(r, 'triumph')[0].time;
		expect(gaps(r).some((g) => g.after >= from && g.after < until)).toBe(true);
		expect(gaps(r).some((g) => g.after >= until)).toBe(true);
		for (const g of gaps(r))
			expect(g.gap, `after ${g.after}`).toBe(g.after >= from && g.after < until ? 122 : 120);
		// With no Burst there is no third hit to wait for.
		expect(new Set(gaps(parse('Anastasya E')).map((g) => g.gap))).toEqual(new Set([120]));
		// What is drawn is what fires: each mark is a Cryo application.
		const crownCryo = cryo(r, 0).filter((t) => crown(r).ticks!.includes(t));
		expect(crownCryo).toEqual(crown(r).ticks);
	});

	it('lasts 20s, or 43.2s with her Burst', () => {
		const [plain, burst] = [parse('Anastasya E'), parse('Anastasya E Q')];
		expect(crown(plain).end - crown(plain).start).toBe(1200);
		expect(crown(burst).end - crown(burst).start).toBe(2592);
	});
});

describe('constellations', () => {
	const buffs = (r: ParsedRotation, stat: string) =>
		r.windows.filter(
			(w): w is Extract<TimelineWindow, { kind: 'buff' }> =>
				w.kind === 'buff' && w.effects.some((e) => e.type === 'buff' && e.stat === stat)
		);

	it('To the New World’s bonus runs from its hit until Triumph', () => {
		const r = parse('Anastasya E Q > Fischl N1 > Anastasya N1');
		const [b] = buffs(r, 'stellarGlimmerReactionBonus');
		expect(b.start).toBe(casts(r, 'to_the_new_world')[0].firstHitAt);
		expect(b.end).toBe(casts(r, 'triumph')[0].time);
	});

	it('C2’s Stellar CRIT DMG comes with Love alone', () => {
		expect(buffs(parse('Anastasya E', 2), 'stellarGlimmerCritDmg').length).toBeGreaterThan(0);
		expect(buffs(parse('Anastasya hE', 2), 'stellarGlimmerCritDmg')).toEqual([]);
	});

	it('C6: Love’s hit on the next swap cuts her Seal once', () => {
		const length = (con: number, n = 'Anastasya E Q > Fischl N1 > Anastasya N1') => {
			const s = seal(parse(n, con));
			return s.end - s.start;
		};
		expect(length(5)).toBe(1186);
		// 1186 less the Crown's cut for one direct Stellar hit, 21.5.
		expect(length(6)).toBe(1165);
		// Spent by the first swap, so a later one has none.
		expect(length(6, 'Anastasya E > Fischl N1 > Anastasya Q > Fischl N1 > Anastasya N1')).toBe(
			1186
		);
	});
});
