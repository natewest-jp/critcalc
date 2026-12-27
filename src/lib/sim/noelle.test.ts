/**
 * src/lib/sim/noelle.test.ts
 *
 * Noelle's kit, end to end over the shipped data, in frames. The timings are
 * gcsim's (`internal/characters/noelle/`), except C6: gcsim adds a flat
 * extension and never asks who is on field, and the game does.
 */
import { describe, it, expect } from 'vitest';
import type { CharacterData } from '$lib/types/character';
import { parseNotation, type ParsedRotation } from '$lib/utils/notationParser';

const modules = import.meta.glob('../data/characters/*.json', { eager: true });
const byName = new Map(
	Object.values(modules).map((m) => {
		const c = (m as { default: CharacterData }).default;
		return [c.displayName, c] as const;
	})
);
const parse = (notation: string, cons = 0): ParsedRotation =>
	parseNotation(notation, (n) => byName.get(n) ?? null, 8, { noelle: cons }, {}, undefined);

const acts = (r: ParsedRotation) =>
	r.events.flatMap((e) => (e.kind === 'action' && e.characterId === 'noelle' ? [e] : []));
const geoApps = (r: ParsedRotation) =>
	r.applications.filter((a) => a.characterId === 'noelle' && a.element === 'geo');
const stance = (r: ParsedRotation) =>
	r.windows.filter((w) => w.kind === 'state' && w.name === 'inStance');
const atkBuff = (r: ParsedRotation) =>
	r.windows.flatMap((w) =>
		w.kind === 'buff' && w.effects.some((e) => e.type === 'buff' && e.stat === 'atk') ? [w] : []
	);
const casts = (r: ParsedRotation, ability: 'skill' | 'burst') =>
	r.events.flatMap((e) =>
		e.kind === 'cast' && e.characterId === 'noelle' && e.ability === ability ? [e] : []
	);

const BURST_F = 980;
const EXTENDED_F = 1580;

describe('Sweeping Time', () => {
	it('turns every Normal, Charged and Plunging hit to Geo, with no ICD', () => {
		const r = parse('Noelle Q N4 C2F P');
		expect(acts(r).map((a) => a.element)).toEqual(Array(8).fill('geo'));
		// The Burst's own hits share one counter (24f applies, 65f doesn't);
		// after it, all eight apply.
		expect(geoApps(r)).toHaveLength(1 + 8);
	});

	it('leaves them Physical outside it', () => {
		const r = parse('Noelle N4 C2F');
		expect(acts(r).every((a) => a.element === undefined)).toBe(true);
		expect(geoApps(r)).toHaveLength(0);
	});

	it('crystallizes what a teammate applied', () => {
		const r = parse('Xiangling E > Noelle Q N2');
		expect(r.events.some((e) => e.kind === 'reaction' && e.reaction === 'pyroCrystallize')).toBe(
			true
		);
	});

	it('carries on off field, and the string that outlives it ends Physical', () => {
		const back = parse('Noelle Q > Xiangling ~5s > Noelle N1');
		expect(acts(back)[0].element).toBe('geo');
		const late = acts(parse('Noelle Q ~13s N4'));
		const lands = [27, 24, 19, 41];
		const inside = late.filter((a) => a.time + lands[a.comboIndex!] < BURST_F);
		const after = late.filter((a) => a.time + lands[a.comboIndex!] >= BURST_F);
		expect(inside.length).toBeGreaterThan(0);
		expect(after.length).toBeGreaterThan(0);
		expect(inside.every((a) => a.element === 'geo')).toBe(true);
		expect(after.every((a) => a.element === undefined)).toBe(true);
	});

	it('is not replaced by a teammate’s infusion', () => {
		const r = parse('Noelle Q > Chongyun E > Noelle N1');
		expect(acts(r)[0].element).toBe('geo');
	});

	it('raises ATK by 72% of DEF, 122% at C6, for as long as it lasts', () => {
		for (const [cons, ratio] of [
			[0, 72],
			[6, 122]
		]) {
			const [w, ...rest] = atkBuff(parse('Noelle Q N4', cons));
			expect(rest).toHaveLength(0);
			expect(w.effects).toHaveLength(1);
			expect(w.effects[0]).toMatchObject({ value: { stat: 'def', ratio } });
			expect(w.end - w.start).toBe(BURST_F);
		}
	});
});

describe('Must Be Spotless (C6), off field when the Burst would expire', () => {
	const span = (r: ParsedRotation) => stance(r).map((w) => w.end - w.start);

	it('off field: the full 10s, for the infusion and the ATK bonus alike', () => {
		const r = parse('Noelle Q > Xiangling ~18s > Noelle N1', 6);
		expect(span(r)).toEqual([EXTENDED_F]);
		expect(atkBuff(r).map((w) => w.end - w.start)).toEqual([EXTENDED_F]);
		expect(casts(r, 'burst')[0].uptime).toBe(EXTENDED_F);
		expect(acts(r)[0].time).toBeGreaterThan(BURST_F);
		expect(acts(r)[0].element).toBe('geo');
	});

	it('on field: it expires', () => {
		const r = parse('Noelle Q ~18s N1', 6);
		expect(span(r)).toEqual([BURST_F]);
		expect(acts(r)[0].element).toBeUndefined();
	});

	it('back on field before it would expire: it expires', () => {
		const r = parse('Noelle Q > Xiangling ~5s > Noelle ~12s N1', 6);
		expect(span(r)).toEqual([BURST_F]);
		expect(acts(r)[0].element).toBeUndefined();
	});

	it('extends once: 10s, not 10s again', () => {
		const r = parse('Noelle Q > Xiangling ~30s > Noelle N1', 6);
		expect(span(r)).toEqual([EXTENDED_F]);
		expect(acts(r)[0].element).toBeUndefined();
	});

	it('below C6 nothing extends', () => {
		expect(span(parse('Noelle Q > Xiangling ~18s > Noelle N1', 5))).toEqual([BURST_F]);
	});
});

describe('the spinning Charged Attack', () => {
	/** Where each action ends, from the first one's start. */
	const ends = (r: ParsedRotation) => {
		const a = acts(r).filter((e) => e.action === 'charged');
		return a.map((e) => e.time + e.duration - a[0].time);
	};

	it('pays the windup once, then a spin hit every 23f', () => {
		expect(ends(parse('Noelle C3 D'))).toEqual([79, 102, 125]);
		expect(ends(parse('Noelle C C C D'))).toEqual([79, 102, 125]);
	});

	it('finishes by itself before a Normal, Skill or Burst, as gcsim does', () => {
		expect(ends(parse('Noelle C N1'))).toEqual([79, 198]);
		expect(ends(parse('Noelle C E'))).toEqual([79, 155]);
		expect(ends(parse('Noelle CF Q'))).toEqual([79, 155]);
	});

	it('takes a bare finisher from standing', () => {
		expect(ends(parse('Noelle F E'))).toEqual([119]);
	});

	it('winds up faster out of N3 and a dash', () => {
		expect(ends(parse('Noelle N3 C D'))).toEqual([68]);
		expect(ends(parse('Noelle N2 C D'))).toEqual([79]);
		expect(ends(parse('Noelle D C D'))).toEqual([67]);
	});

	it('is Geo by where each hit lands, not where it was pressed', () => {
		const spins = acts(parse('Noelle Q ~14s C3 D')).filter((a) => a.action === 'charged');
		expect(spins[0].time).toBeLessThan(BURST_F);
		expect(spins[0].time + spins[0].duration).toBeGreaterThan(BURST_F);
		expect(spins.map((a) => a.element)).toEqual([undefined, undefined, undefined]);
	});

	it('spins for 5s at most, then finishes', () => {
		const charged = acts(parse('Noelle C9 C9 D')).filter((a) => a.action === 'charged');
		const first = charged.slice(0, 12);
		// Eleven spins (the last pressed at 286f), then the forced finisher.
		expect(first[10].time + first[10].duration - first[0].time).toBe(309);
		expect(first[11].duration).toBeGreaterThanOrEqual(39);
	});
});

describe('Nice and Clean', () => {
	const cd = (notation: string) => {
		const e = casts(parse(notation), 'skill')[0];
		return e.readyAt! - e.time;
	};
	const FULL = 24 * 60 + 6;

	it('takes 1s off Breastplate per four hits, spins included', () => {
		expect(cd('Noelle E N3')).toBe(FULL);
		expect(cd('Noelle E N4')).toBe(FULL - 60);
		expect(cd('Noelle E N4 N4')).toBe(FULL - 120);
		expect(cd('Noelle E C4 D')).toBe(FULL - 60);
	});

	it('counts from the cast, so hits before it don’t carry over', () => {
		expect(cd('Noelle N3 E N1')).toBe(FULL);
	});
});

describe('To Be Cleaned (C4)', () => {
	it('lands 2U of Geo when the shield ends, off field too', () => {
		const at = (cons: number) =>
			geoApps(parse('Noelle E > Xiangling ~15s', cons)).filter((a) => a.time >= 720);
		expect(at(3)).toHaveLength(0);
		expect(at(4).map((a) => [a.time, a.units])).toEqual([[720, 2]]);
	});
});
