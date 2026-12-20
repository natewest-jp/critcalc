/**
 * entrySkills.test.ts — the entry skill (`SkillAbility.entrySkill`), a cast the
 * game makes on its own when its character takes the field and its conditions
 * hold. Record and right answer: docs/rounds/intro-skills-2026-12-20.md.
 *
 * ⚓ The swap is the input (⚓ Nate 2026-12-20): no token makes the cast, so the
 * notation never names it. The fixture is built from Nate's trial measurements
 * of Danica's Will to Protect, because her character file does not exist yet
 * (the kit round adds it): the hit at 41, the Burst cancel at 61, swap at 76,
 * dash at 77, Normal Attack at 84 (the earliest seen), its own 16s cooldown
 * beside Scouring Anchor's 18s, and the Royal Aegis for 25s from the cast's
 * first frame. Will to Cleanse is 50 per partner Electro or Cryo hit while the
 * Storm Anchor is out, up to 100, and the entry skill needs it full.
 *
 * The partners are real: Keqing's skill lands Electro at 25f and Kaeya's Cryo
 * at 28f, and neither leaves a summon whose ticks could also count.
 */

import { describe, it, expect } from 'vitest';
import { parseNotation, type ParsedRotation } from '$lib/utils/notationParser';
import { notationTints } from '$lib/timeline/notationTints';
import type { CharacterData } from '$lib/types/character';
import type { CastEvent, TimelineWindow } from '$lib/utils/rotationEvents';
import type { HumanTiming } from './humanTiming';
import { lintCharacter } from '$lib/utils/characterLint';
import keqingJson from '$lib/data/characters/keqing.json';
import kaeyaJson from '$lib/data/characters/kaeya.json';

const KEQING = keqingJson as unknown as CharacterData;
const KAEYA = kaeyaJson as unknown as CharacterData;

const WILL = 'willToCleanse';
const ENTRY_ID = 'dani__skill__will_to_protect';
const E_ID = 'dani__skill__scouring_anchor';

/** Will to Protect's measured cancels (frames from her first frame on screen). */
const ENTRY_FRAMES = { anim: 84, Q: 61, swap: 76, D: 77, N: 84 };
const HIT_F = 41;

function dani(entryConditions: unknown = { type: 'stacks', key: WILL, min: 100 }): CharacterData {
	return {
		id: 'dani',
		displayName: 'Dani',
		element: 'electro',
		weapon: 'claymore',
		passives: [
			{
				id: 'dani__passive__will',
				name: 'Will to Cleanse',
				abilityType: 'passive',
				effects: [
					{
						type: 'gainStacks',
						target: 'self',
						trigger: {
							type: 'onHit',
							source: 'others',
							filter: { element: ['electro', 'cryo'] }
						},
						conditions: { type: 'state', state: 'duringSummon', source: 'skill' },
						procCooldown: 0.1,
						key: WILL,
						amount: 50,
						max: 100,
						scope: 'rotation'
					}
				]
			}
		],
		constellations: [],
		abilities: [
			{
				id: 'dani__normal__base',
				name: 'Dani Normal',
				abilityType: 'normal',
				input: ['N'],
				hits: [{ name: 'N1', frames: { anim: 60, hit: 30 } }]
			},
			{
				id: E_ID,
				name: 'Scouring Anchor',
				abilityType: 'skill',
				input: ['E'],
				behavior: 'persistent',
				persistentBehavior: 'stationary',
				duration: 25,
				cooldown: 18,
				frames: { anim: 40, swap: 30 },
				application: [],
				summons: [{ label: 'Storm Anchor', duration: 25, mobility: 'stationary', effects: [] }]
			},
			{
				id: ENTRY_ID,
				name: 'Will to Protect',
				abilityType: 'skill',
				input: [],
				behavior: 'instant',
				cooldown: 16,
				frames: ENTRY_FRAMES,
				application: [{ frame: HIT_F }],
				entrySkill: { conditions: entryConditions },
				effects: [
					{
						type: 'consumeStacks',
						target: 'self',
						trigger: { type: 'onCast', ability: 'skill' },
						key: WILL,
						amount: 'all'
					},
					{
						type: 'shield',
						target: 'self',
						trigger: { type: 'onCast', ability: 'skill' },
						duration: 25,
						scaling: 10,
						stat: 'hp',
						label: 'Royal Aegis'
					}
				]
			},
			{
				id: 'dani__burst__base',
				name: 'Dani Burst',
				abilityType: 'burst',
				input: ['Q'],
				behavior: 'instant',
				cooldown: 15,
				energyCost: 60,
				frames: { anim: 90 }
			}
		]
	} as unknown as CharacterData;
}

function parse(
	notation: string,
	opts: { char?: CharacterData; cons?: Record<string, number>; ht?: HumanTiming } = {}
): ParsedRotation {
	const char = opts.char ?? dani();
	const lookup = (n: string) =>
		n === 'Dani' ? char : n === 'Keqing' ? KEQING : n === 'Kaeya' ? KAEYA : null;
	const r = parseNotation(
		notation,
		lookup,
		8,
		opts.cons ?? {},
		undefined,
		[char, KEQING, KAEYA],
		opts.ht
	);
	expect(r.unknownTokens, notation).toEqual([]);
	return r;
}

const casts = (r: ParsedRotation, id?: string): CastEvent[] =>
	r.events.filter(
		(e): e is CastEvent =>
			e.kind === 'cast' && e.characterId === 'dani' && (!id || e.abilityId === id)
	);
const entries = (r: ParsedRotation) => casts(r, ENTRY_ID);
/** Dani's tracks, in order. */
const daniTracks = (r: ParsedRotation) => r.tracks.filter((t) => t.characterId === 'dani');

/** The anchor, then both partners fill Will to 100, then Dani comes back. */
const FILL = 'Dani E > Keqing E > Kaeya E';

describe('the entry skill fires on the swap-in', () => {
	it('the fixture is lint-clean', () => {
		expect(lintCharacter(dani()).filter((d) => d.severity === 'strict')).toEqual([]);
	});

	it('lint D.62: no key presses an entry skill, and its gate is its own', () => {
		const shape = (patch: object) => {
			const c = dani();
			Object.assign(c.abilities.find((a) => a.id === ENTRY_ID)!, patch);
			return lintCharacter(c).filter((d) => d.check === 'entry-skill-shape').length;
		};
		expect(shape({})).toBe(0);
		expect(shape({ input: ['E'] })).toBe(1);
		expect(shape({ conditions: { type: 'stacks', key: WILL, min: 100 } })).toBe(1);
	});

	it('full Will and a ready cooldown: the cast opens her turn, at its first frame', () => {
		const r = parse(`${FILL} > Dani N1`);
		const [entry] = entries(r);
		expect(entry).toBeDefined();
		const turn = daniTracks(r)[1];
		expect(entry.time).toBe(turn.activeStart);
		expect(entry.entry).toBe(true);
		// The hit lands at 41, measured.
		expect(entry.hitsAt).toEqual([entry.time + HIT_F]);
		// The Normal Attack after it waits for its cancel.
		const n1 = r.events.find(
			(e) => e.kind === 'action' && e.characterId === 'dani' && e.time >= entry.time
		);
		expect(n1?.time).toBe(entry.time + ENTRY_FRAMES.N);
	});

	it('a turn with nothing typed still takes the cast, and the swap waits for its cancel', () => {
		const r = parse(`${FILL} > Dani > Keqing E`);
		const [entry] = entries(r);
		expect(entry).toBeDefined();
		expect(daniTracks(r)[1].activeEnd).toBe(entry.time + ENTRY_FRAMES.swap);
	});

	it('the Royal Aegis runs 25s from the cast’s first frame', () => {
		const r = parse(`${FILL} > Dani N1`);
		const [entry] = entries(r);
		const aegis = r.windows.find(
			(w): w is Extract<TimelineWindow, { kind: 'shield' }> =>
				w.kind === 'shield' && w.sourceCastId === entry.id
		);
		expect(aegis).toBeDefined();
		expect(aegis!.start).toBe(entry.time);
		expect(aegis!.end).toBe(entry.time + 25 * 60);
	});

	it('the cast spends Will, so the next swap-in finds it empty', () => {
		const r = parse(`${FILL} > Dani N1 > Keqing N1 > Dani N1`);
		expect(entries(r)).toHaveLength(1);
		expect(entries(r)[0].stackContext?.get(WILL)).toBe(100);
	});

	it('the swap is its source in the notation, and it tints nothing there', () => {
		const notation = `${FILL} > Dani N1`;
		const r = parse(notation);
		const [entry] = entries(r);
		const at = notation.lastIndexOf('Dani');
		expect(entry.src).toEqual({ from: at, to: at + 'Dani'.length });
		expect(notationTints(r).some((t) => t.from === at)).toBe(false);
	});
});

describe('the entry skill holds back', () => {
	it('half-full Will: she simply comes in', () => {
		const r = parse('Dani E > Keqing E > Dani N1');
		expect(entries(r)).toEqual([]);
		const turn = daniTracks(r)[1];
		const n1 = r.events.find((e) => e.kind === 'action' && e.characterId === 'dani');
		expect(n1?.time).toBe(turn.activeStart);
	});

	it('on its own cooldown: she comes in at once, and nothing waits for it', () => {
		// Will fills again inside 16s of the first entry skill, so only the cooldown
		// stands in the way.
		const r = parse(`${FILL} > Dani N1 > Keqing Q > Kaeya E > Dani N1`);
		expect(entries(r)).toHaveLength(1);
		const turn = daniTracks(r)[2];
		const n1 = r.events.filter((e) => e.kind === 'action' && e.characterId === 'dani').at(-1);
		expect(n1?.time).toBe(turn.activeStart);
	});

	it('past its cooldown it fires again', () => {
		const r = parse(`${FILL} > Dani N1 ~15s > Keqing E > Kaeya E > Dani N1`);
		const [first, second] = entries(r);
		expect(second).toBeDefined();
		expect(second.time - first.time).toBeGreaterThanOrEqual(16 * 60);
		expect(second.time).toBe(daniTracks(r)[2].activeStart);
	});

	it('a same-character `>` is the same stay, and does not take the field again', () => {
		const r = parse(`${FILL} > Dani N1 > Dani N1`);
		expect(entries(r)).toHaveLength(1);
	});

	it('a typed E never resolves to the entry skill, and keeps its own clock', () => {
		const r = parse(`${FILL} > Dani E`);
		const [entry] = entries(r);
		const typed = casts(r)
			.filter((c) => c !== entry)
			.at(-1)!;
		expect(typed.abilityId).toBe(E_ID);
		// Scouring Anchor's 18s from the first E is the only wait: the entry skill
		// touches none of it.
		const firstE = casts(r, E_ID)[0];
		expect(typed.time).toBe(Math.max(entry.time + ENTRY_FRAMES.anim, firstE.time + 18 * 60));
	});

	it('a typed E spends no Will', () => {
		// The E's cast fires the skill's onCast effects; the entry skill's spend is
		// hosted on it and is for its casts alone.
		const r = parse('Dani E > Keqing E > Dani E > Kaeya E > Dani N1');
		expect(entries(r)).toHaveLength(1);
	});
});

describe('the rotation’s first character takes the field too', () => {
	it('a condition already true at the start fires at frame 0', () => {
		const char = dani({ type: 'constellation', level: 2 });
		const r = parse('Dani N1', { char, cons: { dani: 2 } });
		expect(entries(r).map((c) => c.time)).toEqual([0]);
		expect(
			parse('Dani N1', { char, cons: { dani: 0 } }).events.some((e) => e.kind === 'cast')
		).toBe(false);
	});
});

describe('human timing', () => {
	const PAD: HumanTiming = { padFrames: 10, fullAnimations: false };
	it('the cast starts as she appears, and the pad stands after it, before the first input', () => {
		const r = parse(`${FILL} > Dani N1`, { ht: PAD });
		const [entry] = entries(r);
		const turn = daniTracks(r)[1];
		expect(entry.time).toBe(turn.activeStart);
		const pads = turn.inputBlocks.filter((b) => b.kind === 'pad');
		expect(pads.map((p) => p.start)).toEqual([entry.time + ENTRY_FRAMES.N]);
	});
});
