/**
 * stellarHits.test.ts — the teammates whose own kits land direct Stellar hits,
 * read through the one thing that hears them: Anastasya's Love Seal, which each
 * hit shortens by 25 frames once the ice has cracked. Frames and gates are
 * gcsim's (`stellar.go` in each character's package).
 *
 * Her Crown's own cuts are taken out, so time alone fills the Seal and every
 * frame missing from 1186 is a teammate's hit.
 */

import { describe, it, expect } from 'vitest';
import { parseNotation } from '$lib/utils/notationParser';
import { lintCharacter } from '$lib/utils/characterLint';
import type { CharacterData } from '$lib/types/character';
import anastasyaJson from '$lib/data/characters/anastasya.json';
import cynoJson from '$lib/data/characters/cyno.json';
import fischlJson from '$lib/data/characters/fischl.json';
import sandroneJson from '$lib/data/characters/sandrone.json';
import wriothesleyJson from '$lib/data/characters/wriothesley.json';
import yaeJson from '$lib/data/characters/yae_miko.json';
import mizukiJson from '$lib/data/characters/yumemizuki_mizuki.json';

const ANA = structuredClone(anastasyaJson) as unknown as CharacterData;
for (const a of ANA.abilities)
	if (a.abilityType === 'skill')
		for (const s of a.summons ?? [])
			for (const e of s.effects ?? [])
				if (e.trigger.type === 'summonTick') delete e.trigger.directStellar;

const CHARS = [
	ANA,
	...[cynoJson, fischlJson, sandroneJson, wriothesleyJson, yaeJson, mizukiJson].map(
		(c) => c as unknown as CharacterData
	)
];
const ALIAS: Record<string, string> = {
	Ana: 'anastasya',
	Yae: 'yae_miko',
	Mizuki: 'yumemizuki_mizuki'
};

/** How many teammate hits cut the Seal. */
function cuts(
	notation: string,
	constellations: Record<string, number> = {},
	instead?: CharacterData
): number {
	const names = new Set([...notation.matchAll(/(?:^|> )(\w+)/g)].map((m) => m[1]));
	const find = (n: string) => {
		const c = CHARS.find((x) => x.id === ALIAS[n] || x.displayName === n) ?? null;
		return c && c.id === instead?.id ? instead : c;
	};
	const team = [...names].map((n) => find(n)!);
	const r = parseNotation(notation, find, 8, constellations, undefined, team);
	expect(r.unknownTokens, notation).toEqual([]);
	const seal = r.windows.find((w) => w.kind === 'seal');
	if (seal?.kind !== 'seal') throw new Error(`no Seal: ${notation}`);
	return (1186 - (seal.end - seal.start)) / 25;
}

/** Oz on the Crown's Cryo keeps a Polestar Field standing, and the wait lets
 *  the ice crack (297 frames). */
const FIELD = 'Ana E Q > Fischl E ~5s >';

describe('Sandrone', () => {
	it('the Skill’s second Prism Shot, in Radiance only', () => {
		expect(cuts(`${FIELD} Sandrone E ~1s > Ana N1`)).toBe(1);
		expect(cuts('Ana E Q > Sandrone ~5s E ~1s > Ana N1')).toBe(0);
	});
	it('the Burst’s last ray', () => {
		expect(cuts(`${FIELD} Sandrone Q ~2s > Ana N1`)).toBe(1);
	});
	it('each of Fagio’s beams', () => {
		expect(cuts(`${FIELD} Sandrone C > Ana N1`)).toBe(3);
		expect(cuts(`${FIELD} Sandrone C ~2.1s > Ana N1`)).toBe(2);
	});
});

describe('Cyno', () => {
	// Endseer opens 328 frames into the Burst, for 84 of every 234.
	it('three bolts on an E inside Endseer', () => {
		expect(cuts(`${FIELD} Cyno Q ~4.5s E > Ana N1`)).toBe(3);
	});
	it('none on an E outside it, or out of a Polestar Field', () => {
		expect(cuts(`${FIELD} Cyno Q ~2s E > Ana N1`)).toBe(0);
		expect(cuts('Ana E Q > Cyno Q ~4.5s E > Ana N1')).toBe(0);
	});
	// The Skill opens the stance too, and its Endseer comes at 265.
	it('Endseer inside the Skill’s own 6s', () => {
		expect(cuts(`${FIELD} Cyno E ~4s E > Ana N1`)).toBe(3);
		expect(cuts(`${FIELD} Cyno E ~3s E > Ana N1`)).toBe(0);
	});
});

describe('Wriothesley', () => {
	it('the third and fifth fists, inside Chilling Penalty only', () => {
		expect(cuts(`${FIELD} Wriothesley E N5 > Ana N1`)).toBe(2);
		expect(cuts(`${FIELD} Wriothesley E N3 > Ana N1`)).toBe(1);
		expect(cuts(`${FIELD} Wriothesley N5 > Ana N1`)).toBe(0);
	});
	it('Luster: Vaulting Fist, in the stance or out of it', () => {
		expect(cuts(`${FIELD} Wriothesley C > Ana N1`)).toBe(1);
		expect(cuts(`${FIELD} Wriothesley E C > Ana N1`)).toBe(1);
	});
	it('C6 doubles the fifth fist and the Charged Attack', () => {
		expect(cuts(`${FIELD} Wriothesley E N5 C > Ana N1`, { wriothesley: 6 })).toBe(5);
	});
});

it('Wriothesley’s Charged Attack and plunge take his own frames in the stance', () => {
	// gcsim has one set of frames, in Chilling Penalty or out of it.
	const length = (notation: string) => {
		const r = parseNotation(notation, () => wriothesleyJson as unknown as CharacterData, 8);
		return r.events.flatMap((e) =>
			e.kind === 'action' && e.action !== 'normal' ? [e.duration] : []
		);
	};
	for (const t of ['C', 'P', 'lP', 'C D'])
		expect(length(`Wriothesley E ${t}`), t).toEqual(length(`Wriothesley ${t}`));
});

describe('Yae Miko', () => {
	// Bolts at 626, 802, 978 and 1154, each armed by a Stellar-Conduct since the
	// last and 176 apart, past the 2.5s between two. Each hit is 12 later.
	it('each enhanced bolt', () => {
		expect(cuts(`${FIELD} Yae E ~2.5s > Ana N1`)).toBe(4);
	});
	it('a cast with three Sesshou Sakura already out adds a strike', () => {
		const bare = structuredClone(yaeJson) as unknown as CharacterData;
		for (const a of bare.abilities) if (a.abilityType === 'skill') delete a.stellarTick;
		const only = (n: string) => cuts(n, {}, bare);
		expect(only('Ana E Q > Yae ~2s E E E E ~2.5s > Ana N1')).toBe(1);
		expect(only('Ana E Q > Yae ~2s E E E ~5s > Ana N1')).toBe(0);
	});
});

describe('Yumemizuki Mizuki', () => {
	// Her Swirls at 457, 679, 855 and 1031 arm the ticks at 503, 723, 899 and
	// 1075: at most one arms every 2.5s, and the last tick launches in the stance.
	it('the tick after a Swirl of her own, once every 2.5s', () => {
		expect(cuts('Ana E Q > Mizuki ~5s E ~5s > Ana N1')).toBe(4);
	});
	it('nothing after Dreamdrifter ends', () => {
		// One tick launches (503) before the second E ends the stance.
		expect(cuts('Ana E Q > Mizuki ~5s E E ~5s > Ana N1')).toBe(1);
	});
});

/** The frames, from the first of them, at which `who` applied an element. */
function applied(notation: string, who: string, constellations: Record<string, number> = {}) {
	const find = (n: string) => CHARS.find((x) => x.id === ALIAS[n] || x.displayName === n) ?? null;
	const names = new Set([...notation.matchAll(/(?:^|> )(\w+)/g)].map((m) => m[1]));
	const team = [...names].map((n) => find(n)!);
	const r = parseNotation(notation, find, 8, constellations, undefined, team);
	expect(r.unknownTokens, notation).toEqual([]);
	const casts = r.events.filter(
		(e) => (e.kind === 'cast' || e.kind === 'action') && e.characterId === who
	);
	const from = Math.min(...casts.map((e) => e.time));
	return (r.applications ?? []).filter((a) => a.characterId === who).map((a) => a.time - from);
}

// gcsim zeroes the gauge of a hit it turns Stellar (`toStellar`, `attack.go`), and
// a hit with none takes no count of the elemental application cooldown.
describe('a hit turned Stellar applies no element', () => {
	/** Oz on Anastasya's Cryo opens the Polestar Field. */
	const POLESTAR = 'Ana E Q > Fischl E ~2s >';

	it('Sandrone’s second Prism Shot', () => {
		expect(applied('Sandrone E', 'sandrone')).toEqual([34, 34]);
		expect(applied(`${POLESTAR} Sandrone E`, 'sandrone')).toEqual([34]);
	});
	it('Sandrone’s last ray', () => {
		expect(applied('Sandrone Q', 'sandrone')).toEqual([123, 177]);
		expect(applied(`${POLESTAR} Sandrone Q ~2s`, 'sandrone')).toEqual([123]);
	});
	it('Wriothesley’s Charged Attack', () => {
		expect(applied('Wriothesley C', 'wriothesley')).toEqual([19]);
		expect(applied(`${POLESTAR} Wriothesley C`, 'wriothesley')).toEqual([]);
		expect(applied(`${POLESTAR} Wriothesley C`, 'wriothesley', { wriothesley: 6 })).toEqual([]);
	});
	it('Wriothesley’s third fist, which leaves the count to the fourth’s second hit', () => {
		const fists = (n: string) => {
			const at = applied(n, 'wriothesley').slice(-2);
			return at[1] - at[0];
		};
		// Hits one and four of the string apply: N4's first hit, or its second (10
		// later) when the third fist takes no count.
		expect(fists(`${POLESTAR} Wriothesley E N5`)).toBe(fists('Wriothesley E N5') + 10);
		// Out of Chilling Penalty no fist is Stellar.
		expect(fists(`${POLESTAR} Wriothesley N5`)).toBe(fists('Wriothesley N5'));
	});
	it('an extra hit leaves the cast’s own alone', () => {
		expect(applied(`${FIELD} Cyno Q ~4.5s E`, 'cyno')).toEqual(
			applied('Fischl E ~1s > Cyno Q ~4.5s E', 'cyno')
		);
	});
});

it('lint D.63: the shape of a mark', () => {
	const strict = (patch: (c: CharacterData) => void) => {
		const c = structuredClone(yaeJson) as unknown as CharacterData;
		patch(c);
		return lintCharacter(c).filter((d) => d.check === 'seal-shape').length;
	};
	const skill = (c: CharacterData) => c.abilities.find((a) => a.abilityType === 'skill')!;
	expect(strict(() => {})).toBe(0);
	expect(strict((c) => (skill(c).stellarTick!.armedBy = []))).toBe(1);
	expect(strict((c) => delete skill(c).summons![0].standingCap)).toBe(1);
	expect(strict((c) => (skill(c).summons![0].directStellarAtCap![0].decidedAt = 65))).toBe(1);
	expect(strict((c) => (skill(c).directStellar = [{ frame: 1, constellation: 7 }]))).toBe(1);
	// An application that is a Stellar hit names a mark, and comes last on a counter.
	const hit = { frame: 5, element: 'electro', stellar: true } as const;
	expect(strict((c) => (skill(c).application = [hit]))).toBe(1);
	const marked = (c: CharacterData) => (skill(c).directStellar = [{ frame: 5 }]);
	expect(strict((c) => (marked(c), (skill(c).application = [hit])))).toBe(0);
	expect(
		strict((c) => (marked(c), (skill(c).application = [hit, { frame: 9, element: 'electro' }])))
	).toBe(1);
});
