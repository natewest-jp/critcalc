/**
 * summonRecast.test.ts — what a recast does to a summon that is still standing.
 *
 * ⚓ THE DEFAULT WAS "BOTH STAY". A summon with no recast rule spawned a second
 * life beside the first, and both chains ticked: Columbina's Gravity Ripple drew
 * two tick series 0.65s apart and fed the gauge two Hydro applications per
 * cycle, Furina's Salon doubled for 9s of every rotation that recast her E.
 * gcsim never does that for these kits. It does one of three things, and each
 * kit says which in its Go (cited per case):
 *
 *   - REPLACE: the old life stops at the new spawn (`terminatesOn: 'recast'`).
 *   - A STANDING CAP: up to N stand, and a spawn past N retires the oldest
 *     (`standingCap`).
 *   - REFRESH IN PLACE: no new life; the standing one's end moves to the new
 *     spawn's natural end and its tick cadence runs on (`refreshesOnRecast`).
 *
 * ⚠️ These assert on `windows` and `applications`, the public fields, so the
 * finalize pass (markers) and the live chain (gauge) are both held: a fix in only
 * one of them fails here.
 */

import { describe, it, expect } from 'vitest';
import { parseNotation } from '$lib/utils/notationParser';
import type { CharacterData } from '$lib/types/character';
import type { LoadoutEntry } from '$lib/stores';

const modules = import.meta.glob('../data/characters/*.json', { eager: true });
const all: CharacterData[] = Object.values(modules).map(
	(m) => (m as { default: CharacterData }).default
);
const byName = new Map<string, CharacterData>();
for (const c of all) {
	byName.set(c.name, c);
	byName.set(c.displayName, c);
}
const lookup = (name: string): CharacterData | null => byName.get(name) ?? null;

const parse = (
	notation: string,
	cons: Record<string, number> = {},
	loadout: Record<string, LoadoutEntry> = {}
) => parseNotation(notation, lookup, 8, cons, loadout, undefined);

const sac = (id: string, weaponId: string): Record<string, LoadoutEntry> => ({
	[id]: { weaponId, weaponRefinement: 5 }
});

type SummonWin = { label: string; start: number; end: number; ticks: number[] };

/** One summon's windows, in frames, with the tick markers finalize stamped. */
const windowsOf = (r: ReturnType<typeof parse>, characterId: string, label: string): SummonWin[] =>
	r.windows
		.filter((w) => w.kind === 'summon' && w.characterId === characterId && w.label === label)
		.map((w) => {
			const s = w as Extract<typeof w, { kind: 'summon' }> & { ticks?: number[] };
			return { label: s.label, start: s.start, end: s.end, ticks: s.ticks ?? [] };
		});

/** Every application a character put on the target, frames. */
const appsOf = (r: ReturnType<typeof parse>, characterId: string): number[] =>
	r.applications.filter((a) => a.characterId === characterId).map((a) => a.time);

/** A character's cast events of one kind, frames. */
const castsOf = (r: ReturnType<typeof parse>, characterId: string, kind: 'skill' | 'burst') =>
	r.events.filter((e) => e.kind === 'cast' && e.characterId === characterId && e.ability === kind);

/** An old chain's applications that must be gone: those the rotation WITHOUT
 *  the recast put down from the new spawn on, which the recast rotation does not
 *  also put down for its own reasons. */
const survivors = (
	withRecast: ReturnType<typeof parse>,
	without: ReturnType<typeof parse>,
	id: string,
	from: number,
	own: Set<number>
) => {
	const kept = new Set(appsOf(withRecast, id));
	return appsOf(without, id).filter((t) => t >= from && kept.has(t) && !own.has(t));
};

/** Every gap between consecutive entries. */
const gaps = (xs: number[]): number[] => xs.slice(1).map((x, i) => x - xs[i]);

describe('refresh in place: a recast extends the standing summon and keeps its cadence', () => {
	it("Columbina's Gravity Ripple runs on from the first cast to 25s after the recast", () => {
		// gcsim columbina/skill.go `Skill`: "skill cast won't interrupt skill ticks
		// if skill already active" — `skillTickTask` is queued only when
		// `skillKey` is NOT active, and `AddStatus(skillKey, 25*60)` refreshes the
		// life from the recast's hitmark. Ticks every 117f from the first spawn.
		const r = parse('Columbina E N1 W~17.5s E');
		const ws = windowsOf(r, 'columbina', 'Gravity Ripple');
		expect(ws).toHaveLength(1);
		const [w] = ws;
		const [first, second] = castsOf(r, 'columbina', 'skill');
		const spawnOffset = w.start - first.time;
		const recastSpawn = second.time + spawnOffset;
		expect(w.end).toBe(recastSpawn + 25 * 60);
		// One cadence, unbroken: every marker 117f after the last, from the first spawn.
		expect(w.ticks[0]).toBe(w.start + 117);
		expect(new Set(gaps(w.ticks))).toEqual(new Set([117]));
		// …and the gauge was fed exactly those ticks plus the recast's own hit.
		const fed = appsOf(r, 'columbina').filter((t) => t >= w.ticks[0]);
		expect(fed).toEqual([...w.ticks, recastSpawn].sort((x, y) => x - y));
	});

	it("Citlali's Itzpapa keeps its cadence through a recast", () => {
		// gcsim citlali/skill.go `tryEnterOpalFireState`: a recast during Opal Fire
		// returns early (`StatusIsActive(opalFireStateKey)`), so `itzpapaHitTask`
		// keeps its original source and phase; `EnterTimedBlessing` resets the 20s.
		const r = parse('Citlali E W~16.5s E');
		const ws = windowsOf(r, 'citlali', 'Itzpapa');
		expect(ws).toHaveLength(1);
		expect(ws[0].end - ws[0].start).toBeGreaterThan(20 * 60);
		const g = new Set(gaps(ws[0].ticks).slice(1));
		expect(g.size).toBe(1);
	});

	it("Raiden's Eye is one window, refreshed by the recast", () => {
		// gcsim raiden/skill.go: the Eye is `AddAttackMod(skillKey, 1500)` on each
		// party member — the same key, so a recast refreshes it, never doubles it.
		const r = parse('Raiden Shogun E W~10.5s E');
		const ws = windowsOf(r, 'raiden_shogun', 'Eye of Stormy Judgment');
		expect(ws).toHaveLength(1);
		expect(ws[0].end - ws[0].start).toBeGreaterThan(25 * 60);
	});

	it("Xingqiu's Rain Swords are one window, extended by a Sacrificial recast", () => {
		// gcsim xingqiu/orbital.go: "start a new orbital or extended if already
		// active" — `AddStatus(orbitalKey, duration)` on the one orbital.
		const r = parse('Xingqiu E W~1s E', {}, sac('xingqiu', 'sacrificial_sword'));
		const ws = windowsOf(r, 'xingqiu', 'Rain Swords');
		expect(ws).toHaveLength(1);
		expect(ws[0].end - ws[0].start).toBeGreaterThan(15 * 60);
	});
});

describe('replace: the old summon stops where the new one spawns', () => {
	const replaced = (r: ReturnType<typeof parse>, id: string, label: string) => {
		const ws = windowsOf(r, id, label);
		expect(ws).toHaveLength(2);
		const [a, b] = ws;
		expect(a.end).toBe(b.start);
		expect(a.ticks.every((t) => t < b.start)).toBe(true);
		return ws;
	};

	it("Furina's Salon (gcsim furina/skill.go: `lastSummonSrc` retires the old members)", () => {
		const r = parse('Furina E W~20.5s E');
		const [, b] = replaced(r, 'furina', 'Salon Solitaire');
		// No application of the old Salon survives past the new spawn.
		const own = new Set(b.ticks);
		expect(survivors(r, parse('Furina E W~20.5s'), 'furina', b.start, own)).toEqual([]);
	});

	it("Furina's Singer, when her Arkhe flipped between the casts, is replaced by the recast", () => {
		// The window follows the Arkhe (`summonsFollowState`): the first Salon hands
		// off to a Singer at the Charged Attack, so the Pneuma recast meets a Singer.
		const r = parse('Furina E C W~19s E');
		const singers = windowsOf(r, 'furina', 'Singer of Many Waters');
		expect(singers).toHaveLength(2);
		expect(singers[0].end).toBe(singers[1].start);
		expect(singers[0].ticks.every((t) => t < singers[1].start)).toBe(true);
		expect(windowsOf(r, 'furina', 'Salon Solitaire').every((w) => w.end <= singers[1].start)).toBe(
			true
		);
	});

	it("a Columbina recast inside the planner's Flins Lunar-Charged sample draws one Ripple", () => {
		// The rotation that showed the bug: one tick series, no pair 0.65s apart.
		const r = parse(
			'Columbina E Q > Ineffa E > Sucrose E > Flins E E sQ N4D N3 E sQ N4D N2 E sQ N4 > Columbina E',
			{ sucrose: 6, flins: 1 }
		);
		const [w, ...rest] = windowsOf(r, 'columbina', 'Gravity Ripple');
		expect(rest).toHaveLength(0);
		expect(new Set(gaps(w.ticks))).toEqual(new Set([117]));
	});

	it("Escoffier's Cooking Mek (gcsim escoffier/skill.go: `skillSrc`)", () => {
		const r = parse('Escoffier E W~15.5s E');
		const [, b] = replaced(r, 'escoffier', 'Cooking Mek (Cold Storage)');
		const own = new Set(b.ticks);
		expect(survivors(r, parse('Escoffier E W~15.5s'), 'escoffier', b.start, own)).toEqual([]);
	});

	it('Chiori\'s Tamoto (gcsim chiori/skill.go `createDoll`: "kill existing doll")', () => {
		replaced(parse('Chiori E W~1s E', {}, sac('chiori', 'sacrificial_sword')), 'chiori', 'Tamoto');
	});

	it("Cryo Traveler's Frostpierce Star (gcsim traveler/common/cryo/skill.go: `skillSrc`)", () => {
		replaced(
			parse('Cryo Traveler E W~1s E', {}, sac('traveler_cryo', 'sacrificial_sword')),
			'traveler_cryo',
			'Frostpierce Star'
		);
	});

	it("Nilou's Tranquility Aura (gcsim nilou/skill.go: `auraSrc`)", () => {
		replaced(
			parse('Nilou E E E E W~1s E E E E', {}, sac('nilou', 'sacrificial_sword')),
			'nilou',
			'Tranquility Aura'
		);
	});
});

describe('a standing cap: a spawn past the cap retires the oldest', () => {
	it('Yae Miko holds three Sesshou Sakura; the fourth retires the first', () => {
		// gcsim yaemiko/kitsune.go: `if c.kitsuneCount() == 3 { c.popOldestKitsune() }`.
		const r = parse('Yae Miko E E E W~5s E');
		const ws = windowsOf(r, 'yae_miko', 'Sesshou Sakura');
		expect(ws).toHaveLength(4);
		expect(ws[0].end).toBe(ws[3].start);
		expect(ws[1].end - ws[1].start).toBe(24 * 60);
		expect(ws[2].end - ws[2].start).toBe(24 * 60);
	});

	it('Zhongli holds one Stone Stele at C0, two from C1', () => {
		// gcsim zhongli/stele.go: `Constructs.New(con, num == c.maxStele)` — at the
		// cap the oldest construct is replaced; `maxStele` is 2 from C1.
		const c0 = windowsOf(parse('Zhongli E W~4.5s E'), 'zhongli', 'Stone Stele');
		expect(c0).toHaveLength(2);
		expect(c0[0].end).toBe(c0[1].start);

		const c1 = windowsOf(parse('Zhongli E W~4.5s E', { zhongli: 1 }), 'zhongli', 'Stone Stele');
		expect(c1).toHaveLength(2);
		expect(c1[0].end - c1[0].start).toBe(30 * 60);
	});
});
