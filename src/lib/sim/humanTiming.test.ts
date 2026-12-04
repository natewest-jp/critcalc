/**
 * Human timing (2026-09-14) — the transition rule and its reach into the parse.
 *
 * ⚓ Nate-approved promotion. The rule is the whole feature: a stored input
 * costs nothing, everything else costs the pad. The parse-level half pins where
 * pads may land, that "off" is really off, and that the default parse is
 * byte-identical with the feature absent — the last is what protects every
 * other reader of the timeline from this one.
 */
import { describe, expect, it } from 'vitest';
import type { CharacterData } from '$lib/types/character';
import { parseNotation } from '$lib/utils/notationParser';
import { FULL_ANIMATION_KEY } from '$lib/utils/frames';
import {
	cancelKeyFor,
	fromHumanTimingMode,
	HUMAN_TIMING_PREVIEW_NOTATION,
	humanTimingOf,
	addsHumanTiming,
	isBufferedTransition,
	padFramesAfter,
	type HumanTiming
} from './humanTiming';

const modules = import.meta.glob('../data/characters/*.json', { eager: true });
const all: CharacterData[] = Object.values(modules).map(
	(m) => (m as { default: CharacterData }).default
);
const lookup = (name: string) =>
	all.find(
		(c) => c.displayName.toLowerCase() === name.toLowerCase() || c.id === name.toLowerCase()
	) ?? null;

const PAD: HumanTiming = { padFrames: 10, fullAnimations: false };
const ANIM: HumanTiming = { padFrames: 0, fullAnimations: true };

const parse = (notation: string, ht: HumanTiming | null | undefined) =>
	parseNotation(notation, lookup, 9, undefined, undefined, undefined, ht);

/** The pad blocks of a parse as `[trackIndex, start, after]`, in order. */
const pads = (notation: string, ht: HumanTiming) =>
	parse(notation, ht).tracks.flatMap((t, i) =>
		t.inputBlocks.filter((b) => b.kind === 'pad').map((b) => [i, b.start, b.padAfter] as const)
	);

describe('the transition rule', () => {
	it('a swing stores the next swing — and only the next swing', () => {
		expect(isBufferedTransition('normal', 'N', false)).toBe(true);
		expect(isBufferedTransition('charged', 'N', false)).toBe(true);
		expect(isBufferedTransition('normal', 'C', false)).toBe(true);
		for (const next of ['E', 'Q', 'D', 'J', 'P', 'swap'] as const) {
			expect(isBufferedTransition('normal', next, false)).toBe(false);
		}
	});
	it("a bow's charged attack is its aimed shot, which cannot be buffered", () => {
		expect(isBufferedTransition('normal', 'C', true)).toBe(false);
		expect(isBufferedTransition('normal', 'N', true)).toBe(true);
	});
	it('a character that stores nothing after a charged attack pads the next swing', () => {
		// ⚓ Lohen (KQM quick guide: "you cannot buffer inputs after a Charged
		// Attack"). ⚠️ Per character, not a rule — Raiden's guide says her CA
		// combos buffer — so the default stays and the exception is data.
		expect(isBufferedTransition('charged', 'N', false, false)).toBe(false);
		expect(isBufferedTransition('charged', 'C', false, false)).toBe(false);
		expect(isBufferedTransition('normal', 'C', false, false)).toBe(true);
		expect(padFramesAfter(PAD, 'charged', 'N', false, false)).toBe(10);
	});
	it('nothing but a swing stores anything', () => {
		for (const prev of ['skill', 'burst', 'plunge', 'dash', 'jump', 'swap'] as const) {
			expect(isBufferedTransition(prev, 'N', false)).toBe(false);
		}
	});
	it('the pad and the full animation ride the same set', () => {
		expect(padFramesAfter(PAD, 'normal', 'N', false)).toBe(0);
		expect(padFramesAfter(PAD, 'normal', 'E', false)).toBe(10);
		expect(cancelKeyFor(ANIM, 'normal', 'N', false)).toBe('N');
		expect(cancelKeyFor(ANIM, 'normal', 'E', false)).toBe(FULL_ANIMATION_KEY);
		expect(cancelKeyFor(PAD, 'normal', 'E', false)).toBe('E');
	});
	it('null is frame-perfect', () => {
		expect(padFramesAfter(null, 'skill', 'N', false)).toBe(0);
		expect(cancelKeyFor(null, 'skill', 'N', false)).toBe('N');
	});
});

describe('where a pad may land', () => {
	it('never inside a normal-attack string, nor between two strings', () => {
		expect(pads('Xiangling N5 N5', PAD)).toEqual([]);
	});
	it('not before a charged attack — unless the character is a bow', () => {
		expect(pads('Xiangling N1 C', PAD)).toEqual([]);
		expect(pads('Fischl N1 A', PAD)).toEqual([[0, expect.any(Number), 'normal']]);
	});
	it('after a charged attack only for a character that cannot buffer there', () => {
		expect(pads('Xiangling N1 C N1', PAD)).toEqual([]);
		expect(pads('Lohen N1 C N1', PAD)).toEqual([[0, expect.any(Number), 'charged']]);
	});
	it('after a skill, and at the head of every turn but the first', () => {
		const p = pads('Xiangling E > Bennett E', PAD);
		// Bennett's E is the rotation's last action: nothing follows, so no pad.
		expect(p.map(([track, , after]) => [track, after])).toEqual([
			[0, 'skill'],
			[1, 'swap']
		]);
	});
	it('never before a typed wait, never after the last action', () => {
		// E is followed by a wait (the player is already waiting) and Q by nothing.
		expect(pads('Bennett E ~1s Q', PAD)).toEqual([]);
		// Without the wait the E pads (Q follows); the Q still does not.
		expect(pads('Bennett E Q', PAD).map(([, , a]) => a)).toEqual(['skill']);
	});
	it('in front of the input after a WALK — the game stores nothing across one', () => {
		// ↻ 2026-10-18: `W` is read. The swing before it runs to its animation
		// (Bennett's N1, 33f), and the input after the walk is unbuffered, so ONE
		// pad stands between them. ⛔ Seeded negative: the inert W padded nothing.
		expect(pads('Bennett N1 W N1', PAD)).toEqual([[0, 33, 'normal']]);
		expect(pads('Bennett N1 N1', PAD)).toEqual([]);
		const r = parse('Bennett N1 W N1', PAD);
		const swings = r.events.filter((e) => e.kind === 'action');
		expect(swings[1].time).toBe(33 + 10 + 1);
	});
	it('not for a walk nothing follows, nor one followed by a wait', () => {
		expect(pads('Bennett N1 W', PAD)).toEqual([]);
		expect(pads('Bennett N1 W ~1s N1', PAD)).toEqual([]);
	});
	it('a walk into a swap adds no pad of its own', () => {
		// The same two pads as without the walk (the swing's, the incoming
		// character's); only the swing's moves, to the end of its animation.
		const walked = pads('Bennett N1 W > Xiangling E', PAD);
		const bare = pads('Bennett N1 > Xiangling E', PAD);
		expect(walked.map(([t, , a]) => [t, a])).toEqual(bare.map(([t, , a]) => [t, a]));
		expect(walked[0]).toEqual([0, 33, 'normal']);
		expect(bare[0]).toEqual([0, 13, 'normal']);
	});
	it('a walk under Human timing OFF costs nothing extra', () => {
		const off = parse('Bennett N1 W N1', { padFrames: 0, fullAnimations: false });
		expect(JSON.stringify(off)).toBe(JSON.stringify(parse('Bennett N1 W N1', null)));
	});
	it('moves everything after it by exactly its length', () => {
		const base = parse('Xiangling E N3 Q', null);
		const padded = parse('Xiangling E N3 Q', PAD);
		// E · pad · N3 · pad · Q · (no pad: last action) → +20 frames
		expect(padded.totalDuration).toBe(base.totalDuration + 20);
	});
});

describe('the default is untouched', () => {
	const NOTATION = 'Xiangling E N3 Q > Fischl E N2 A Q > Bennett E Q ~1s N1 D';
	it('an "off" object is off: no pads, no time', () => {
		const off = parse(NOTATION, { padFrames: 0, fullAnimations: false });
		const base = parse(NOTATION, null);
		expect(off.totalDuration).toBe(base.totalDuration);
		expect(off.tracks.flatMap((t) => t.inputBlocks).some((b) => b.kind === 'pad')).toBe(false);
	});
	it('omitted and null parse byte-identically', () => {
		expect(JSON.stringify(parse(NOTATION, undefined))).toBe(JSON.stringify(parse(NOTATION, null)));
	});
	it('full animations never lengthen a buffered swing', () => {
		const base = parse('Xiangling N5', null);
		const anim = parse('Xiangling N5', ANIM);
		// the string's four buffered swings keep their slice; only the LAST swing
		// (its next is the rotation's end, resolved as 'swap') grows
		const width = (r: typeof base) => r.tracks[0].inputBlocks[0].duration;
		expect(width(anim)).toBeGreaterThanOrEqual(width(base));
		const baseEvents = base.events.filter((e) => e.kind === 'action');
		const animEvents = anim.events.filter((e) => e.kind === 'action');
		for (let i = 0; i < baseEvents.length - 1; i++) {
			expect(animEvents[i].time).toBe(baseEvents[i].time);
		}
	});
});

describe('the hand and the two values (2026-12-04)', () => {
	it('the hand off is frame-perfect, whatever the values say', () => {
		expect(
			humanTimingOf({
				humanTiming: false,
				humanTimingPadFrames: 10,
				humanTimingFullAnimations: true
			})
		).toBeNull();
		expect(
			humanTimingOf({ humanTiming: true, humanTimingPadFrames: 0, humanTimingFullAnimations: true })
		).toEqual({ padFrames: 0, fullAnimations: true });
	});

	it('a delay of 0 with Full animations off adds nothing, so it is frame-perfect', () => {
		const nothing = { humanTimingPadFrames: 0, humanTimingFullAnimations: false };
		expect(addsHumanTiming(nothing)).toBe(false);
		expect(humanTimingOf({ humanTiming: true, ...nothing })).toBeNull();
		expect(addsHumanTiming({ humanTimingPadFrames: 1, humanTimingFullAnimations: false })).toBe(
			true
		);
		expect(addsHumanTiming({ humanTimingPadFrames: 0, humanTimingFullAnimations: true })).toBe(
			true
		);
	});

	it('reads the retired three-way mode into the two switches', () => {
		expect(fromHumanTimingMode('padding', 12)).toEqual({
			humanTimingPadFrames: 12,
			humanTimingFullAnimations: false
		});
		expect(fromHumanTimingMode('animations', 12)).toEqual({
			humanTimingPadFrames: 0,
			humanTimingFullAnimations: true
		});
		expect(fromHumanTimingMode('both', 12)).toEqual({
			humanTimingPadFrames: 12,
			humanTimingFullAnimations: true
		});
		expect(fromHumanTimingMode('faster', 12)).toBeNull();
	});
});

describe('the Settings preview rotation', () => {
	const blocks = (ht: HumanTiming | null) =>
		parse(HUMAN_TIMING_PREVIEW_NOTATION, ht).tracks[0].inputBlocks;

	it('pads only after the charged attack and the skill: N2 and N into C are buffered', () => {
		expect(
			blocks(PAD)
				.filter((b) => b.kind === 'pad')
				.map((b) => b.padAfter)
		).toEqual(['charged', 'skill']);
	});

	it('full animations lengthen the charged attack and the skill, not the normals', () => {
		const len = (ht: HumanTiming | null) =>
			Object.fromEntries(blocks(ht).map((b) => [b.parts.join(''), b.duration]));
		const cut = len(null);
		const full = len(ANIM);
		expect(full.N2).toBe(cut.N2);
		expect(full.C).toBeGreaterThan(cut.C);
		expect(full.E).toBeGreaterThan(cut.E);
	});
});

describe('a chain into its next stage (2026-12-03)', () => {
	const BOTH: HumanTiming = { padFrames: 10, fullAnimations: true };
	const castTimes = (notation: string, ht: HumanTiming | null) =>
		parse(notation, ht)
			.events.filter((e) => e.kind === 'cast')
			.map((e) => e.time);

	it("Linnea's taps are stored: Human timing leaves the five presses where they were", () => {
		// ⚓ Nate: a tap is never dropped, however fast. At the whole 44f animation
		// plus the delay, the game's 36f window would break the chain.
		expect(castTimes('Linnea E E E E E', BOTH)).toEqual(castTimes('Linnea E E E E E', null));
	});

	it("Xianyun's leaps are stored too: no delay and no full animation between them", () => {
		expect(castTimes('Xianyun E E E', BOTH)).toEqual(castTimes('Xianyun E E E', null));
	});

	it("Diluc's presses keep the delay but drop the full animation between stages", () => {
		const fast = castTimes('Diluc E E E', null);
		const human = castTimes('Diluc E E E', BOTH);
		expect(human[1] - human[0]).toBe(fast[1] - fast[0] + 10);
		expect(human[2] - human[1]).toBe(fast[2] - fast[1] + 10);
	});

	it("the chain's last stage is an ordinary cast: Full animations reaches what follows it", () => {
		const fast = castTimes('Linnea E E E E E Q', null);
		const human = castTimes('Linnea E E E E E Q', BOTH);
		expect(human[5] - human[4]).toBeGreaterThan(fast[5] - fast[4]);
	});
});
