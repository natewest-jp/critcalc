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

it('the marks move no element: only the Seal hears them', () => {
	const lookup = (n: string) => CHARS.find((c) => c.displayName === n) ?? null;
	const bare = structuredClone(sandroneJson) as unknown as CharacterData;
	for (const a of bare.abilities) {
		if (a.abilityType === 'normal') delete a.chargedStellar;
		else if (a.abilityType === 'skill' || a.abilityType === 'burst') delete a.directStellar;
	}
	const run = (c: CharacterData) =>
		parseNotation('Fischl E > Sandrone C E Q', (n) => (n === 'Sandrone' ? c : lookup(n)), 8);
	expect(run(bare).applications).toEqual(
		run(sandroneJson as unknown as CharacterData).applications
	);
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
});
