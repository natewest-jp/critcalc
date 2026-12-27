/**
 * buffWindows.test.ts — behavioral coverage for the parser-side buff-window
 * derivation + thin row projections (post-P4 #5 phase 5). Ports the legacy
 * teamBuffRows/charReceivedBuffRows behavioral describes to END-TO-END form:
 * hermetic character fixtures are fed through the REAL parser (no
 * castFromBar shims — the parser now produces the casts), and assertions
 * run against the projected rows. Display-string parity with the legacy
 * formatters is guarded separately by the corpus parity test (phase 4–6).
 */

import { framesOf } from '$lib/utils/frames';
import { describe, it, expect } from 'vitest';
import { parseNotation } from './notationParser';
import { projectTeamBuffRows } from '$lib/timeline/teamBuffRows';
import { projectCharReceivedBuffRows } from '$lib/timeline/charReceivedBuffRows';
import { formatBuffDisplayValue } from '$lib/timeline/buffDisplay';
import type { CharacterData } from '$lib/types/character';
import type { Ability, Effect } from '$lib/types/ability';
import type { LoadoutEntry } from '$lib/stores';

// ── fixture builders ──

const mkNormal = (id: string): Ability =>
	({
		id: `${id}__normal__attack`,
		name: 'Attack',
		input: ['N'],
		abilityType: 'normal',
		hits: [{ frames: { anim: 20, hit: 20, N: 20 } }, { frames: { anim: 20, hit: 20, N: 20 } }]
	}) as unknown as Ability;

const mkSkill = (id: string, extra: Record<string, unknown> = {}): Ability =>
	({
		id: `${id}__skill__cast`,
		name: 'Skill',
		input: ['E'],
		abilityType: 'skill',
		behavior: 'instant',
		frames: { anim: 30 },
		cooldown: 8,
		...extra
	}) as unknown as Ability;

const mkBurst = (id: string, extra: Record<string, unknown> = {}): Ability =>
	({
		id: `${id}__burst__cast`,
		name: 'Burst',
		input: ['Q'],
		abilityType: 'burst',
		behavior: 'instant',
		frames: { anim: 30 },
		cooldown: 15,
		energyCost: 60,
		...extra
	}) as unknown as Ability;

const mkChar = (
	id: string,
	name: string,
	opts: { element?: string; region?: string; weapon?: string } = {}
): CharacterData =>
	({
		id,
		name,
		displayName: name,
		element: opts.element ?? 'pyro',
		weapon: opts.weapon ?? 'sword',
		gender: 'Female',
		affiliation: 'Test',
		region: opts.region ?? 'Test',
		rarity: 5,
		abilities: [mkNormal(id), mkSkill(id), mkBurst(id)],
		passives: [],
		constellations: []
	}) as unknown as CharacterData;

const teamBuff = (extra: Record<string, unknown> = {}): Effect =>
	({
		type: 'buff',
		target: 'team',
		trigger: { type: 'onCast', ability: 'skill' },
		duration: 8,
		source: 'character',
		stat: 'atk',
		value: 20,
		snapshottable: false,
		...extra
	}) as unknown as Effect;

function run(
	notation: string,
	chars: CharacterData[],
	constellations: Record<string, number> = {},
	loadout: Record<string, LoadoutEntry> = {}
) {
	const byName = new Map(chars.map((c) => [c.displayName, c]));
	const byId = new Map(chars.map((c) => [c.id, c]));
	const rotation = parseNotation(
		notation,
		(n) => byName.get(n) ?? null,
		8,
		constellations,
		loadout,
		chars
	);
	const getCharacter = (id: string): CharacterData | null => byId.get(id) ?? null;
	return {
		rotation,
		team: projectTeamBuffRows(rotation.windows, getCharacter),
		received: projectCharReceivedBuffRows(rotation.windows, getCharacter)
	};
}

// ── team surface ──

describe('buff windows — team surface', () => {
	it('onCast team buff: one row per source, bar per qualifying cast, duration span', () => {
		const c = mkChar('buffer', 'Buffer');
		c.abilities[1] = mkSkill('buffer', { effects: [teamBuff()] });
		const { team } = run('Buffer E ~8s E', [c]);
		expect(team).toHaveLength(1);
		expect(team[0].key).toBe('buffer::char::E');
		expect(team[0].sourceLabel).toBe('Buffer E');
		expect(team[0].primaryStat).toBe('atk');
		expect(team[0].bars).toHaveLength(2);
		expect(team[0].bars[0].start).toBe(0);
		expect(team[0].bars[0].end).toBe(framesOf(8));
	});

	it('summon spawn offset shifts the buff start (fieldStart)', () => {
		const c = mkChar('spawner', 'Spawner');
		c.abilities[1] = mkSkill('spawner', {
			effects: [teamBuff()],
			summons: [{ name: 'Zone', duration: 10, spawnsAt: 60 }]
		});
		const { team } = run('Spawner E', [c]);
		expect(team[0].bars[0].start).toBe(60); // 60f offset
		expect(team[0].bars[0].end).toBe(framesOf(9));
	});

	it('constellation-gated effect only fires at the required level', () => {
		const c = mkChar('consy', 'Consy');
		c.constellations = [
			{
				id: 'consy__constellation__c2',
				name: 'C2',
				abilityType: 'constellation',
				constellationLevel: 2,
				effects: [
					teamBuff({
						trigger: { type: 'onCast', ability: 'skill' },
						conditions: { type: 'constellation', level: 2 }
					})
				]
			} as unknown as Ability
		];
		expect(run('Consy E', [c]).team).toHaveLength(0);
		expect(run('Consy E', [c], { consy: 2 }).team).toHaveLength(1);
	});

	// `BuffEffect.constellationScaling` replaces the value at a constellation
	// (Illuga's A1 doubles at C6). Nothing read it, so every level printed the
	// base value.
	describe('constellationScaling replaces the value at its level', () => {
		const scaled = (extra: Record<string, unknown> = {}) =>
			teamBuff({
				stat: 'critRate',
				value: 5,
				constellationScaling: { conditions: { type: 'constellation', level: 6 }, value: 10 },
				...extra
			});
		const barValue = (rows: { bars: { effects: { displayValue: string }[] }[] }[]) =>
			rows[0].bars[0].effects[0].displayValue;

		it('on the team surface', () => {
			const c = mkChar('scaler', 'Scaler');
			c.abilities[1] = mkSkill('scaler', { effects: [scaled()] });
			expect(barValue(run('Scaler E', [c], { scaler: 5 }).team)).toBe('+5%');
			expect(barValue(run('Scaler E', [c], { scaler: 6 }).team)).toBe('+10%');
		});

		it('on the received surface', () => {
			const c = mkChar('scaler', 'Scaler');
			c.abilities[1] = mkSkill('scaler', { effects: [scaled({ target: 'active' })] });
			expect(barValue(run('Scaler E', [c]).received)).toBe('+5%');
			expect(barValue(run('Scaler E', [c], { scaler: 6 }).received)).toBe('+10%');
		});

		it('for a scaling value', () => {
			const c = mkChar('scaler', 'Scaler');
			c.abilities[1] = mkSkill('scaler', {
				effects: [
					scaled({
						stat: 'plungeFlatDmg',
						value: { type: 'scaling', stat: 'atk', ratio: 50 },
						constellationScaling: {
							conditions: { type: 'constellation', level: 1 },
							value: { type: 'scaling', stat: 'atk', ratio: 180 }
						}
					})
				]
			});
			expect(barValue(run('Scaler E', [c]).team)).toBe('~50% ATK');
			expect(barValue(run('Scaler E', [c], { scaler: 1 }).team)).toBe('~180% ATK');
		});
	});

	it('active-target-only effects are excluded from the team surface', () => {
		const c = mkChar('activator', 'Activator');
		c.abilities[1] = mkSkill('activator', { effects: [teamBuff({ target: 'active' })] });
		const { team, received } = run('Activator E', [c]);
		expect(team).toHaveLength(0);
		expect(received.length).toBeGreaterThan(0);
	});

	it('afterDuration buff anchors at the stance end with the (end) row identity', () => {
		const c = mkChar('stancer', 'Stancer');
		c.abilities[1] = mkSkill('stancer', { behavior: 'stance', duration: 6 });
		c.passives = [
			{
				id: 'stancer__passive__after',
				name: 'After',
				abilityType: 'passive',
				effects: [teamBuff({ trigger: { type: 'afterDuration', ability: 'skill' }, duration: 10 })]
			} as unknown as Ability
		];
		const { team } = run('Stancer E', [c]);
		expect(team).toHaveLength(1);
		expect(team[0].key).toBe('stancer::char::E::afterDuration');
		expect(team[0].sourceLabel).toBe('Stancer E (end)');
		expect(team[0].bars[0].start).toBe(framesOf(6));
		expect(team[0].bars[0].end).toBe(framesOf(16));
	});

	it('NB-triggered team buffs fire once per NB event even across repeated segments', () => {
		const nat = mkChar('natstub', 'NatStub', { region: 'Natlan' });
		nat.passives = [
			{
				id: 'natstub__passive__nb',
				name: 'NBBuff',
				abilityType: 'passive',
				effects: [teamBuff({ trigger: { type: 'onTeamNightsoulBurst' }, duration: 10 })]
			} as unknown as Ability
		];
		const other = mkChar('other', 'Other', { element: 'hydro' });
		const { rotation, team } = run('NatStub E > Other E > NatStub E', [nat, other]);
		const nbEvents = rotation.events.filter((e) => e.kind === 'nightsoulBurst');
		expect(nbEvents).toHaveLength(1); // 18s clock gates the later casts
		const nbRow = team.find((r) => r.key === 'natstub::char::NB');
		expect(nbRow).toBeTruthy();
		expect(nbRow!.bars).toHaveLength(1); // once per NB event, not per track
	});

	it('onReaction scoping: self fires on own reactions only, team on any member', () => {
		const applier = mkChar('applier', 'Applier', { element: 'pyro' });
		const reactor = mkChar('reactor', 'Reactor', { element: 'hydro' });
		// Holder = APPLIER (pyro). Reaction (vaporize) is emitted by REACTOR's
		// hydro cast onto the pyro aura — so a self-scoped effect on the
		// applier must NOT fire, while a team-scoped one must.
		const selfFx = teamBuff({
			trigger: { type: 'onReaction', reaction: 'vaporize' },
			duration: 5,
			stat: 'atk'
		});
		const teamFx = teamBuff({
			trigger: { type: 'onReaction', reaction: 'vaporize', source: 'team' },
			duration: 5,
			stat: 'em'
		});
		applier.passives = [
			{
				id: 'applier__passive__rxn',
				name: 'Rxn',
				abilityType: 'passive',
				effects: [selfFx, teamFx]
			} as unknown as Ability
		];
		const { team } = run('Applier E > Reactor E', [applier, reactor]);
		const keys = team.map((r) => r.key);
		expect(keys).toContain('applier::char::onReaction::em');
		expect(keys).not.toContain('applier::char::onReaction::atk');
	});

	it("onReaction source 'active': the CONTROLLED character's reaction, whoever holds the effect", () => {
		// Qiqi's A1 shape. It fell through to the holder's own events until
		// 2026-09-19, so a teammate's reaction drew nothing at all.
		const applier = mkChar('applier', 'Applier', { element: 'pyro' });
		const reactor = mkChar('reactor', 'Reactor', { element: 'hydro' });
		applier.passives = [
			{
				id: 'applier__passive__rxn',
				name: 'Rxn',
				abilityType: 'passive',
				effects: [
					teamBuff({
						target: 'active',
						trigger: { type: 'onReaction', reaction: 'vaporize', source: 'active' },
						duration: 5
					})
				]
			} as unknown as Ability
		];
		const { rotation } = run('Applier E > Reactor E', [applier, reactor]);
		const wins = rotation.windows.filter((w) => w.kind === 'buff' && w.characterId === 'applier');
		expect(wins).toHaveLength(1);
		expect(wins[0].kind === 'buff' && wins[0].receiverId).toBe('reactor');
	});

	// ↻ 2026-08-14 — THIS TEST'S EXPECTATION IS INVERTED ON PURPOSE. It used to
	// assert TWO rows with distinct keys, guarding the archived
	// `each_key_duplicate` crash: Chevreuse's two shreds share one sourceLabel,
	// so a row key coarser than the display stat collided. ⚓ Nate 2026-08-14:
	// two bars for one reaction, one span and one number was the wrong output
	// to be guarding — the onReaction sites now pool per application like every
	// other dispatch site, so the pair arrives as ONE window carrying both
	// effects. The collision hazard is gone by construction rather than by key
	// choice, and the tooltip is where the two elements are told apart.
	it('dual-element resShred on one reaction is ONE row carrying both effects', () => {
		const chev = mkChar('chevstub', 'ChevStub', { element: 'pyro' });
		const elec = mkChar('elecstub', 'ElecStub', { element: 'electro' });
		const shred = (element: string): Effect =>
			({
				type: 'resShred',
				target: 'enemy',
				trigger: { type: 'onReaction', reaction: 'overloaded', source: 'team' },
				duration: 6,
				element,
				value: -40
			}) as unknown as Effect;
		chev.passives = [
			{
				id: 'chevstub__passive__a4',
				name: 'A4',
				abilityType: 'passive',
				effects: [shred('pyro'), shred('electro')]
			} as unknown as Ability
		];
		// Electro aura first, then a pyro cast → overloaded.
		const { team } = run('ElecStub E > ChevStub E', [chev, elec]);
		const shredRows = team.filter((r) => r.kind === 'debuff');
		expect(shredRows).toHaveLength(1);
		// One bar, and it carries BOTH elements — the pair is readable in the
		// tooltip, which is the only place it was ever legible.
		expect(shredRows[0].bars).toHaveLength(1);
		expect(shredRows[0].bars[0].effects.map((e) => e.stat).sort()).toEqual([
			'electroRes',
			'pyroRes'
		]);
	});

	it('artifact 4pc onCast attaches to the trigger ability; stale set ids are tolerated', () => {
		const c = mkChar('holder', 'Holder');
		const withSet = (setId: string): Record<string, LoadoutEntry> => ({
			holder: { artifactSetId: setId }
		});
		const ok = run('Holder E Q', [c], {}, withSet('noblesse_oblige'));
		const artifactRows = ok.team.filter((r) => r.key.includes('::artifact::'));
		expect(artifactRows.length).toBeGreaterThan(0);
		expect(artifactRows.every((r) => r.key.includes('noblesse_oblige'))).toBe(true);
		// Stale id: no crash, no artifact rows.
		const stale = run('Holder E Q', [c], {}, withSet('deleted_set_id'));
		expect(stale.team.filter((r) => r.key.includes('::artifact::'))).toHaveLength(0);
	});
});

// ── received surface ──

describe('buff windows — received surface', () => {
	it('self-target buffs land on the caster row for the full duration', () => {
		const c = mkChar('selfy', 'Selfy');
		c.abilities[1] = mkSkill('selfy', { effects: [teamBuff({ target: 'self', duration: 12 })] });
		const { received, team } = run('Selfy E', [c]);
		expect(team).toHaveLength(0);
		expect(received).toHaveLength(1);
		expect(received[0].characterId).toBe('selfy');
		expect(received[0].sourceLabel).toBe('Selfy E');
		expect(received[0].bars[0]).toMatchObject({
			start: 0,
			end: framesOf(12),
			duration: framesOf(12)
		});
	});

	it('a self buff gated on offField is dropped (self is always on-field)', () => {
		const c = mkChar('fielded', 'Fielded');
		c.abilities[1] = mkSkill('fielded', {
			effects: [teamBuff({ target: 'self', conditions: { type: 'state', state: 'offField' } })]
		});
		expect(run('Fielded E', [c]).received).toHaveLength(0);
	});

	it('active-target buffs slice per receiver; the last segment extends to the buff end', () => {
		const a = mkChar('sourcea', 'SourceA');
		a.abilities[1] = mkSkill('sourcea', {
			effects: [teamBuff({ target: 'active', duration: 10 })]
		});
		const b = mkChar('recvb', 'RecvB', { element: 'hydro' });
		const { received } = run('SourceA E ~1s > RecvB E ~2s', [a, b]);
		const rows = received.filter((r) => r.sourceLabel === 'SourceA E');
		expect(rows.map((r) => r.characterId).sort()).toEqual(['recvb', 'sourcea']);
		const aRow = rows.find((r) => r.characterId === 'sourcea')!;
		const bRow = rows.find((r) => r.characterId === 'recvb')!;
		// First slice covers the source's own on-field span; the LAST slice
		// (RecvB is on field when the rotation ends) extends to the buff end.
		expect(aRow.bars[0].start).toBe(0);
		expect(bRow.bars[0].end).toBe(framesOf(10));
		expect(bRow.bars[0].duration).toBe(framesOf(10));
	});

	it('TTDS-style swap procs fire on swap-out, honor the ICD, and skip same-character continuations', () => {
		const a = mkChar('carrier', 'Carrier');
		const b = mkChar('driver', 'Driver', { element: 'hydro' });
		const loadout: Record<string, LoadoutEntry> = {
			carrier: { weaponId: 'thrilling_tales_of_dragon_slayers', weaponRefinement: 5 }
		};
		// Carrier→Driver proc; Driver→Carrier (no weapon on driver: nothing);
		// Carrier→Driver again INSIDE the 20s ICD → suppressed. One bar.
		const swaps = run('Carrier E > Driver E > Carrier E > Driver E', [a, b], {}, loadout);
		const ttdsRows = swaps.received.filter((r) => r.sourceLabel !== 'Carrier E');
		expect(ttdsRows).toHaveLength(1);
		expect(ttdsRows[0].characterId).toBe('driver');
		expect(ttdsRows[0].bars).toHaveLength(1);
		expect(ttdsRows[0].bars[0].procCooldown).toBe(framesOf(20));
		// Consecutive same-character segments are one field presence: no proc.
		const cont = run('Carrier E > Carrier E', [a, b], {}, loadout);
		expect(cont.received).toHaveLength(0);
	});

	it('Widsith-style swap-in merges its themes into one mutually-exclusive bar', () => {
		const a = mkChar('front', 'Front');
		const b = mkChar('bard', 'Bard', { element: 'electro', weapon: 'catalyst' });
		const loadout: Record<string, LoadoutEntry> = {
			bard: { weaponId: 'the_widsith', weaponRefinement: 1 }
		};
		const { received } = run('Front E > Bard E', [a, b], {}, loadout);
		expect(received).toHaveLength(1);
		expect(received[0].characterId).toBe('bard');
		expect(received[0].bars[0].isMutuallyExclusive).toBe(true);
		expect(received[0].bars[0].effects.length).toBeGreaterThan(1);
	});
});

// ── phase-6 deliberate deltas (per-swing onHit anchoring) ──

describe('buff windows — per-swing onHit deltas (phase 6)', () => {
	it('DEF shred and RES shred from one source stay distinct debuff rows', () => {
		const c = mkChar('shredder', 'Shredder');
		const mk = (over: Record<string, unknown>): Effect =>
			({
				type: 'resShred',
				target: 'enemy',
				trigger: { type: 'onCast', ability: 'skill' },
				duration: 6,
				value: -20,
				...over
			}) as unknown as Effect;
		c.abilities[1] = mkSkill('shredder', {
			effects: [mk({ element: 'pyro' }), mk({ shredStat: 'def', element: undefined })]
		});
		const { team } = run('Shredder E', [c]);
		const debuffRows = team.filter((r) => r.kind === 'debuff');
		expect(debuffRows).toHaveLength(1); // one dispatch site → one row…
		expect(debuffRows[0].bars[0].effects).toHaveLength(2); // …carrying both shreds
		const stats = debuffRows[0].bars[0].effects.map((e) => e.stat);
		expect(new Set(stats).size).toBe(2);
	});

	it('a defIgnore-stat buff renders as a regular team buff row, not a debuff', () => {
		const c = mkChar('ignorer', 'Ignorer');
		c.abilities[1] = mkSkill('ignorer', { effects: [teamBuff({ stat: 'defIgnore', value: 30 })] });
		const { team } = run('Ignorer E', [c]);
		expect(team).toHaveLength(1);
		expect(team[0].kind).toBeUndefined();
		expect(team[0].primaryStat).toBe('defIgnore');
	});

	it('onHit team buffs anchor at each SWING hit, not the block end', () => {
		const c = mkChar('swinger', 'Swinger', { weapon: 'catalyst' });
		c.passives = [
			{
				id: 'swinger__passive__onhit',
				name: 'OnHitBuff',
				abilityType: 'passive',
				effects: [
					teamBuff({
						trigger: { type: 'onHit', abilityType: 'normal' },
						duration: 0.1 // shorter than the swing gap → no refresh-merge
					})
				]
			} as unknown as Ability
		];
		const { team } = run('Swinger N2', [c]);
		expect(team).toHaveLength(1);
		// Two swings (1/3s apart) → two non-overlapping windows anchored at
		// the swing ENDS (≈0.333s / ≈0.667s), not one at the block end.
		expect(team[0].bars).toHaveLength(2);
		expect(team[0].bars[0].start).toBe(framesOf(1 / 3));
		expect(team[0].bars[1].start).toBe(framesOf(2 / 3));
	});

	it('overlapping same-shape swing hits REFRESH one window in place', () => {
		const c = mkChar('refresher', 'Refresher', { weapon: 'catalyst' });
		c.passives = [
			{
				id: 'refresher__passive__onhit',
				name: 'OnHitBuff',
				abilityType: 'passive',
				effects: [teamBuff({ trigger: { type: 'onHit', abilityType: 'normal' }, duration: 7 })]
			} as unknown as Ability
		];
		const { team } = run('Refresher N2', [c]);
		expect(team).toHaveLength(1);
		expect(team[0].bars).toHaveLength(1); // merged
		expect(team[0].bars[0].start).toBe(framesOf(1 / 3)); // first swing end
		expect(team[0].bars[0].end).toBe(framesOf(2 / 3 + 7)); // refreshed off the last
	});
});

describe('buff windows — real-kit deltas (Yanfei A1, Flins C2)', () => {
	it('Yanfei A1 renders on the CA hit with the pre-consume seal count', async () => {
		const yanfei = (await import('$lib/data/characters/yanfei.json'))
			.default as unknown as CharacterData;
		const { received } = run('Yanfei N1 N2 N3 C', [yanfei]);
		const a1 = received.find((r) => r.characterId === 'yanfei' && r.sourceLabel === 'Yanfei CA');
		expect(a1, 'A1 row renders (the arc unblocked onHit-buff display)').toBeTruthy();
		expect(a1!.primaryStat).toBe('pyroDmgBonus');
		// 3 seals accrued from N1–N3, read PRE-consume at the CA hit → +15%.
		expect(a1!.bars[0].effects[0].displayValue).toContain('15');
	});

	it('Flins C2 Electro shred refreshes across an in-stance NA string as one window', async () => {
		const flins = (await import('$lib/data/characters/flins.json'))
			.default as unknown as CharacterData;
		const linnea = (await import('$lib/data/characters/linnea.json'))
			.default as unknown as CharacterData;
		const { team } = run('Flins E N1 N2 N3', [flins, linnea], { flins: 2 });
		const nRow = team.find((r) => r.key === 'flins::char::N::resShred');
		expect(nRow, 'per-swing N-class shred row exists').toBeTruthy();
		expect(nRow!.kind).toBe('debuff');
		// The three swings overlap inside the 7s refresh duration → ONE merged
		// window whose end trails the LAST swing by 7s.
		expect(nRow!.bars).toHaveLength(1);
		const bar = nRow!.bars[0];
		expect(bar.end - bar.start).toBeGreaterThanOrEqual(framesOf(7));
		// The E cast itself is an Electro hit too — its own row exists.
		expect(team.some((r) => r.key === 'flins::char::E::resShred')).toBe(true);
	});
});

// ── variant effects (2026-08-14) ──
//
// The parser walked `src.effects` flat and never descended into `variants`, so
// a hold-E's own effects were dead data on the timeline while the Team Builder
// (deriveCapabilities, which DOES walk variants) reported them. Five corpus
// characters were affected; these lock the resolution rule in on real data so
// it can't silently regress to the base ability's list.
describe('variant effects resolve per cast token', () => {
	const load = async (id: string) =>
		(await import(`$lib/data/characters/${id}.json`)).default as unknown as CharacterData;

	it('Diona: the hold shield is 12s, the tap shield 4.8s', async () => {
		const diona = await load('diona');
		const dur = (n: string) => {
			const w = run(n, [diona]).rotation.windows.find((x) => x.kind === 'shield');
			return w ? w.end - w.start : undefined;
		};
		expect(dur('Diona E')).toBe(framesOf(4.8));
		expect(dur('Diona hE')).toBe(framesOf(12));
	});

	it('Shenhe: the hold buff runs 15s where the tap runs 10s', async () => {
		const shenhe = await load('shenhe');
		const span = (n: string) => {
			const bar = run(n, [shenhe]).team[0].bars[0];
			return bar.end - bar.start;
		};
		expect(span('Shenhe E')).toBe(framesOf(10));
		expect(span('Shenhe hE')).toBe(framesOf(15));
	});

	// ⚓ REPLACE, NOT ADD. Eula's base skill carries no effects and her hold
	// variant carries two resShreds; a tap must therefore emit NOTHING, which is
	// also what proves the variant list isn't leaking onto the base cast.
	it('Eula: the hold shred exists and the tap has none', async () => {
		const eula = await load('eula');
		expect(run('Eula E', [eula]).team).toHaveLength(0);
		const held = run('Eula hE', [eula]).team;
		expect(held).toHaveLength(1);
		expect(held[0].kind).toBe('debuff');
		expect(held[0].bars[0].effects.map((e) => e.stat).sort()).toEqual(['cryoRes', 'physicalRes']);
	});

	// Zhongli's Jade Shield lives ONLY on his hE variant — before this he had no
	// shield window at all, and his RES shred never fired.
	it('Zhongli: the hold cast raises a shield window and the shred', async () => {
		const zhongli = await load('zhongli');
		expect(run('Zhongli E', [zhongli]).rotation.windows.some((w) => w.kind === 'shield')).toBe(
			false
		);
		const held = run('Zhongli hE', [zhongli]);
		const shield = held.rotation.windows.find((w) => w.kind === 'shield');
		expect(shield).toBeTruthy();
		expect(shield!.end - shield!.start).toBe(framesOf(20));
		expect(held.team.some((r) => r.kind === 'debuff')).toBe(true);
	});

	// A variant with `summons` but no `effects` must fall through to the base
	// ability's effect list — and its own summon duration still wins for the
	// summon-derived shield fallback.
	it('Yun Jin: the hold shield takes the variant’s own 0.8s, not the base 0.2s', async () => {
		const yunJin = await load('yun_jin');
		const dur = (n: string) => {
			const w = run(n, [yunJin]).rotation.windows.find((x) => x.kind === 'shield');
			return w ? w.end - w.start : undefined;
		};
		expect(dur('Yun Jin E')).toBe(framesOf(0.2));
		expect(dur('Yun Jin hE')).toBe(framesOf(0.8));
	});
});

// ── artifact onHit + summon-tick hits (2026-08-15) ──
//
// The hit stream used to stop at the active character, so every hit-triggered
// artifact set was authored-but-unreachable and any `onHit` effect held by an
// off-field damage dealer never fired. These cover the mechanism and the two
// outcomes that actually prove the model — see the step-6c note in the parser.

describe('artifact onHit — summon-borne hits', () => {
	const tenacity: Record<string, LoadoutEntry> = {
		holder: { artifactSetId: 'tenacity_of_the_millelith' }
	};
	const tickEffect = (type: 'damage' | 'heal') =>
		({
			type,
			trigger: { type: 'summonTick', interval: 2 },
			...(type === 'damage' ? { element: 'electro' } : {}),
			scaling: 100,
			stat: 'atk'
		}) as unknown as Effect;

	const holderWithSummon = (tick: 'damage' | 'heal') => {
		const c = mkChar('holder', 'Holder');
		c.abilities[1] = mkSkill('holder', {
			summons: [{ label: 'Turret', duration: 12, effects: [tickEffect(tick)] }]
		});
		return c;
	};

	// The load-bearing pair. Tenacity is skill-hit-only with a 3s window, so a
	// holder whose skill leaves nothing behind gets exactly one 3s stub off the
	// cast, while a holder whose skill leaves a DAMAGING summon gets one long
	// merged bar. That 3s-vs-covered split is the real Xingqiu/Xiangling
	// difference, and it is the whole reason these sets are worth drawing.
	it('a damaging summon carries the buff; refreshes merge into ONE bar', () => {
		const { team } = run('Holder E ~14s', [holderWithSummon('damage')], {}, tenacity);
		const rows = team.filter((r) => r.key.includes('tenacity_of_the_millelith'));
		expect(rows).toHaveLength(1);
		expect(rows[0].bars).toHaveLength(1);
		// Ticks at +2/4/6/8/10 each re-trigger inside the open 3s window.
		expect(rows[0].bars[0].end - rows[0].bars[0].start).toBeGreaterThan(framesOf(10));
	});

	it('⛔ a HEAL-only summon carries nothing — a heal tick is not a hit', () => {
		const { team } = run('Holder E ~14s', [holderWithSummon('heal')], {}, tenacity);
		const rows = team.filter((r) => r.key.includes('tenacity_of_the_millelith'));
		// The E cast itself still hits, so the set fires once for its 3s.
		expect(rows).toHaveLength(1);
		expect(rows[0].bars).toHaveLength(1);
		expect(rows[0].bars[0].end - rows[0].bars[0].start).toBe(framesOf(3));
	});

	it('a summon with no damage effect at all leaves the same 3s stub', () => {
		const c = mkChar('holder', 'Holder');
		c.abilities[1] = mkSkill('holder', { summons: [{ label: 'Inert', duration: 12 }] });
		const { team } = run('Holder E ~14s', [c], {}, tenacity);
		const rows = team.filter((r) => r.key.includes('tenacity_of_the_millelith'));
		expect(rows[0].bars[0].end - rows[0].bars[0].start).toBe(framesOf(3));
	});

	// Deepwood authors its shred TWICE (once keyed to skill hits, once to burst).
	// A Dendro RES −30% from an E and one from a Q are the same debuff, so the
	// shape grouping must collapse them rather than stack two identical rows.
	it('Deepwood: two trigger entries render as ONE shred row', () => {
		const c = mkChar('holder', 'Holder');
		const { team } = run('Holder E Q', [c], {}, { holder: { artifactSetId: 'deepwood_memories' } });
		const rows = team.filter((r) => r.key.includes('deepwood_memories'));
		expect(rows).toHaveLength(1);
		expect(rows[0].kind).toBe('debuff');
	});
});

describe('artifact onHit — real characters', () => {
	const load = async (id: string) =>
		(await import(`$lib/data/characters/${id}.json`)).default as unknown as CharacterData;
	const tenacity: Record<string, LoadoutEntry> = {
		xingqiu: { artifactSetId: 'tenacity_of_the_millelith' },
		xiangling: { artifactSetId: 'tenacity_of_the_millelith' }
	};
	const span = (rows: ReturnType<typeof projectTeamBuffRows>) => {
		const r = rows.filter((x) => x.key.includes('tenacity_of_the_millelith'));
		if (r.length === 0) return 0;
		return r[0].bars.reduce((acc, b) => acc + (b.end - b.start), 0);
	};

	// ⚓ Xingqiu's off-field damage is his BURST rain; Tenacity is SKILL-hit-only,
	// so it stays a 3s stub on him no matter how much off-field damage he deals.
	// Xiangling's Guoba is a skill summon and ticks, so hers is covered. The set's
	// whole reputation is this difference — if these two ever report the same
	// number, the hit synthesis has stopped distinguishing skill from burst.
	it('Xingqiu keeps a 3s stub; Xiangling rides Guoba', async () => {
		const [xingqiu, xiangling] = await Promise.all([load('xingqiu'), load('xiangling')]);
		const xq = span(run('Xingqiu E Q ~20s', [xingqiu], {}, tenacity).team);
		const xl = span(run('Xiangling E Q ~20s', [xiangling], {}, tenacity).team);
		expect(xq).toBe(framesOf(3));
		// Observed 10.1s — Guoba's ticks, merged. Asserted loosely so a Guoba
		// cadence recuration moves the number without breaking the invariant.
		expect(xl).toBeGreaterThan(6);
	});
});

// ── Silken Moon's Serenade: Moonsign tiering (2026-08-15) ──
//
// The pattern any future faction-gated set should copy: the TIER is a
// `teamFaction` condition on the effect, resolved once off team composition,
// not a runtime state the parser has to track. Mechanics from gcsim
// internal/artifacts/silkenmoonsserenade — level 0 gives NOTHING, 1 gives
// +60 EM, 2+ gives +120.
describe('artifact onHit — Silken Moon Moonsign tiers', () => {
	const load = async (id: string) =>
		(await import(`$lib/data/characters/${id}.json`)).default as unknown as CharacterData;
	const silken: Record<string, LoadoutEntry> = {
		flins: { artifactSetId: 'silken_moons_serenade' }
	};
	const silkenRows = (rows: ReturnType<typeof projectTeamBuffRows>) =>
		rows.filter((x) => x.key.includes('silken_moons_serenade'));
	const emValue = (rows: ReturnType<typeof projectTeamBuffRows>) => {
		const r = silkenRows(rows);
		if (r.length === 0) return null;
		return r[0].bars[0].effects.find((e) => e.stat === 'em')?.displayValue ?? null;
	};

	it('Moonsign 1 → +60 EM; Moonsign 2 → +120 EM; the tiers never both fire', async () => {
		const [flins, ineffa, bennett] = await Promise.all([
			load('flins'),
			load('ineffa'),
			load('bennett')
		]);
		// Flins alone is Moonsign level 1 (Bennett is not Moonsign).
		const nascent = run('Flins E Q > Bennett E', [flins, bennett], {}, silken);
		expect(emValue(nascent.team)).toBe('+60');
		// Flins + Ineffa is level 2 — Ascendant.
		const ascendant = run('Flins E Q > Ineffa E', [flins, ineffa], {}, silken);
		expect(emValue(ascendant.team)).toBe('+120');
		// Exactly one EM rung fires in each case — the negation on the Nascent
		// entry is what stops both landing in one pooled bar.
		for (const res of [nascent, ascendant]) {
			for (const bar of silkenRows(res.team)[0].bars) {
				expect(bar.effects.filter((e) => e.stat === 'em')).toHaveLength(1);
			}
		}
	});

	it('⛔ Moonsign 0 → the 4pc does nothing at all', async () => {
		const [bennett, xingqiu] = await Promise.all([load('bennett'), load('xingqiu')]);
		const { team } = run(
			'Bennett E Q > Xingqiu E',
			[bennett, xingqiu],
			{},
			{ bennett: { artifactSetId: 'silken_moons_serenade' } }
		);
		expect(silkenRows(team)).toHaveLength(0);
	});

	// The set grants EM plus three lunar Reaction Bonus stats on one trigger.
	// They must pool into ONE bar, the way a multi-stat onCast set does — not
	// split into four rows saying the same thing at the same time.
	it('all four stats pool into a single bar', async () => {
		const [flins, ineffa] = await Promise.all([load('flins'), load('ineffa')]);
		const { team } = run('Flins E Q > Ineffa E', [flins, ineffa], {}, silken);
		const rows = silkenRows(team);
		expect(rows).toHaveLength(1);
		expect(rows[0].bars[0].effects.map((e) => e.stat).sort()).toEqual([
			'em',
			'lunarBloomReactionBonus',
			'lunarChargedReactionBonus',
			'lunarCrystallizeReactionBonus'
		]);
	});
});

// ── refresh-merge on the row projection (2026-08-15) ──
//
// A buff re-applied before it expires is ONE covered span. The windows stay
// one-per-trigger (provenance, export); only the drawing merges — which is what
// kills the duplicate labels stacking on each other.
describe('buff rows — refresh merge', () => {
	it('a recast inside the duration extends one bar instead of stacking two', () => {
		const c = mkChar('buffer', 'Buffer');
		c.abilities[1] = mkSkill('buffer', { effects: [teamBuff({ duration: 12 })] });
		const { team, rotation } = run('Buffer E ~8s E', [c]);
		expect(team[0].bars).toHaveLength(1);
		expect(team[0].bars[0].start).toBe(0);
		// Spans to the SECOND cast's end, not the first's.
		expect(team[0].bars[0].end).toBeGreaterThan(framesOf(12));
		// ⚓ The IR is untouched — two triggers, still two windows.
		expect(rotation.windows.filter((w) => w.kind === 'buff')).toHaveLength(2);
	});

	it('a recast after expiry still draws two bars', () => {
		const c = mkChar('buffer', 'Buffer');
		c.abilities[1] = mkSkill('buffer', { effects: [teamBuff({ duration: 8 })] });
		const { team } = run('Buffer E ~10s E', [c]);
		expect(team[0].bars).toHaveLength(2);
	});
});

// ── weaponType conditions resolve against the RECEIVER (infusion round, 2026-08-15) ──
//
// ⚓ Census over all 123 characters: every `weaponType` condition in the corpus
// sits on an `active`-target effect (Bennett C6's Pyro DMG bonus + its infusion,
// Candace's burst infusion), so the weapon the condition asks about is the
// receiver's, never the holder's. `evalCondition` used to return null for it —
// lumped in with the HP conditions the planner genuinely cannot simulate — so
// the buff drew for every teammate regardless of what they were holding.
//
// ⚠️ A per-segment slice is the ONE scope where the receiver is concrete, which
// is why the fact is supplied there and nowhere else. Team-wide pools have no
// receiver to ask about.
describe('active-target buffs — weaponType gates on the receiver', () => {
	const load = async (id: string) =>
		(await import(`$lib/data/characters/${id}.json`)).default as unknown as CharacterData;
	/** The stats Bennett's C6 hands `receiverId` during his burst. */
	const statsFor = (rows: ReturnType<typeof projectCharReceivedBuffRows>, receiverId: string) =>
		rows
			.filter((r) => r.characterId === receiverId)
			.flatMap((r) => r.bars.flatMap((b) => b.effects ?? []))
			.map((e) => (e as { stat?: string }).stat)
			.filter((s): s is string => s !== undefined);

	it('a sword receiver gets the Pyro DMG bonus; a bow receiver gets only the ATK buff', async () => {
		const [bennett, xingqiu, ganyu] = await Promise.all([
			load('bennett'),
			load('xingqiu'),
			load('ganyu')
		]);
		const sword = run('Bennett Q > Xingqiu N3', [bennett, xingqiu], { bennett: 6 }).received;
		const bow = run('Bennett Q > Ganyu N3', [bennett, ganyu], { bennett: 6 }).received;
		expect(statsFor(sword, 'xingqiu')).toContain('pyroDmgBonus');
		expect(statsFor(bow, 'ganyu')).not.toContain('pyroDmgBonus');
		// ⚠️ The ATK buff has no weaponType gate and must still reach the bow user —
		// the fix narrows one effect, not the whole bar.
		expect(statsFor(bow, 'ganyu')).toContain('atk');
	});
});

// ── orphaned triggers, wired 2026-08-15 (docs/curation/orphaned-schema-audit.md) ──
//
// Both effects were authored correctly, typechecked, linted clean, and drew
// nothing — no consumer matched their trigger. They are the reason that audit
// exists.
describe('onState / post-stance buffs — triggers that were authored and never matched', () => {
	const load = async (id: string) =>
		(await import(`$lib/data/characters/${id}.json`)).default as unknown as CharacterData;
	const barsOf = (rows: ReturnType<typeof projectTeamBuffRows>, needle: string) =>
		rows.filter((r) => r.key.includes(needle)).flatMap((r) => r.bars);

	it('Hu Tao A1 fires at the STANCE END, not at the swap', async () => {
		// Flutter By: +12% CRIT Rate to teammates for 8s when Paramita Papilio
		// ends. Her stance is 9s, and she is on field here for ~15s.
		const [huTao, xingqiu] = await Promise.all([load('hu_tao'), load('xingqiu')]);
		const { team } = run('Hu Tao E ~14s > Xingqiu E', [huTao, xingqiu]);
		const bars = barsOf(team, 'hu_tao::char::E::afterDuration');
		expect(bars).toHaveLength(1);
		expect(bars[0].start).toBe(framesOf(9));
		expect(bars[0].end).toBe(framesOf(17));
	});

	it('🐛 a stance ends at its DURATION even when the holder stays on field past it', async () => {
		// The bug the fix above uncovered: the swap-close assigned the stance
		// window's end unconditionally, so staying on field longer than the
		// stance EXTENDED a window that had already closed. `terminatesOnSwap` is
		// on 27 characters, and every `afterDuration` author read the stretched
		// span — Hu Tao's buff landed at 14.87s instead of 9s. A swap can only
		// ever end a stance early, so the close is a clamp.
		const [huTao, xingqiu] = await Promise.all([load('hu_tao'), load('xingqiu')]);
		const { rotation } = run('Hu Tao E ~14s > Xingqiu E', [huTao, xingqiu]);
		const stance = rotation.windows.find(
			(w) => w.kind === 'state' && w.name === 'inStance' && w.characterId === 'hu_tao'
		)!;
		expect(stance.end - stance.start).toBe(framesOf(9));
	});

	it('a swap BEFORE the stance duration still truncates it', async () => {
		// The other side of the clamp — it must not become a no-op.
		const [huTao, xingqiu] = await Promise.all([load('hu_tao'), load('xingqiu')]);
		const { rotation } = run('Hu Tao E ~3s > Xingqiu E', [huTao, xingqiu]);
		const stance = rotation.windows.find(
			(w) => w.kind === 'state' && w.name === 'inStance' && w.characterId === 'hu_tao'
		)!;
		expect(stance.end - stance.start).toBeLessThan(framesOf(9));
	});

	it('Citlali C2 spans her SHIELD window — an onState buff has no duration of its own', async () => {
		// ⚠️ `shielded` is a State in the union that nothing ever puts into
		// `resolvedStates`; it resolves to shield WINDOWS. Matching only
		// `kind: 'state'` would leave this bar invisible exactly as it was.
		const [citlali, xingqiu] = await Promise.all([load('citlali'), load('xingqiu')]);
		const { rotation, team } = run('Citlali E ~20s > Xingqiu E', [citlali, xingqiu], {
			citlali: 2
		});
		const shield = rotation.windows.find(
			(w) => w.kind === 'shield' && w.characterId === 'citlali'
		)!;
		const bars = barsOf(team, 'citlali::char::onState::em');
		expect(bars).toHaveLength(1);
		expect(bars[0].start).toBe(shield.start);
		expect(bars[0].end).toBe(shield.end);
	});

	it('…and nothing below C2, since the constellation is the holder’s gate', async () => {
		const [citlali, xingqiu] = await Promise.all([load('citlali'), load('xingqiu')]);
		const { team } = run('Citlali E ~20s > Xingqiu E', [citlali, xingqiu], { citlali: 1 });
		expect(barsOf(team, 'citlali::char::onState')).toHaveLength(0);
	});
});

// ── onFieldDelay — "after the observed character has REMAINED on the field" ──
//
// Nicole's Methexis (2026-08-18). ⚓ The delay is per-RECEIVER, which is why it
// only means anything on a `target: 'active'` buff: a per-segment slice is the
// one scope that knows who is receiving and when they arrived.
describe('onFieldDelay — a buff that waits for the receiver to stay', () => {
	const load = async (id: string) =>
		(await import(`$lib/data/characters/${id}.json`)).default as unknown as CharacterData;
	/** [start, end] in seconds of every Guidance-of-Theosis slice a receiver got.
	 *  ⚠️ Read off the WINDOWS, not the projected rows: a row's bars carry the
	 *  effect's `stat` but not its `attribution`, and Nicole hands out more than
	 *  one ATK buff. */
	const guidance = (rotation: ReturnType<typeof run>['rotation'], receiverId: string) =>
		rotation.windows
			.filter(
				(w) =>
					w.kind === 'buff' &&
					(w as { receiverId?: string }).receiverId === receiverId &&
					((w as { effects?: { attribution?: string }[] }).effects ?? []).some((e) =>
						/Methexis/.test(e.attribution ?? '')
					)
			)
			.map((w) => [+(w.start / 60).toFixed(2), +(w.end / 60).toFixed(2)]);

	it('⚓ makes a non-Hexerei receiver wait 3s and a Hexerei receiver wait none', async () => {
		// THE ASK, in one assertion. Sucrose is Hexerei and Kaeya is not, so the
		// same buff from the same cast starts at each one's swap-in +0s and +3s.
		const [nicole, sucrose, kaeya] = await Promise.all([
			load('nicole'),
			load('sucrose'),
			load('kaeya')
		]);
		const { rotation } = run('Nicole E > Sucrose N5 N5 > Kaeya N5 N5', [nicole, sucrose, kaeya]);
		expect(guidance(rotation, 'sucrose')).toEqual([[0.65, 5.47]]);
		expect(guidance(rotation, 'kaeya')).toEqual([[8.6, 20]]);
	});

	it('⚓ the waiver is the RECEIVER’s faction, not a team count', async () => {
		// gcsim checks a bare `char.IsHexerei` with no GetHexereiCount() gate, so a
		// lone Hexerei teammate still skips the wait — ⛔ this is not `teamFaction`.
		// Two Hexerei members are in the party either way; what moves is WHO is
		// receiving.
		const [nicole, sucrose, kaeya] = await Promise.all([
			load('nicole'),
			load('sucrose'),
			load('kaeya')
		]);
		const { rotation } = run('Nicole E > Kaeya N5 N5 > Sucrose N5 N5', [nicole, sucrose, kaeya]);
		expect(guidance(rotation, 'kaeya')[0][0]).toBeGreaterThan(3);
		expect(guidance(rotation, 'sucrose')[0][0]).toBeLessThan(6.5);
	});

	it('drops a receiver who swaps in with less than the delay left on field', async () => {
		// The mechanic, not a rounding case: Nicole "observes" whoever is active and
		// upgrades them once they have STAYED. A one-swing visit never qualifies.
		const [nicole, kaeya, ganyu] = await Promise.all([
			load('nicole'),
			load('kaeya'),
			load('ganyu')
		]);
		const brief = run('Nicole E > Kaeya N5 N5 > Ganyu N1', [nicole, kaeya, ganyu]).rotation;
		expect(guidance(brief, 'ganyu')).toEqual([]);
		// ⚠️ AND the previous receiver must still end at their OWN swap-out. The
		// extension to the buff's end belongs to the last TRACK, not to the last
		// surviving segment — dropping Ganyu's slice used to promote Kaeya's and run
		// his Guidance straight through a swap-out that had already happened.
		const kaeyaSlice = guidance(brief, 'kaeya')[0];
		expect(kaeyaSlice[1]).toBeLessThan(20);
	});

	it('a same-character `>` is one stay — the wait does not restart at the join', async () => {
		// `Kaeya N5 > Kaeya N5` never leaves the field (run.ts, `carry`), so the
		// receiver qualifies 3s after the FIRST segment opened, as written in one —
		// and stays qualified across the join instead of waiting 3s again. One slice
		// per track, abutting, covering what the one-segment notation covers.
		const [nicole, kaeya] = await Promise.all([load('nicole'), load('kaeya')]);
		const [whole] = guidance(run('Nicole E > Kaeya N5 N5', [nicole, kaeya]).rotation, 'kaeya');
		const joined = guidance(
			run('Nicole E > Kaeya N5 > Kaeya N5', [nicole, kaeya]).rotation,
			'kaeya'
		);
		expect(joined).toHaveLength(2);
		expect(joined[0][0]).toBe(whole[0]);
		expect(joined[1][0]).toBe(joined[0][1]);
		expect(joined[1][1]).toBe(whole[1]);
	});

	it('⚓ C6 waives the wait for everyone — the same field, composed', async () => {
		const [nicole, kaeya] = await Promise.all([load('nicole'), load('kaeya')]);
		const c0 = run('Nicole E > Kaeya N5 N5', [nicole, kaeya]).rotation;
		const c6 = run('Nicole E > Kaeya N5 N5', [nicole, kaeya], { nicole: 6 }).rotation;
		expect(guidance(c0, 'kaeya')[0][0] - guidance(c6, 'kaeya')[0][0]).toBeCloseTo(3, 1);
	});
});

// ── state gates (§1.G, 2026-09-19) ──
//
// Until this round every buff pass evaluated `conditions` with an EMPTY state
// set, so a `state` gate was `null` and the pool kept it: a buff gated on
// `inStance` / `duringSummon` drew with the state down. The states now come
// from the parse's own final windows (`stateIndex.ts`). Hermetic holder: E is a
// 6s stance, Q leaves a 10s summon, and every gated effect sits on a passive.
describe('buff windows — state gates (§1.G)', () => {
	const inState = (state: string) => ({ type: 'state', state });
	const holder = (effects: Effect[]): CharacterData => {
		const c = mkChar('gated', 'Gated', { element: 'pyro' });
		c.abilities[1] = mkSkill('gated', { behavior: 'stance', duration: 6 });
		c.abilities[2] = mkBurst('gated', { summons: [{ label: 'Totem', duration: 10 }] });
		c.passives = [
			{ id: 'gated__passive__gates', name: 'Gates', abilityType: 'passive', effects }
		] as unknown as Ability[];
		return c;
	};
	const statsOf = (rotation: ReturnType<typeof run>['rotation'], id = 'gated'): string[] =>
		rotation.windows.flatMap((w) =>
			w.kind === 'buff' && w.characterId === id
				? w.effects.map((e) =>
						e.type === 'buff' ? `${e.stat}=${e.value}` : `shred=${(e as { value?: unknown }).value}`
					)
				: []
		);

	it('a cast gate is an entry test against a state some OTHER cast opened', () => {
		const c = holder([
			teamBuff({
				trigger: { type: 'onCast', ability: 'burst' },
				duration: 5,
				conditions: inState('inStance')
			})
		]);
		expect(statsOf(run('Gated Q', [c]).rotation)).toEqual([]);
		expect(statsOf(run('Gated E Q', [c]).rotation)).toEqual(['atk=20']);
		// The stance is 6s; a burst after it closed is cold again.
		expect(statsOf(run('Gated E ~7s Q', [c]).rotation)).toEqual([]);
	});

	it('⚓ a state the cast ITSELF opens is neither up nor down — both readings draw', () => {
		// Skirk's A4 (`inStance` on the E that opens the stance) means "after";
		// Varesa's C4 (`not nightsoulBlessing` on the Q that opens it) means
		// "before". No instant serves both, so the self-opened window answers null.
		const c = holder([
			teamBuff({ stat: 'em', conditions: inState('inStance') }),
			teamBuff({ stat: 'def', conditions: { type: 'not', condition: inState('inStance') } })
		]);
		expect(statsOf(run('Gated E', [c]).rotation).sort()).toEqual(['def=20', 'em=20']);
	});

	it('tiers of one stat resolve to the tier whose state is up (dedupe after conditions)', () => {
		const tier = (value: number, conditions: unknown) =>
			teamBuff({ trigger: { type: 'onCast', ability: 'burst' }, duration: 5, value, conditions });
		const c = holder([
			tier(10, { type: 'not', condition: inState('inStance') }),
			tier(30, inState('inStance'))
		]);
		expect(statsOf(run('Gated Q', [c]).rotation)).toEqual(['atk=10']);
		expect(statsOf(run('Gated E Q', [c]).rotation)).toEqual(['atk=30']);
	});

	it('a hit gate reads the holder at the HIT: duringSummon up, down, and expired', () => {
		const c = holder([
			teamBuff({
				target: 'self',
				trigger: { type: 'onHit', abilityType: 'normal' },
				duration: 5,
				conditions: inState('duringSummon')
			})
		]);
		expect(statsOf(run('Gated N1', [c]).rotation)).toEqual([]);
		expect(statsOf(run('Gated Q N1', [c]).rotation)).toEqual(['atk=20']);
		expect(statsOf(run('Gated Q ~11s N1', [c]).rotation)).toEqual([]);
	});

	it('a reaction gate reads the HOLDER at the reaction, off field included', () => {
		const shred = {
			type: 'resShred',
			target: 'enemy',
			trigger: { type: 'onReaction', reaction: 'vaporize', source: 'team' },
			duration: 6,
			source: 'character',
			element: 'pyro',
			value: -20,
			conditions: inState('duringSummon')
		} as unknown as Effect;
		const c = holder([shred]);
		const reactor = mkChar('reactor', 'Reactor', { element: 'hydro' });
		const cold = run('Gated E > Reactor E', [c, reactor]).rotation;
		expect(cold.events.some((e) => e.kind === 'reaction')).toBe(true);
		expect(statsOf(cold)).toEqual([]);
		const live = run('Gated Q > Reactor E', [c, reactor]).rotation;
		expect(live.events.some((e) => e.kind === 'reaction')).toBe(true);
		expect(statsOf(live)).toEqual(['shred=-20']);
	});

	it('⚓ the LIVE stack dispatchers share the closed world — a `not state` gate can fire', () => {
		// They demand a definitive `true`, so with no negated set a `not(state)`
		// gate never fired at all. Lohen's shape: a count gained inside the stance
		// and cleared by the skill cast made OUTSIDE it (measured on main: the
		// clear never ran and his second Masterstroke got one special cast, not 3).
		const stack = (type: string, ability: string, conditions: unknown, extra: object) =>
			({
				type,
				target: 'self',
				trigger: { type: 'onCast', ability },
				key: 'inStanceCasts',
				conditions,
				...extra
			}) as unknown as Effect;
		const c = holder([
			stack('gainStacks', 'burst', inState('inStance'), { amount: 1, max: 9 }),
			stack(
				'consumeStacks',
				'skill',
				{ type: 'not', condition: inState('inStance') },
				{ amount: 'all' }
			)
		]);
		c.abilities[2] = mkBurst('gated', { cooldown: 2 });
		const { rotation } = run('Gated E Q ~9s E Q', [c]);
		const counts = rotation.events.flatMap((e) =>
			e.kind === 'cast' && e.ability === 'burst' ? [e.stackContext?.get('inStanceCasts') ?? 0] : []
		);
		expect(counts).toEqual([1, 1]);
	});

	it('⚠️ closed world ONLY for states the holder can open — an untracked gate stays optimistic', () => {
		// `afterSkill` has no window anywhere, and this holder never opens
		// `nightsoulBlessing`. Negating either would silently delete the effect.
		const c = holder([
			teamBuff({ stat: 'em', conditions: inState('afterSkill') }),
			teamBuff({ stat: 'def', conditions: inState('nightsoulBlessing') })
		]);
		expect(statsOf(run('Gated E', [c]).rotation).sort()).toEqual(['def=20', 'em=20']);
	});
});

// ── a cast hit names the ability the PARSE resolved (cast-binding round, 2026-09-19) ──
//
// `resolveCastContext` took the unconditioned base ability whatever was cast,
// so a state-gated SIBLING on the same token was invisible to a trigger filter:
// `filter.abilityName` on a cast hit could only ever name the base. It reads
// `CastEvent.abilityId` now — the binding an `onHit` effect on a passive or a
// constellation needs to fire off ONE of two skills that share `E`.
describe('buff windows — a cast hit binds to the resolved ability', () => {
	const bound = (abilityName: string, stat: string): Effect =>
		teamBuff({
			target: 'self',
			stat,
			duration: 5,
			trigger: { type: 'onHit', abilityType: 'skill', filter: { abilityName } }
		});
	it('the opener and its in-stance sibling fire their own effects, not each other’s', () => {
		const c = mkChar('twin', 'Twin');
		c.abilities[1] = mkSkill('twin', { name: 'Opener', behavior: 'stance', duration: 6 });
		c.abilities.push({
			...mkSkill('twin', { name: 'Sibling', cooldown: 0 }),
			id: 'twin__skill__sibling',
			conditions: { type: 'state', state: 'inStance' }
		} as unknown as Ability);
		c.passives = [
			{
				id: 'twin__passive__bound',
				name: 'Bound',
				abilityType: 'passive',
				effects: [bound('Opener', 'atk'), bound('Sibling', 'em')]
			}
		] as unknown as Ability[];
		const { rotation } = run('Twin E E', [c]);
		const casts = rotation.events.flatMap((e) => (e.kind === 'cast' ? [e] : []));
		expect(casts.map((e) => e.abilityId)).toEqual(['twin__skill__cast', 'twin__skill__sibling']);
		const byCast = (id: number) =>
			rotation.windows.flatMap((w) =>
				w.kind === 'buff' && w.sourceCastId === id
					? w.effects.map((e) => (e.type === 'buff' ? e.stat : ''))
					: []
			);
		expect(byCast(casts[0].id)).toEqual(['atk']);
		expect(byCast(casts[1].id)).toEqual(['em']);
	});
});

// ── a stack from TAKING THE FIELD (swap-in stacks round, 2026-09-19) ──
//
// Neuvillette C1's shape: the A1 key lives in the rotation-wide onReaction
// accumulator (its first grant is a team-sourced reaction), and C1 adds one
// stack of the SAME key when he takes the field. The grant writes the key's
// HOME — a stack put in the fresh segment pool is overwritten by the next
// settle's sync — and a repeat swap-in refreshes its own stack, never adds one.
describe('gainStacks onSwapIn — written to the key’s home', () => {
	const holder = (): CharacterData => {
		const c = mkChar('judge', 'Judge', { element: 'hydro' });
		const stack = (trigger: unknown, conditions?: unknown) => ({
			type: 'gainStacks',
			target: 'self',
			trigger,
			key: 'glory',
			amount: 1,
			max: 3,
			lifetime: 30,
			...(conditions ? { conditions } : {})
		});
		c.passives = [
			{
				id: 'judge__passive__a1',
				name: 'A1',
				abilityType: 'passive',
				effects: [stack({ type: 'onReaction', reaction: 'vaporize', source: 'team' })]
			}
		] as unknown as Ability[];
		c.constellations = [
			{
				id: 'judge__constellation__c1',
				name: 'C1',
				abilityType: 'constellation',
				constellationLevel: 1,
				effects: [stack({ type: 'onSwapIn' }, { type: 'constellation', level: 1 })]
			}
		] as unknown as CharacterData['constellations'];
		return c;
	};
	const glory = (notation: string, cLevel: number, mate: CharacterData): (number | undefined)[] => {
		const { rotation } = run(notation, [holder(), mate], { judge: cLevel });
		return rotation.events.flatMap((e) =>
			e.kind === 'cast' && e.characterId === 'judge' ? [e.stackContext?.get('glory')] : []
		);
	};
	const mate = mkChar('mate', 'Mate', { element: 'pyro' });

	it('C1 gives one stack on taking the field — the rotation’s first character included', () => {
		expect(glory('Judge E', 0, mate)).toEqual([0]);
		expect(glory('Judge E', 1, mate)).toEqual([1]);
		expect(glory('Mate N1 > Judge E', 1, mate)).toEqual([1]);
	});

	it('⚓ taking the field again REFRESHES that stack, it does not add a second', () => {
		expect(glory('Mate N1 > Judge E > Mate N1 ~9s > Judge E', 1, mate)).toEqual([1, 1]);
	});

	it('and it shares the key with the reaction stacks it sits beside', () => {
		// Mate's Pyro cast, then Judge's Hydro cast vaporizes: one reaction stack.
		// At C1 the swap-in stack is already there when the cast is snapshotted.
		const c0 = glory('Mate E > Judge E ~1s E', 0, mate);
		const c1 = glory('Mate E > Judge E ~1s E', 1, mate);
		expect(c1.map((n, i) => (n ?? 0) - (c0[i] ?? 0))).toEqual(c0.map(() => 1));
	});
});

// An `onHit` buff whose trigger names a party `source` is anchored on the
// rotation-wide hit stream, not on the holder's own casts (cross-character
// onHit round, 2026-09-21). Before it, `source` was unread and the bar drew at
// the holder's own E and Q — for `'others'`, exactly the hits it excludes.
describe('onHit buffs that listen to the party’s hits', () => {
	const selfOnHit = (trigger: Record<string, unknown>, extra: Record<string, unknown> = {}) =>
		teamBuff({
			target: 'self',
			stat: 'em',
			value: 100,
			duration: 4,
			trigger: { type: 'onHit', ...trigger },
			...extra
		});
	const listener = (effect: Effect, skill: Record<string, unknown> = {}): CharacterData => {
		const c = mkChar('ear', 'Ear', { element: 'anemo' });
		c.abilities[1] = mkSkill('ear', skill);
		c.passives = [
			{ id: 'ear__passive__echo', name: 'Echo', abilityType: 'passive', effects: [effect] }
		] as unknown as Ability[];
		return c;
	};
	const mate = (skill: Record<string, unknown> = {}): CharacterData => {
		const c = mkChar('mate', 'Mate', { element: 'pyro' });
		c.abilities[1] = mkSkill('mate', skill);
		return c;
	};
	const turret = {
		summons: [
			{
				label: 'Turret',
				duration: 12,
				effects: [
					{
						type: 'damage',
						trigger: { type: 'summonTick', interval: 2 },
						element: 'pyro',
						scaling: 100,
						stat: 'atk'
					}
				]
			}
		]
	};
	const echo = (r: ReturnType<typeof run>) => r.received.filter((row) => row.characterId === 'ear');
	const mateCastAt = (r: ReturnType<typeof run>): number =>
		r.rotation.events.find((e) => e.kind === 'cast' && e.characterId === 'mate')!.time;

	it('`others`: fires off the teammate’s hit and ⛔ not off the holder’s own casts', () => {
		const r = run('Ear E Q > Mate E', [listener(selfOnHit({ source: 'others' })), mate()]);
		const rows = echo(r);
		expect(rows).toHaveLength(1);
		// Named after the hosting passive: the bar is no cast's of the holder's.
		expect(rows[0].sourceLabel).toBe('Ear Echo');
		expect(rows[0].bars).toHaveLength(1);
		expect(rows[0].bars[0].start).toBe(mateCastAt(r));
		expect(rows[0].bars[0].end).toBe(mateCastAt(r) + framesOf(4));
		// Seeded negative: nobody else hits, nothing draws.
		expect(echo(run('Ear E Q', [listener(selfOnHit({ source: 'others' })), mate()]))).toEqual([]);
	});

	it('`others` hears a summon’s ticks; `active` refuses them', () => {
		const heard = echo(
			run('Mate E > Ear N1 ~10s', [listener(selfOnHit({ source: 'others' })), mate(turret)])
		);
		// Cast hit + the ticks, each inside the last one's 4s: one fused bar.
		expect(heard[0].bars).toHaveLength(1);
		expect(heard[0].bars[0].end - heard[0].bars[0].start).toBeGreaterThan(framesOf(10));

		const refused = echo(
			run('Mate E > Ear N1 ~10s', [
				listener(selfOnHit({ source: 'active', damageType: 'elemental' })),
				mate(turret)
			])
		);
		// Only the cast's own hit — the active character's — and its 4s.
		expect(refused[0].bars).toHaveLength(1);
		expect(refused[0].bars[0].end - refused[0].bars[0].start).toBe(framesOf(4));
	});

	it('`team` hears the holder too, and draws once — the cast pool no longer sees it', () => {
		const r = run('Ear E', [listener(selfOnHit({ source: 'team' })), mate()]);
		const wins = r.rotation.windows.filter((w) => w.kind === 'buff' && w.characterId === 'ear');
		expect(wins).toHaveLength(1);
		expect(wins[0].kind === 'buff' && wins[0].source).toEqual({
			type: 'character',
			trigger: 'teamHit',
			hostLabel: 'Echo'
		});
	});

	it('the holder’s STATE is read at the teammate’s hit', () => {
		const gated = () =>
			listener(
				selfOnHit({ source: 'others' }, { conditions: { type: 'state', state: 'inStance' } }),
				{ behavior: 'stance', duration: 6 }
			);
		expect(echo(run('Ear E > Mate E', [gated(), mate()]))).toHaveLength(1);
		// Same hit with the stance down: cold.
		expect(echo(run('Mate E', [gated(), mate()]))).toEqual([]);
		expect(echo(run('Ear E ~7s > Mate E', [gated(), mate()]))).toEqual([]);
	});

	it('an element LIST is one effect and one `procCooldown` clock', () => {
		const picky = (element: unknown) =>
			listener(selfOnHit({ source: 'others', filter: { element } }, { procCooldown: 3 }));
		// Pyro is on the list; Mate's ticks land every 2s, the clock admits every other.
		const r = run('Mate E > Ear N1 ~10s', [picky(['pyro', 'hydro']), mate(turret)]);
		const fires = r.rotation.windows.filter((w) => w.kind === 'buff' && w.characterId === 'ear');
		const starts = fires.map((w) => w.start);
		expect(starts.length).toBeGreaterThan(1);
		for (let i = 1; i < starts.length; i++)
			expect(starts[i] - starts[i - 1]).toBeGreaterThanOrEqual(framesOf(3));
		// Off the list: nothing.
		expect(echo(run('Mate E', [picky(['hydro', 'cryo']), mate()]))).toEqual([]);
	});
});

// A `consumeStacks` fired by a TEAMMATE's hit spends the key in the container
// it lives in (2026-09-21). It used to write `onHitStacks` whatever the key, so
// a rotation-scoped pool seeded by the holder's own cast — Illuga's
// Nightingale's Song, spent by the active character's Geo hits — was never
// drained by anyone but the holder.
describe('consumeStacks on a teammate’s hit — spent at the key’s home', () => {
	const holder = (): CharacterData => {
		const c = mkChar('singer', 'Singer', { element: 'hydro' });
		c.abilities[2] = mkBurst('singer', {
			effects: [
				{
					type: 'gainStacks',
					target: 'self',
					trigger: { type: 'onCast', ability: 'burst' },
					key: 'song',
					amount: 5,
					max: 5,
					scope: 'rotation'
				},
				{
					type: 'consumeStacks',
					target: 'self',
					trigger: { type: 'onHit', source: 'active', filter: { element: 'pyro' } },
					conditions: { type: 'stacks', key: 'song', min: 1 },
					key: 'song',
					amount: 1
				}
			]
		});
		return c;
	};
	const songAtLastCast = (notation: string, mate: CharacterData): number | undefined => {
		const { rotation } = run(notation, [holder(), mate]);
		const casts = rotation.events.flatMap((e) =>
			e.kind === 'cast' && e.characterId === 'singer' ? [e] : []
		);
		return casts[casts.length - 1].stackContext?.get('song');
	};

	it('two Pyro casts from the active teammate spend two', () => {
		const pyro = mkChar('mate', 'Mate', { element: 'pyro' });
		expect(songAtLastCast('Singer Q > Mate E ~8s E > Singer E', pyro)).toBe(3);
	});

	it('⛔ a hit the filter refuses spends nothing', () => {
		const cryo = mkChar('mate', 'Mate', { element: 'cryo' });
		expect(songAtLastCast('Singer Q > Mate E ~8s E > Singer E', cryo)).toBe(5);
	});
});

// `whileState` — a buff that exists only while its HOLDER is in a state
// (event-ended buffs round, 2026-09-21). The drawn window is the intersection of
// the trigger's window with the holder's state windows, which a `state`
// CONDITION — an entry test — cannot say: it lets `duration` run on.
describe('whileState — a buff window clipped to the holder’s state', () => {
	const stanceHolder = (effects: Effect[], where: 'skill' | 'passive' = 'skill'): CharacterData => {
		const c = mkChar('bound', 'Bound', { element: 'anemo' });
		c.abilities[1] = mkSkill('bound', {
			behavior: 'stance',
			duration: 10,
			terminatesOnSwap: true,
			...(where === 'skill' ? { effects } : {})
		});
		if (where === 'passive')
			c.passives = [
				{ id: 'bound__passive__p', name: 'Pact', abilityType: 'passive', effects }
			] as unknown as Ability[];
		return c;
	};
	const selfBuff = (extra: Record<string, unknown> = {}) =>
		teamBuff({ target: 'self', duration: 12, ...extra });
	const mate = () => mkChar('mate', 'Mate', { element: 'pyro' });
	const barsOf = (r: ReturnType<typeof run>, id = 'bound') =>
		r.received.filter((row) => row.characterId === id).flatMap((row) => row.bars);
	const stanceOf = (r: ReturnType<typeof run>) =>
		r.rotation.windows.find((w) => w.kind === 'state' && w.name === 'inStance')!;

	it('loses its END to a stance a swap cut short — and the unbound twin does not', () => {
		const bound = run('Bound E N1 > Mate N1', [
			stanceHolder([selfBuff({ whileState: 'inStance' })]),
			mate()
		]);
		const stance = stanceOf(bound);
		expect(stance.end).toBeLessThan(framesOf(10));
		expect(barsOf(bound)).toHaveLength(1);
		expect(barsOf(bound)[0].end).toBe(stance.end);
		// The bar keeps the effect's LENGTH for the tooltip, and the cut end is not
		// a natural one.
		expect(barsOf(bound)[0].duration).toBe(framesOf(12));
		expect(barsOf(bound)[0].naturalEnd).toBe(framesOf(12));

		const free = run('Bound E N1 > Mate N1', [stanceHolder([selfBuff()]), mate()]);
		expect(barsOf(free)[0].end).toBe(framesOf(12));
	});

	it('runs to the state’s own end when nothing cuts it', () => {
		const r = run('Bound E ~12s', [stanceHolder([selfBuff({ whileState: 'inStance' })]), mate()]);
		expect(barsOf(r)[0].end).toBe(framesOf(10));
	});

	it('loses its START when the trigger came before the state — a teammate’s hit, then the stance', () => {
		const effect = selfBuff({
			whileState: 'inStance',
			duration: 20,
			trigger: { type: 'onHit', source: 'others' }
		});
		const r = run('Mate E > Bound E ~3s', [stanceHolder([effect], 'passive'), mate()]);
		const stance = stanceOf(r);
		expect(stance.start).toBeGreaterThan(0);
		expect(barsOf(r)).toHaveLength(1);
		expect(barsOf(r)[0].start).toBe(stance.start);
		// No stance at all: the status is up and nothing is drawn.
		expect(barsOf(run('Mate E ~3s', [stanceHolder([effect], 'passive'), mate()]))).toEqual([]);
	});

	it('splits a window whose effects disagree — the unbound stat keeps its span', () => {
		const r = run('Bound E N1 > Mate N1', [
			stanceHolder([selfBuff({ whileState: 'inStance' }), selfBuff({ stat: 'em' })]),
			mate()
		]);
		const stance = stanceOf(r);
		const wins = r.rotation.windows.flatMap((w) =>
			w.kind === 'buff' && w.characterId === 'bound' ? [w] : []
		);
		const endOf = (stat: string) =>
			wins.find((w) => w.effects.some((e) => e.type === 'buff' && e.stat === stat))!.end;
		expect(endOf('atk')).toBe(stance.end);
		expect(endOf('em')).toBe(framesOf(12));
		// Ids stay unique and in emission order.
		const ids = r.rotation.windows.flatMap((w) => (w.kind === 'buff' ? [w.id] : []));
		expect(ids).toEqual(ids.map((_, i) => i));
	});
});

// A spend that EMPTIES its key closes a named state of the holder's — Illuga's
// Oriole-Song ends when her Nightingale's Song is spent.
describe('consumeStacks.closesStateWhenEmpty', () => {
	const holder = (amount: number): CharacterData => {
		const c = mkChar('singer', 'Singer', { element: 'hydro' });
		c.abilities[2] = mkBurst('singer', {
			opensTransientState: { state: 'orioleSong', duration: 20 },
			effects: [
				{
					type: 'gainStacks',
					target: 'self',
					trigger: { type: 'onCast', ability: 'burst' },
					key: 'song',
					amount,
					max: amount,
					scope: 'rotation'
				},
				{
					type: 'consumeStacks',
					target: 'self',
					trigger: { type: 'onHit', source: 'active', filter: { element: 'pyro' } },
					conditions: { type: 'state', state: 'orioleSong' },
					key: 'song',
					amount: 1,
					closesStateWhenEmpty: 'orioleSong'
				},
				teamBuff({
					trigger: { type: 'onCast', ability: 'burst' },
					duration: 20,
					whileState: 'orioleSong'
				})
			]
		});
		return c;
	};
	const pyro = () => mkChar('mate', 'Mate', { element: 'pyro' });
	const songOf = (r: ReturnType<typeof run>) =>
		r.rotation.windows.find((w) => w.kind === 'state' && w.name === 'orioleSong')!;

	it('the hit that takes the last stack ends the state, and the bound bar with it', () => {
		const r = run('Singer Q > Mate E ~8s E ~8s E', [holder(2), pyro()]);
		const secondHit = r.rotation.events.filter(
			(e) => e.kind === 'cast' && e.characterId === 'mate'
		)[1].time;
		expect(songOf(r).end).toBe(secondHit);
		expect(r.team[0].bars).toHaveLength(1);
		expect(r.team[0].bars[0].end).toBe(secondHit);
	});

	it('⛔ a pool that is not emptied leaves the state its full length', () => {
		const r = run('Singer Q > Mate E ~8s E', [holder(5), pyro()]);
		expect(songOf(r).end).toBe(framesOf(20));
		expect(r.team[0].bars[0].end).toBe(framesOf(20));
	});
});

describe('an onHit buff on a swing keeps its own procCooldown', () => {
	// Arlecchino C2: +20% All Elemental and Physical RES for 15s off a Charged
	// Attack, once every 10s (gcsim cons.go c2IcdKey). The block surface drew one
	// bar per landing until the Mirrors round; her second C lands 311f after the
	// first, well inside the ICD.
	const modules = import.meta.glob<{ default: CharacterData }>('$lib/data/characters/*.json', {
		eager: true
	});
	const arle = Object.values(modules).find((m) => m.default.id === 'arlecchino')!.default;
	it('a second Charged Attack inside 10s draws no second bar', () => {
		const r = parseNotation(
			'Arlecchino E N3 C Q N3 E N2 C',
			(n) => (n === arle.name ? arle : null),
			8,
			{
				arlecchino: 2
			}
		);
		const fromSwings = r.windows.filter(
			(w) =>
				w.kind === 'buff' &&
				w.source?.type === 'character' &&
				w.source.trigger === 'block' &&
				w.effects.some((fx) => fx.type === 'buff' && fx.stat === 'allElementalRes')
		);
		expect(fromSwings).toHaveLength(1);
	});
});

describe("Diona C6 under the Witch's Revelation: the Radiance block splits by enabler", () => {
	// gcsim #3254 `diona/cons.go` c6: Radiance: Stellar-Conduct gives Superconduct +
	// Stellar-Conduct +40%; Radiance: Stellar Swirl gives Cryo Swirl + Stellar Swirl
	// +40%. Vesna enables Stellar Swirl alone; Sandrone enables both.
	const modules = import.meta.glob<{ default: CharacterData }>('$lib/data/characters/*.json', {
		eager: true
	});
	const byName = new Map(Object.values(modules).map((m) => [m.default.name, m.default]));
	const lookup = (n: string) => byName.get(n) ?? null;
	const reactionBonuses = (partner: string) => {
		const team = ['Diona', partner].map(lookup);
		const r = parseNotation(`Diona Q > ${partner} E`, lookup, 8, { diona: 6 }, {}, team);
		return [
			...new Set(
				r.windows.flatMap((w) =>
					w.kind === 'buff' && w.characterId === 'diona'
						? w.effects.flatMap((fx) =>
								fx.type === 'buff' && fx.stat.endsWith('ReactionBonus') ? [fx.stat] : []
							)
						: []
				)
			)
		].sort();
	};

	it('a Stellar Swirl enabler draws the Cryo Swirl and Stellar Swirl lines only', () => {
		expect(reactionBonuses('Vesna')).toEqual([
			'cryoSwirlReactionBonus',
			'stellarSwirlReactionBonus'
		]);
	});

	it('an enabler of both draws only the Swirl lines until a field stands', () => {
		expect(reactionBonuses('Sandrone')).toEqual([
			'cryoSwirlReactionBonus',
			'stellarSwirlReactionBonus'
		]);
	});
});

// Vodyanitsa's A1: a swirl while Song of Ages Past stands (her Horn's life)
// opens a Radiance: Stellar Swirl 4s longer, and the buffs that last as long as
// that Radiance follow it (gcsim PR #3274 asc.go a1OnSkill, stellarswirl.go).
describe('Radiance: Stellar Swirl under Song of Ages Past', () => {
	const modules = import.meta.glob<{ default: CharacterData }>('$lib/data/characters/*.json', {
		eager: true
	});
	const byName = new Map(Object.values(modules).map((m) => [m.default.name, m.default]));
	const lookup = (n: string) => byName.get(n) ?? null;
	const party = ['Vodyanitsa', 'Vesna', 'Xingqiu', 'Qiqi'].map(lookup);
	/** Each swirl's Radiance, and the span of every bar that lasts for it. */
	const radiance = (notation: string) => {
		const r = parseNotation(notation, lookup, 8, {}, {}, party);
		const swirls = r.events.filter((e) => e.kind === 'reaction' && e.reaction === 'stellarSwirl');
		const bars = r.windows.filter(
			(w): w is Extract<typeof w, { kind: 'buff' }> =>
				w.kind === 'buff' && w.effects.some((fx) => fx.lastsForSwirlRadiance)
		);
		return {
			swirls: swirls.map((e) => (e.kind === 'reaction' ? e.radianceEnd! - e.time : 0)),
			bars: [...new Set(bars.map((w) => `${w.characterId}:${w.end - w.start}`))].sort()
		};
	};

	it('runs 12s for a swirl inside the Song', () => {
		expect(radiance('Qiqi E > Vodyanitsa E > Vesna E')).toEqual({
			swirls: [framesOf(12)],
			bars: [`qiqi:${framesOf(12)}`, `vesna:${framesOf(12)}`]
		});
	});

	it('runs 8s with no Song, and once it has ended', () => {
		const eight = { swirls: [framesOf(8)], bars: [`qiqi:${framesOf(8)}`, `vesna:${framesOf(8)}`] };
		expect(radiance('Qiqi E > Vesna E')).toEqual(eight);
		expect(radiance('Vodyanitsa E ~17s > Qiqi E > Vesna E')).toEqual(eight);
	});
});

describe('Radiance: Stellar-Conduct against the Polestar Field', () => {
	const modules = import.meta.glob<{ default: CharacterData }>('$lib/data/characters/*.json', {
		eager: true
	});
	const byName = new Map(Object.values(modules).map((m) => [m.default.name, m.default]));
	const lookup = (n: string) => byName.get(n) ?? null;
	type Buff = Extract<ReturnType<typeof parseNotation>['windows'][number], { kind: 'buff' }>;
	const parse = (notation: string, cons: Record<string, number>, names: string[]) =>
		parseNotation(notation, lookup, 8, cons, {}, names.map(lookup));
	const barsOf = (r: ReturnType<typeof parse>, holder: string, stat: string) =>
		r.windows.filter(
			(w): w is Buff =>
				w.kind === 'buff' &&
				w.characterId === holder &&
				w.effects.some((fx) => fx.type === 'buff' && fx.stat === stat)
		);
	const prisms = (r: ReturnType<typeof parse>) =>
		r.windows.filter((w) => w.kind === 'gadget' && w.gadget === 'prism');
	const opener = 'Sandrone E > Fischl E > Sandrone N1 > Fischl N1';

	// gcsim `cyno/cons.go` c1RevelationOnPactsworn: asked once, on entering Pactsworn.
	describe("Cyno's Together We Rise", () => {
		const team = ['Cyno', 'Sandrone', 'Fischl'];
		const togetherWeRise = (r: ReturnType<typeof parse>) =>
			barsOf(r, 'cyno', 'em').filter((w) =>
				w.effects.some((fx) => fx.type === 'buff' && fx.value === 200)
			);
		it('needs a field standing at the burst', () => {
			const r = parse('Cyno Q', { cyno: 2 }, team);
			expect(prisms(r)).toHaveLength(0);
			expect(togetherWeRise(r)).toHaveLength(0);
			expect(barsOf(r, 'cyno', 'stellarConductReactionBonus')).toHaveLength(0);
		});

		it('runs its whole length once granted, past the end of the field', () => {
			const r = parse(`${opener} > Cyno Q > Fischl N1`, { cyno: 2 }, team);
			const [field] = prisms(r);
			const bars = barsOf(r, 'cyno', 'stellarConductReactionBonus');
			expect(field).toBeDefined();
			expect(bars.length).toBeGreaterThan(0);
			expect(togetherWeRise(r).length).toBeGreaterThan(0);
			const last = Math.max(...bars.map((w) => w.end));
			expect(last).toBeGreaterThan(field.end);
		});
	});

	// gcsim `diona/cons.go` c6: getRadiance() re-asked every 30f across the burst.
	describe("Diona's C6", () => {
		const team = ['Diona', 'Sandrone', 'Fischl'];
		it('draws only inside the field, when the field opens after the burst', () => {
			const r = parse(`Diona Q > ${opener}`, { diona: 6 }, team);
			const [field] = prisms(r);
			expect(field).toBeDefined();
			for (const stat of ['stellarConductReactionBonus', 'superConductReactionBonus']) {
				const bars = barsOf(r, 'diona', stat);
				expect(bars.length).toBeGreaterThan(0);
				expect(Math.min(...bars.map((w) => w.start))).toBeGreaterThanOrEqual(field.start);
				expect(Math.max(...bars.map((w) => w.end))).toBeLessThanOrEqual(field.end);
			}
		});

		it('leaves the Elemental Mastery branch on the burst window', () => {
			const r = parse('Diona Q > Sandrone E', { diona: 6 }, team);
			expect(prisms(r)).toHaveLength(0);
			expect(barsOf(r, 'diona', 'em').length).toBeGreaterThan(0);
			expect(barsOf(r, 'diona', 'superConductReactionBonus')).toHaveLength(0);
		});
	});
});

describe("Mizuki C2 under the Witch's Revelation: the RES shred is the stance's own span", () => {
	// gcsim #3208 `mizuki/cons.go` c2ShredTask: −20% Pyro/Hydro/Cryo/Electro/Anemo
	// RES on nearby opponents, re-applied every 0.7s while Dreamdrifter is active.
	const modules = import.meta.glob<{ default: CharacterData }>('$lib/data/characters/*.json', {
		eager: true
	});
	const byName = new Map(Object.values(modules).map((m) => [m.default.name, m.default]));
	const lookup = (n: string) => byName.get(n) ?? null;
	const MZ = 'yumemizuki_mizuki';
	const parse = (n: string, c: number) => parseNotation(n, lookup, 8, { [MZ]: c });
	const shreds = (r: ReturnType<typeof parse>) =>
		r.windows.filter(
			(w): w is Extract<typeof w, { kind: 'buff' }> =>
				w.kind === 'buff' &&
				w.characterId === MZ &&
				w.debuff === true &&
				w.effects.some((fx) => fx.type === 'resShred')
		);
	const stance = (r: ReturnType<typeof parse>) =>
		r.windows.find((w) => w.kind === 'state' && w.characterId === MZ && w.name === 'inStance')!;

	it('follows the stance through its A1 extensions, as one bar of five elements', () => {
		// Diluc's Pyro gives the cloud Swirls to extend on: the stance runs 10s.
		const r = parse('Diluc E > Yumemizuki Mizuki E > Diluc E', 2);
		const [w] = shreds(r);
		const s = stance(r);
		expect(shreds(r)).toHaveLength(1);
		expect([w.start, w.end]).toEqual([s.start, s.end]);
		expect(s.end - s.start).toBe(600);
		expect(w.effects.flatMap((fx) => (fx.type === 'resShred' ? [fx.element] : [])).sort()).toEqual([
			'anemo',
			'cryo',
			'electro',
			'hydro',
			'pyro'
		]);
	});

	it('ends where the player ends the stance, and is absent below C2', () => {
		const r = parse('Diluc E > Yumemizuki Mizuki E ~2s > Diluc E', 2);
		expect(shreds(r)[0].end).toBe(stance(r).end);
		expect(shreds(parse('Diluc E > Yumemizuki Mizuki E > Diluc E', 1))).toHaveLength(0);
	});
});

describe('Nicole A1 Methexis: the observation upgrades teammates, never Nicole', () => {
	// Kit: "continuously observe the OTHER current active party members"; gcsim
	// #3259 `nicole/asc.go` a1Init returns when the incoming character is Nicole.
	// (Nicole's own Guidance comes from A4 Philokalia, a separate self effect.)
	const modules = import.meta.glob<{ default: CharacterData }>('$lib/data/characters/*.json', {
		eager: true
	});
	const byName = new Map(Object.values(modules).map((m) => [m.default.name, m.default]));
	const lookup = (n: string) => byName.get(n) ?? null;
	const guidanceReceivers = (n: string) =>
		[
			...new Set(
				parseNotation(n, lookup, 8).windows.flatMap((w) =>
					w.kind === 'buff' &&
					w.characterId === 'nicole' &&
					w.effects.some(
						(fx) =>
							fx.type === 'buff' && fx.target === 'active' && fx.stat === 'atk' && fx.value === 300
					)
						? [w.receiverId]
						: []
				)
			)
		].sort();

	it('reaches the teammate after 3s on field, and not Nicole while she stays out', () => {
		expect(guidanceReceivers('Nicole E N3 ~4s > Bennett N3 ~4s > Nicole N3 ~4s')).toEqual([
			'bennett'
		]);
	});
});

describe('Linnea C1: each Lunar-Crystallize spends one Field Catalog stack', () => {
	// gcsim `linnea/cons.go` c1Init: the pool lives on Linnea, 6 stacks
	// from her skill for 10s; every Lunar-Crystallize hit spends one
	// (`consumeStacks`, two at C6) and draws the DEF bonus only while one is
	// left (`applyStacks` returns at `c1Stacks <= 0`).
	const modules = import.meta.glob<{ default: CharacterData }>('$lib/data/characters/*.json', {
		eager: true
	});
	const byName = new Map(Object.values(modules).map((m) => [m.default.name, m.default]));
	const lookup = (n: string) => byName.get(n) ?? null;
	const team = ['Columbina', 'Linnea', 'Ningguang'].map(lookup);
	const notation = 'Columbina E > Linnea E > Ningguang N1 N2 N3 N1 N2 N3 N1 N2 N3 N1 N2 N3';
	const barStarts = (cons: Record<string, number>) =>
		parseNotation(notation, lookup, 8, cons, {}, team)
			.windows.filter(
				(w) =>
					w.kind === 'buff' &&
					w.effects.some((fx) => fx.type === 'buff' && fx.stat === 'lunarCrystallizeFlatDmg')
			)
			.map((w) => w.start);

	it('six stacks draw six bars, five on reactions and one on a Heavy, and none after', () => {
		// Linnea's E lands its grant at 34f, and Lumi appears at 96f. The
		// Lunar-Crystallize at 92f leaves a Moondrift standing for that, so she
		// opens on a Heavy Overdrive Hammer at 143f, which is Lunar-Crystallize
		// damage too, and her Pound follows at 205f.
		expect(barStarts({ linnea: 1 })).toEqual([92, 143, 158, 205, 290, 356]);
	});

	it('at C6, eighteen stacks spent two at a time draw nine bars, two of them on a Heavy', () => {
		expect(barStarts({ linnea: 6 })).toEqual([92, 143, 158, 205, 290, 356, 454, 488, 537]);
	});

	it('Million Ton Crush spends up to five (ten at C6)', () => {
		const run = (level: number) =>
			parseNotation('Linnea E E E E E', lookup, 8, { linnea: level }, {}, team).windows.filter(
				(w) =>
					w.kind === 'buff' &&
					w.receiverId === 'linnea' &&
					w.effects.some((fx) => fx.type === 'buff' && fx.stat === 'lunarCrystallizeFlatDmg')
			);
		const value = (level: number) => {
			const [w, ...rest] = run(level);
			expect(rest).toHaveLength(0);
			if (w?.kind !== 'buff') throw new Error('no bar');
			const fx = w.effects[0];
			return {
				at: w.start,
				text: fx.type === 'buff' ? formatBuffDisplayValue(fx.stat, fx.value, 0, w.stackContext) : ''
			};
		};
		expect(value(1).at).toBe(123);
		expect(value(1).text).toContain('750%');
		expect(value(6).text).toContain('1125%');
	});

	it('the Crush leaves one of six stacks, and eight of eighteen at C6', () => {
		const left = (level: number) => {
			const r = parseNotation('Linnea E E E E E Q', lookup, 8, { linnea: level }, {}, team);
			const q = r.events.find((e) => e.kind === 'cast' && e.ability === 'burst');
			return q?.kind === 'cast' ? q.stackContext?.get('fieldCatalog') : undefined;
		};
		expect(left(1)).toBe(1);
		expect(left(6)).toBe(8);
	});

	it('⛔ none below C1', () => {
		expect(barStarts({ linnea: 0 })).toEqual([]);
	});
});
