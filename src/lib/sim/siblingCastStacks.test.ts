/**
 * siblingCastStacks.test.ts — a cast fires the stack effects hosted on ITS OWN
 * ability, not a sibling's (intro skills round, 2026-12-20; ⚓ Nate, on Claude's
 * recommendation). The same rule the buff walk has used since 2026-09-19
 * (`hostedElsewhere` in `effectCollection.ts`), now in the cast-side stack
 * dispatchers too, so the two halves of the engine agree on what a cast fires.
 *
 * The kits that hosted a stack effect on the wrong sibling, under an `inStance`
 * gate, are re-authored to the ability whose casts fire it: Nilou's grant moves
 * to her Whirling Steps, Zibai's and Lohen's stance-entry spend to the skill
 * that enters the stance. The turn-level cases pin what each kit did before the
 * move, which was right, so the move must change nothing on the chart. Vesna was
 * already authored this way.
 */

import { describe, it, expect } from 'vitest';
import { parseNotation } from '$lib/utils/notationParser';
import type { CharacterData } from '$lib/types/character';
import type { CastEvent } from '$lib/utils/rotationEvents';
import { dispatchConsumeStacks } from './stacks';
import { createCharState } from './charState';
import skirkJson from '$lib/data/characters/skirk.json';
import nilouJson from '$lib/data/characters/nilou.json';
import zibaiJson from '$lib/data/characters/zibai.json';
import lohenJson from '$lib/data/characters/lohen.json';

const SKIRK = skirkJson as unknown as CharacterData;
const ALL = [SKIRK, nilouJson, zibaiJson, lohenJson] as unknown as CharacterData[];
const lookup = (n: string) => ALL.find((c) => c.displayName === n) ?? null;

/** Each cast as `[ability id's last part, the key's count in its snapshot]`. */
function casts(notation: string, key: string): [string, number | undefined][] {
	const r = parseNotation(notation, lookup, 8);
	expect(r.unknownTokens, notation).toEqual([]);
	return r.events
		.filter((e): e is CastEvent => e.kind === 'cast')
		.map((e) => [e.abilityId.split('__').pop()!, e.stackContext?.get(key)]);
}

describe('a sibling cast fires its own stack effects only', () => {
	it('Skirk: Havoc: Extinction spends no Serpent’s Subtlety (Havoc: Ruin hosts the spend)', () => {
		// Nothing reads the count inside the stance after Extinction today, so the
		// pool is asked directly: the dispatcher is handed the cast's own id.
		const pool = new Map([['serpentsSubtlety', 40]]);
		const spend = (abilityId: string) => {
			const state = new Map(pool);
			dispatchConsumeStacks(
				SKIRK,
				createCharState(),
				'burst',
				new Set(['inStance']),
				0,
				new Map(),
				state,
				'Q',
				new Map(),
				abilityId
			);
			return state.get('serpentsSubtlety');
		};
		expect(spend('skirk__burst__havoc_extinction')).toBe(40);
		expect(spend('skirk__burst__havoc_ruin')).toBe(0);
	});

	it('Nilou: each Whirling Steps counts a step, and the next resolves to the next form', () => {
		expect(casts('Nilou E E E E', 'danceStep')).toEqual([
			['dance_of_haftkarsvar', 0],
			['whirling_steps_1', 1],
			['whirling_steps_2', 2],
			['whirling_steps_3', 3]
		]);
	});

	it('Zibai: entering the stance again starts the Stride count over', () => {
		expect(casts('Zibai E E E E ~15s E E E', 'strideCasts')).toEqual([
			['heaven_and_earth_made_manifest', 0],
			['spirit_steeds_stride', 1],
			['spirit_steeds_stride', 2],
			['spirit_steeds_stride', 3],
			['heaven_and_earth_made_manifest', 3],
			['spirit_steeds_stride', 1],
			['spirit_steeds_stride', 2]
		]);
	});

	it('Lohen: entering the stance again starts the Etched count over', () => {
		expect(casts('Lohen E E E ~15s E E E', 'etchedCasts')).toEqual([
			['unforeseen_strike', 0],
			['etched_into_bone_and_soul', 1],
			['etched_into_bone_and_soul', 2],
			['unforeseen_strike', 2],
			['etched_into_bone_and_soul', 1],
			['etched_into_bone_and_soul', 2]
		]);
	});
});
