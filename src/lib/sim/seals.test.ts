/**
 * seals.test.ts — Anastasya's Seals (`SealSpec`). Record and right answers:
 * docs/rounds/intro-skills-2026-12-20.md (the recordings) and
 * docs/rounds/party-seal-2026-12-23.md (the model).
 *
 * The first block replays Nate's recorded runs into the clock: when each hit or
 * attack came, and when the ice cracked. The second drives a stand-in character
 * through the notation, because her character file does not exist yet.
 */

import { describe, it, expect } from 'vitest';
import { parseNotation, type ParsedRotation } from '$lib/utils/notationParser';
import type { CharacterData } from '$lib/types/character';
import type { SealSpec } from '$lib/types/ability';
import type { CastEvent, TimelineWindow } from '$lib/utils/rotationEvents';
import { lintCharacter } from '$lib/utils/characterLint';
import { Band, createClock } from './clock';
import { attackCutOf, cutSeal, startSeal } from './seals';
import { deriveCharacterCapabilities } from '$lib/capabilities/deriveCapabilities';
import { computeSealSubrows } from '$lib/timeline/sealRows';
import { projectCharReceivedBuffRows } from '$lib/timeline/charReceivedBuffRows';
import odetteJson from '$lib/data/characters/odette.json';
import fischlJson from '$lib/data/characters/fischl.json';

const ODETTE = odetteJson as unknown as CharacterData;
const FISCHL = fischlJson as unknown as CharacterData;

const LOVE: Extract<SealSpec, { sealed: 'self' }> = {
	sealed: 'self',
	fillsIn: 1186,
	cracksAt: [296.5, 889.5],
	startsIn: 'toTheNewWorld',
	stellarCuts: { own: 21.5, teammate: 25 },
	releases: { state: 'triumphReady', until: 1560 }
};
const HONOR: Extract<SealSpec, { sealed: 'teammates' }> = {
	sealed: 'teammates',
	fillsIn: 1422,
	cracksAt: [355.5, 1066.5],
	attackCuts: [
		{ cut: 119.5 },
		{ cut: 242.5 },
		{ cut: 232.5 },
		{ cut: 354 },
		{ cut: 317, after: 39 }
	],
	pauses: 'blessingOfHonor',
	releases: { state: 'doomReady', until: 834 }
};

/** Replays cuts at their recorded frames; the cracks, the shatter last. */
function replay(spec: SealSpec, cuts: { at: number; by: number; onceCracked?: true }[]): number[] {
	const clock = createClock();
	const run = startSeal(clock, {
		spec,
		holderId: 'x',
		castId: 0,
		anchor: 0,
		givenUpAt: spec.sealed === 'self' ? 1230 : 834,
		onEnd: () => {}
	});
	for (const c of cuts)
		clock.schedule(c.at, Band.LAND, () => {
			if (!c.onceCracked || run.cracks.length > 0) cutSeal(clock, run, c.by);
		});
	clock.drain();
	return run.shattered ? [...run.cracks, run.end!] : run.cracks;
}

/** Every value within the model's measured error, 9 frames. */
function near(got: number[], seen: number[]): void {
	expect(got).toHaveLength(seen.length);
	got.forEach((g, i) =>
		expect(Math.abs(g - seen[i]), `${got} against ${seen}`).toBeLessThanOrEqual(9)
	);
}

const crown = (trios: number[]) =>
	trios.flatMap((t) => [
		{ at: t + 6, by: 21.5 },
		{ at: t + 20, by: 21.5 }
	]);
const attacks = (starts: [n: number, at: number][]) =>
	starts.map(([n, at]) => {
		const c = HONOR.attackCuts[n - 1];
		return { at: at + (c.after ?? 0), by: c.cut };
	});

describe('the clock against the recordings', () => {
	it('Love, run E: nothing hits', () => near(replay(LOVE, []), [297, 890, 1186]));

	it('Love, runs F and G: the Crown’s two Stellar hits cut it', () => {
		near(replay(LOVE, crown([46, 168, 291, 413, 535, 658, 780])), [210, 663, 881]);
		near(replay(LOVE, crown([62, 184, 307, 429, 551, 674, 796])), [210, 672, 881]);
	});

	it('Love, run H: Odette’s direct Stellar hits cut it once it has cracked', () => {
		const odette = [557, 603, 713, 839].map((at) => ({ at, by: 25, onceCracked: true as const }));
		near(
			replay(LOVE, [
				{ at: 11, by: 21.5 },
				...crown([113, 236, 359, 481, 604, 726, 848]),
				...odette
			]),
			[231, 622, 831]
		);
	});

	it('Honor: each Normal Attack cuts by its place in the string', () => {
		const n1s = [32, 77, 123, 170, 217, 263, 312, 360, 412];
		near(replay(HONOR, attacks(n1s.map((at) => [1, at]))), [116, 313, 413]);
		// N1 to N3, and N1 to N5, each then a walk; and the first run's spaced N4.
		near(
			replay(
				HONOR,
				attacks([
					[1, 53],
					[2, 75],
					[3, 109],
					[1, 162],
					[2, 183],
					[3, 213]
				])
			),
			[75, 183, 229]
		);
		near(
			replay(
				HONOR,
				attacks([
					[1, 325],
					[2, 369],
					[3, 430],
					[4, 479]
				])
			),
			[327, 481, 484]
		);
	});

	it('Honor: N5 fills it, 39 frames in, wherever the string starts', () => {
		// The N1 to N5 and walk run: the shatter at 205, 39 after N5's start.
		const run: [number, number][] = [
			[1, 35],
			[2, 60],
			[3, 87],
			[4, 124],
			[5, 166]
		];
		near(replay(HONOR, attacks(run)), [60, 124, 205]);
	});

	it('Honor with no attacks: the 14s run out, and nothing shatters', () => {
		const clock = createClock();
		let ended: boolean | undefined;
		const run = startSeal(clock, {
			spec: HONOR,
			holderId: 'x',
			castId: 0,
			anchor: 0,
			givenUpAt: 834,
			onEnd: (r) => (ended = r.shattered)
		});
		clock.drain();
		expect(run.end).toBe(834);
		expect(ended).toBe(false);
	});

	it('an N5 cut off before its share arrives adds nothing', () => {
		expect(attackCutOf(HONOR, 4, 38)).toBeNull();
		expect(attackCutOf(HONOR, 4, 39)).toEqual({ cut: 317, after: 39 });
		expect(attackCutOf(HONOR, 0, 6)).toEqual({ cut: 119.5, after: 0 });
	});
});

// ── The stand-in, through the notation ──────────────────────────────────────

const honorOpen = { type: 'state', state: 'blessingOfHonor' };
const doom = (index: number, window?: number) => ({
	type: 'all',
	conditions: [
		{ type: 'state', state: 'doomReady' },
		{ type: 'chainStage', ability: 'skill', index, ...(window ? { window } : {}) }
	]
});

/** Honor's counts. Love's string is not counted yet, so the stand-in borrows them. */
const HITS = [
	{ name: 'N1', frames: { anim: 28, hit: 6, N: 15, E: 6, Q: 6, swap: 6 } },
	{ name: 'N2', frames: { anim: 38, hit: 17, N: 27, E: 17, Q: 17, swap: 17 } },
	{ name: 'N3', frames: { anim: 38, hit: 17, N: 31, E: 17, Q: 17, swap: 17 } },
	{ name: 'N4', frames: { anim: 61, hit: 33, N: 42, E: 33, Q: 33, swap: 33 } },
	{ name: 'N5', frames: { anim: 77, hit: 48, N: 71, E: 48, Q: 48, swap: 48 } }
];

function ana(): CharacterData {
	return {
		id: 'ana',
		displayName: 'Ana',
		element: 'cryo',
		weapon: 'bow',
		passives: [],
		constellations: [],
		abilities: [
			{
				id: 'ana__normal__base',
				name: 'Ana Normal',
				abilityType: 'normal',
				input: ['N'],
				hits: HITS
			},
			{
				id: 'ana__normal__honor',
				name: 'Blessed Spear',
				abilityType: 'normal',
				input: ['N'],
				conditions: honorOpen,
				infusion: 'cryo',
				projectile: { normal: false },
				hits: HITS
			},
			{
				id: 'ana__skill__crown',
				name: 'Crown',
				abilityType: 'skill',
				input: ['E'],
				behavior: 'instant',
				cooldown: 15,
				frames: { anim: 40, Q: 36, swap: 38 },
				application: [{ frame: 16, element: 'cryo' }],
				opensTransientState: {
					state: 'blessingOfLove',
					duration: 20,
					atFirstHit: true,
					consumes: ['blessingOfHonor']
				},
				summons: [
					{
						label: 'Crown',
						duration: 20,
						spawnsAt: 16,
						durationExtensions: [
							{
								trigger: { type: 'onCast', ability: 'burst' },
								delta: 23.2,
								conditions: { type: 'state', state: 'blessingOfLove' }
							}
						],
						effects: [
							{
								type: 'damage',
								target: 'enemy',
								trigger: {
									type: 'summonTick',
									interval: 2.04,
									directStellar: [
										{ frame: 6, inRadiance: true },
										{ frame: 20, inRadiance: true, ownerIn: 'toTheNewWorld' }
									]
								},
								scaling: 50,
								stat: 'atk',
								element: 'cryo'
							}
						]
					}
				],
				variants: [
					{
						label: 'Hold',
						input: ['hE'],
						frames: { anim: 53, Q: 51, swap: 53 },
						application: [{ frame: 44, element: 'cryo' }],
						summons: [],
						activeDuration: 0,
						summonActivatesAt: 0,
						opensTransientState: {
							state: 'blessingOfHonor',
							duration: 15,
							atFirstHit: true,
							terminatesOnSwap: true,
							consumes: ['blessingOfLove']
						}
					}
				]
			},
			{
				id: 'ana__skill__doom1',
				name: 'Doom 1',
				abilityType: 'skill',
				input: ['E'],
				behavior: 'instant',
				cooldown: 0,
				conditions: doom(0, 14),
				frames: { anim: 44, E: 39, N: 44, swap: 41 },
				application: [2, 8, 14, 20, 26].map((frame) => ({ frame, element: 'cryo' }))
			},
			{
				id: 'ana__skill__doom2',
				name: 'Doom 2',
				abilityType: 'skill',
				input: ['E'],
				behavior: 'instant',
				cooldown: 0,
				conditions: doom(1, 14),
				frames: { anim: 111, E: 45, N: 53, swap: 47 },
				application: [{ frame: 24 }]
			},
			{
				id: 'ana__skill__doom3',
				name: 'Doom 3',
				abilityType: 'skill',
				input: ['E'],
				behavior: 'instant',
				cooldown: 0,
				conditions: doom(2),
				consumesState: 'doomReady',
				endsSealPause: true,
				frames: { anim: 109, N: 106, swap: 103 },
				application: [{ frame: 76 }]
			},
			{
				id: 'ana__skill__triumph',
				name: 'Triumph',
				abilityType: 'skill',
				input: [],
				behavior: 'instant',
				cooldown: 0,
				frames: { anim: 65, N: 28, E: 28, Q: 26, D: 27, J: 27, swap: 65 },
				application: [{ frame: 24, element: 'cryo' }],
				entrySkill: { conditions: { type: 'state', state: 'triumphReady' } },
				consumesState: ['triumphReady', 'toTheNewWorld']
			},
			{
				id: 'ana__burst__love',
				name: 'To the New World',
				abilityType: 'burst',
				input: ['Q'],
				behavior: 'instant',
				cooldown: 18,
				energyCost: 60,
				frames: { anim: 111 },
				application: [{ frame: 102, element: 'cryo' }],
				opensTransientState: { state: 'toTheNewWorld', duration: 20.7, atFirstHit: true },
				seal: LOVE
			},
			{
				id: 'ana__burst__honor',
				name: 'The Endless Night Shall Pass',
				abilityType: 'burst',
				input: ['Q'],
				behavior: 'instant',
				cooldown: 18,
				energyCost: 60,
				conditions: honorOpen,
				frames: { anim: 112 },
				application: [{ frame: 109, element: 'cryo' }],
				seal: HONOR
			}
		]
	} as unknown as CharacterData;
}

function parse(notation: string): ParsedRotation {
	const char = ana();
	const lookup = (n: string) =>
		n === 'Ana' ? char : n === 'Odette' ? ODETTE : n === 'Fischl' ? FISCHL : null;
	const r = parseNotation(notation, lookup, 8, {}, undefined, [char, ODETTE, FISCHL]);
	expect(r.unknownTokens, notation).toEqual([]);
	return r;
}

type SealWindow = Extract<TimelineWindow, { kind: 'seal' }>;
const seals = (r: ParsedRotation) => r.windows.filter((w): w is SealWindow => w.kind === 'seal');
const casts = (r: ParsedRotation, id: string) =>
	r.events.filter((e): e is CastEvent => e.kind === 'cast' && e.abilityId === id);
const state = (r: ParsedRotation, name: string) =>
	r.windows.filter((w) => w.kind === 'state' && w.name === name);
const tracks = (r: ParsedRotation, id: string) => r.tracks.filter((t) => t.characterId === id);

describe('Honor: her teammates are sealed', () => {
	it('the fixture is lint-clean', () => {
		expect(lintCharacter(ana()).filter((d) => d.severity === 'strict')).toEqual([]);
	});

	it('lint D.63: the Seal’s shape', () => {
		const strict = (patch: (c: CharacterData) => void) => {
			const c = structuredClone(ana());
			patch(c);
			return lintCharacter(c).filter((d) => d.check === 'seal-shape').length;
		};
		const seal = (c: CharacterData, id: string) =>
			(c.abilities.find((a) => a.id === id) as unknown as { seal: SealSpec }).seal;
		expect(strict(() => {})).toBe(0);
		expect(strict((c) => (seal(c, 'ana__burst__love').cracksAt = [900, 300]))).toBe(1);
		expect(strict((c) => (seal(c, 'ana__burst__honor').releases.until = 0))).toBe(1);
		// The pause goes, and Doom's stage 3 has nothing to end.
		expect(strict((c) => delete (seal(c, 'ana__burst__honor') as { pauses?: string }).pauses)).toBe(
			1
		);
	});

	it('the string shatters it, and E E E waits for Doom', () => {
		const r = parse('Ana hE Q N5 E E E');
		const [seal] = seals(r);
		const hit = casts(r, 'ana__burst__honor')[0].firstHitAt!;
		expect(seal).toMatchObject({ sealed: 'teammates', start: hit, shattered: true });
		// N1 starts 3 frames after the hit, and the rest at their next-N cancels.
		expect(seal.cracks.map((c) => c - hit)).toEqual([18, 118]);
		// On N5, as its share arrives: every run Nate mashed shattered there.
		expect(seal.end - hit).toBe(157);
		const [d1] = casts(r, 'ana__skill__doom1');
		const [d2] = casts(r, 'ana__skill__doom2');
		const [d3] = casts(r, 'ana__skill__doom3');
		// Nothing cancels N5 before 48, and the ice goes 39 into it.
		expect(d1.time).toBe(seal.end + 9);
		expect(d2.time).toBe(d1.time + 39);
		expect(d3.time).toBe(d2.time + 45);
	});

	it('Doom stage 3’s hit starts the Blessing’s clock again', () => {
		const r = parse('Ana hE Q N5 E E E');
		const [bless] = state(r, 'blessingOfHonor');
		const [d3] = casts(r, 'ana__skill__doom3');
		const [q] = casts(r, 'ana__burst__honor');
		const left = 900 - (q.time - bless.start);
		expect(bless.end).toBe(d3.time + 76 + left);
	});

	it('with no Doom, the Blessing’s clock starts again when the 14s run out', () => {
		const r = parse('Ana hE Q ~16s');
		const [bless] = state(r, 'blessingOfHonor');
		const [q] = casts(r, 'ana__burst__honor');
		expect(seals(r)[0]).toMatchObject({ shattered: false, end: q.firstHitAt! + 834 });
		expect(bless.end).toBe(q.firstHitAt! + 834 + 900 - (q.time - bless.start));
		expect(state(r, 'doomReady')).toEqual([]);
	});

	it('a teammate cannot come in before the shatter', () => {
		const r = parse('Ana hE Q N5 > Fischl E');
		const [seal] = seals(r);
		// The rest of N5, up to its swap cancel, outlasts the ice by 9.
		expect(tracks(r, 'ana')[0].activeEnd).toBe(seal.end + 9);
		expect(tracks(r, 'fischl')[0].activeStart).toBe(seal.end + 17);
		expect(casts(r, 'ana__skill__doom1')).toEqual([]);
	});

	it('Honor’s Normal Attacks are Cryo, and the others are not', () => {
		const swings = (notation: string) =>
			parse(notation)
				.events.filter((e) => e.kind === 'action' && e.characterId === 'ana')
				.map((e) => (e as { element?: string }).element);
		expect(swings('Ana hE N5')).toEqual(Array(5).fill('cryo'));
		expect(swings('Ana N2')).toEqual([undefined, undefined]);
		expect(swings('Ana hE > Fischl N1 > Ana N1')).toEqual([undefined]);
	});

	it('swapping out ends Honor, so the next Burst is Love’s', () => {
		const r = parse('Ana hE > Fischl N1 > Ana Q');
		expect(casts(r, 'ana__burst__honor')).toEqual([]);
		expect(casts(r, 'ana__burst__love')).toHaveLength(1);
	});

	it('a teammate typed with no attacks waits out the 14s', () => {
		const r = parse('Ana hE Q > Fischl E');
		expect(tracks(r, 'ana')[0].activeEnd).toBe(seals(r)[0].end);
		expect(seals(r)[0].shattered).toBe(false);
	});

	it('a swap written once Doom is ready is an ordinary swap', () => {
		const r = parse('Ana hE Q N5 E > Fischl E');
		const [d1] = casts(r, 'ana__skill__doom1');
		expect(tracks(r, 'ana')[0].activeEnd).toBe(d1.time + 41);
		// Honor ends with her turn.
		expect(state(r, 'blessingOfHonor')[0].end).toBe(d1.time + 41);
	});

	it('E does not wait for a shatter that comes after its own cooldown', () => {
		// No attacks: the fill would take past the cap, so E waits for itself.
		const r = parse('Ana hE Q E');
		expect(casts(r, 'ana__skill__doom1')).toEqual([]);
		const [first, second] = casts(r, 'ana__skill__crown');
		expect(second.time).toBe(first.readyAt);
	});
});

describe('the bars', () => {
	const slots = new Map([
		['ana', 0],
		['odette', 1],
		['fischl', 2]
	]);
	const rows = (notation: string) =>
		computeSealSubrows(parse(notation).windows, slots).map((r) => r.characterId);

	it('Honor’s ice is on each teammate, and Love’s on her', () => {
		expect(rows('Ana hE Q N5 > Odette N1 > Fischl N1')).toEqual(['odette', 'fischl']);
		expect(rows('Ana E Q > Fischl N1 > Ana N1')).toEqual(['ana']);
	});

	it('only the teammates present are sealed', () => {
		const here = (ids: string[]) =>
			computeSealSubrows(parse('Ana hE Q N5').windows, new Map(ids.map((id, i) => [id, i])));
		expect(here(['ana', 'fischl']).map((r) => r.characterId)).toEqual(['fischl']);
		expect(here(['ana'])).toEqual([]);
	});

	it('the teammates’ bars crack and shatter together', () => {
		const [a, b] = computeSealSubrows(parse('Ana hE Q N5 > Odette N1').windows, slots);
		const { seed: _a, ...one } = a.bars[0].seal!;
		const { seed: _b, ...two } = b.bars[0].seal!;
		expect(one).toEqual(two);
		expect([a.bars[0].start, a.bars[0].end]).toEqual([b.bars[0].start, b.bars[0].end]);
	});
});

describe('Love: she seals herself', () => {
	it('starts as she leaves, and a turn typed for her waits for the shatter', () => {
		const r = parse('Ana E Q > Fischl N1 > Ana N1');
		const [seal] = seals(r);
		const fischl = tracks(r, 'fischl')[0];
		expect(seal).toMatchObject({ sealed: 'self', characterId: 'ana', shattered: true });
		expect(seal.start).toBe(fischl.activeStart);
		expect(fischl.activeEnd).toBe(seal.end);
		const [triumph] = casts(r, 'ana__skill__triumph');
		expect(triumph.time).toBe(tracks(r, 'ana')[1].activeStart);
	});

	it('no Radiance: only time moves it', () => {
		const [seal] = seals(parse('Ana E Q > Fischl N1 > Ana N1'));
		// Fischl's arrows are physical, so no Stellar-Conduct field stands.
		expect(seal.cracks.map((c) => c - seal.start)).toEqual([297, 890]);
		expect(seal.end - seal.start).toBe(1186);
	});

	it('in Radiance the Crown’s Stellar hits cut it, twice a tick', () => {
		// Oz's Electro on the Crown's Cryo keeps a Polestar Field standing.
		const [seal] = seals(parse('Ana E Q > Fischl E > Ana N1'));
		const ran = seal.end - seal.start;
		// The recordings with the Crown hitting throughout shattered at 881.
		expect(Math.abs(ran - 881)).toBeLessThanOrEqual(43);
	});

	it('Odette’s direct Stellar hits cut it once it has cracked, never before', () => {
		const wait = '~5.5s';
		const late = seals(parse(`Ana E Q > Odette ${wait} E E > Ana N1`))[0];
		expect(late.cracks[0] - late.start).toBe(297);
		// Her Coda always lands Stellar damage, Radiance or not: one cut of 25.
		expect(late.end - late.start).toBe(1161);
		const early = seals(parse('Ana E Q > Odette E E > Ana N1'))[0];
		expect(early.end - early.start).toBe(1186);
	});

	it('Triumph ends To the New World, fires once, and leaves the Crown', () => {
		const r = parse('Ana E Q > Fischl N1 > Ana N1 > Fischl N1 > Ana N1');
		const ts = casts(r, 'ana__skill__triumph');
		expect(ts).toHaveLength(1);
		expect(seals(r)).toHaveLength(1);
		expect(state(r, 'triumphReady')[0].end).toBe(ts[0].time);
		const [e] = casts(r, 'ana__skill__crown');
		const crownBar = r.windows.find((w) => w.kind === 'summon' && w.label === 'Crown')!;
		// 20s and the Burst's 23.2s, from the E's hit.
		expect(crownBar.end - e.firstHitAt!).toBe(2592);
	});

	it('Triumph’s window closes 26s after the Burst’s hit', () => {
		const r = parse('Ana E Q > Fischl ~30s > Ana N1');
		expect(casts(r, 'ana__skill__triumph')).toEqual([]);
		const [q] = casts(r, 'ana__burst__love');
		expect(state(r, 'triumphReady')[0].end).toBe(q.firstHitAt! + 1560);
	});

	it('she leaves too late for it to fill: it goes with To the New World, unshattered', () => {
		const r = parse('Ana E Q ~15s > Fischl N1 > Ana N1');
		const [seal] = seals(r);
		const [q] = casts(r, 'ana__burst__love');
		// Recorded: she left 924 after the hit, and the ice went at 1244.
		expect(seal).toMatchObject({ shattered: false, end: q.firstHitAt! + 1242 });
		expect(tracks(r, 'fischl')[0].activeEnd).toBe(seal.end);
		expect(casts(r, 'ana__skill__triumph')).toEqual([]);
	});

	it('she leaves after To the New World is over: no Seal', () => {
		expect(seals(parse('Ana E Q ~22s > Fischl N1'))).toEqual([]);
	});
});

// ── Accolades: a party buff the Seal re-deals ───────────────────────────────
// The right answers are the kit's own numbers (genshin-db 5.2.17, her passive 1,
// C1 and C4) in the table Nate approved, and his check that nothing outlasts the
// 20s: gone at 22s.

describe('Accolades', () => {
	const split = { tail: 8, enhanced: { constellation: 1, ownSealShare: 3 } };
	const accolade = (stat: string, value: number, atC4: number, conditions?: object) => ({
		type: 'buff',
		source: 'character',
		target: 'team',
		trigger: { type: 'onCast', ability: 'skill', abilityId: 'ana__skill__crown' },
		attribution: 'Accolades',
		duration: 20,
		stat,
		value,
		snapshottable: false,
		constellationScaling: { conditions: { type: 'constellation', level: 4 }, value: atC4 },
		splitWhileSealed: split,
		...(conditions ? { conditions } : {})
	});
	const REST = ['anemo', 'dendro', 'electro', 'geo', 'hydro', 'pyro'];
	const decorated = (): CharacterData => {
		const c = ana() as unknown as Record<string, unknown>;
		c.passives = [
			{
				id: 'ana__passive__reign',
				name: 'Reign',
				abilityType: 'passive',
				effects: [accolade('critDmg', 12, 15.6)]
			}
		];
		c.constellations = [
			{
				id: 'ana__constellation__c1',
				name: 'C1',
				abilityType: 'constellation',
				constellationLevel: 1,
				effects: [
					accolade('atk%', 15, 19.5, { type: 'receiverElement', elements: ['cryo'] }),
					accolade('em', 60, 78, { type: 'receiverElement', elements: REST })
				]
			}
		];
		return c as unknown as CharacterData;
	};
	const LISA = { ...FISCHL, id: 'lisa', displayName: 'Lisa' };
	const BAR = 'Ana Accolades';

	/** Each character's bars as `[from, to, 'stat value …'][]`, in frames from E. */
	function bars(notation: string, con = 0, mates: CharacterData[] = [ODETTE, FISCHL, LISA]) {
		const team = [decorated(), ...mates];
		const r = parseNotation(
			notation,
			(n) => team.find((c) => c.displayName === n) ?? null,
			8,
			{ ana: con },
			undefined,
			team
		);
		const rows = projectCharReceivedBuffRows(
			r.windows,
			(id) => team.find((c) => c.id === id) ?? null
		).filter((row) => row.sourceLabel === BAR);
		const of = (id: string) =>
			rows
				.filter((row) => row.characterId === id)
				.flatMap((row) => row.bars)
				.flatMap((b): Pick<typeof b, 'start' | 'end' | 'effects'>[] => b.steps ?? [b])
				.map((s) => [
					s.start,
					s.end,
					s.effects.map((e) => `${e.stat} ${e.displayValue}`).join(' ')
				]);
		return { r, rows, of, seal: seals(r)[0], e: casts(r, 'ana__skill__crown') };
	}

	it('the fixture is lint-clean, and its shape is checked', () => {
		const strict = (c: CharacterData) =>
			lintCharacter(c).filter((d) => d.severity === 'strict').length;
		expect(strict(decorated())).toBe(0);
		const broken = decorated();
		(broken.passives[0].effects![0] as unknown as { target: string }).target = 'active';
		expect(strict(broken)).toBeGreaterThan(0);
		const lost = decorated();
		(lost.passives[0].effects![0].trigger as { abilityId: string }).abilityId = 'ana__skill__x';
		expect(strict(lost)).toBeGreaterThan(0);
	});

	it('with no Seal, everyone holds 12% for 20s', () => {
		const { of, e } = bars('Ana E > Fischl N1');
		for (const id of ['ana', 'odette', 'fischl', 'lisa'])
			expect(of(id)).toEqual([[e[0].fieldStart, e[0].fieldStart + 1200, 'critDmg +12%']]);
	});

	it('Love: hers goes to the three teammates, and it all ends at 20s', () => {
		const { of, e, seal } = bars('Ana E Q > Fischl N1 > Ana N1');
		const end = e[0].fieldStart + 1200;
		// The Seal and its 8s run past the 20s; the Accolades don't.
		expect(seal.end + 480).toBeGreaterThan(end);
		expect(of('ana')).toEqual([[e[0].fieldStart, seal.start, 'critDmg +12%']]);
		for (const id of ['odette', 'fischl', 'lisa'])
			expect(of(id)).toEqual([
				[e[0].fieldStart, seal.start, 'critDmg +12%'],
				[seal.start, end, 'critDmg +16%']
			]);
	});

	it('Honor: she holds all four until 8s after the shatter, then they return', () => {
		const { of, e, seal } = bars('Ana hE Q N5 E E E');
		const back = seal.end + 480;
		const end = e[0].fieldStart + 1200;
		expect(of('ana')).toEqual([
			[e[0].fieldStart, seal.start, 'critDmg +12%'],
			[seal.start, back, 'critDmg +48%'],
			[back, end, 'critDmg +12%']
		]);
		expect(of('fischl')).toEqual([
			[e[0].fieldStart, seal.start, 'critDmg +12%'],
			[back, end, 'critDmg +12%']
		]);
	});

	it('C1, Love: she keeps hers, the shares are tripled, and each has their own second stat', () => {
		const { of, e, seal } = bars('Ana E Q > Fischl N1', 1);
		const end = e[0].fieldStart + 1200;
		expect(of('ana')).toEqual([[e[0].fieldStart, end, 'critDmg +12% atk% +15%']]);
		expect(of('odette').at(-1)).toEqual([seal.start, end, 'critDmg +24% atk% +30%']);
		expect(of('fischl').at(-1)).toEqual([seal.start, end, 'critDmg +24% em +120']);
	});

	it('C1, Honor: the teammates keep theirs, and she still holds four', () => {
		const { of, e } = bars('Ana hE Q N5', 1);
		expect(of('fischl')).toEqual([
			[e[0].fieldStart, e[0].fieldStart + 1200, 'critDmg +12% em +60']
		]);
		expect(of('ana')[1][2]).toBe('critDmg +48% atk% +60%');
	});

	it('C4 is 130%', () => {
		expect(bars('Ana hE Q N5', 4).of('ana')[1][2]).toBe('critDmg +62.4% atk% +78%');
	});

	it('counts the characters on the chart, not a full party', () => {
		expect(bars('Ana E Q > Fischl N1', 0, [FISCHL]).of('fischl').at(-1)![2]).toBe('critDmg +24%');
		expect(bars('Ana hE Q N5', 0, [FISCHL]).of('ana')[1][2]).toBe('critDmg +24%');
		expect(bars('Ana hE Q N5', 0, []).of('ana')).toHaveLength(1);
	});

	it('Doom is not Polestar’s Divine Judgment, so it grants none', () => {
		const { of, e, r } = bars('Ana hE Q N5 E E E');
		expect(casts(r, 'ana__skill__doom3')).toHaveLength(1);
		expect(of('fischl').at(-1)![1]).toBe(e[0].fieldStart + 1200);
	});

	it('the Team Builder still reads a plain team buff', () => {
		const buffs = deriveCharacterCapabilities(decorated()).capabilities.filter(
			(c) => c.kind === 'buff' && c.target === 'team'
		);
		expect(buffs.map((c) => [c.detail, c.minConstellation])).toEqual([
			['critDmg', 0],
			['atk%', 1],
			['em', 1]
		]);
	});

	it('a bar that changes has a seam at each change', () => {
		const { rows, seal } = bars('Ana hE Q N5');
		const hers = rows.find((row) => row.characterId === 'ana')!.bars;
		expect(hers).toHaveLength(1);
		expect(hers[0].seams).toEqual([seal.start, seal.end + 480]);
	});
});
