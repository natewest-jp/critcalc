/**
 * src/lib/sim/splitBuffs.ts
 *
 * ⚓ A PARTY BUFF A SEAL RE-DEALS (`BuffEffect.splitWhileSealed`): Anastasya's
 * Accolades. Everyone is granted one share, and a sealed character's is divided
 * among those who are not, until some seconds after the Seal ends.
 *
 * ⚓ So it is never one bar for the party: each character holds their own amount,
 * and gets a window of their own, beside the Sealed ice that explains it. The
 * ordinary buff walk leaves these effects alone (`collectOnCastEffects`).
 *
 * ⚓ AFTER THE PARSE, and that is safe: no gate and no timing reads the amount.
 * It needs every Seal's end, which only a finished run has.
 *
 * Record: docs/rounds/accolades-2026-12-23.md.
 */

import type { Effect } from '$lib/types/ability';
import type { CharacterData } from '$lib/types/character';
import { atConstellation, getSplitBuffsForCast } from '$lib/utils/effectCollection';
import { framesOf } from '$lib/utils/frames';
import type { CastEvent, TimelineWindow } from '$lib/utils/rotationEvents';
import { DEFAULT_ASCENSION, evalCondition } from './conditions';

type BuffWindow = Extract<TimelineWindow, { kind: 'buff' }>;
type SealWindow = Extract<TimelineWindow, { kind: 'seal' }>;
type BuffEffect = Extract<Effect, { type: 'buff' }>;
type SplitSpec = NonNullable<BuffEffect['splitWhileSealed']>;
type Span = { start: number; end: number };

/** Who gives their share up, who divides it, and for how long. */
type Split = Span & { from: ReadonlySet<string>; to: ReadonlySet<string>; each: number };

function splitsOf(
	seals: readonly SealWindow[],
	holderId: string,
	party: readonly string[],
	spec: SplitSpec,
	enhanced: boolean
): Split[] {
	return seals.flatMap((seal) => {
		const isFrom = (id: string) => (id === holderId) === (seal.sealed === 'self');
		const from = party.filter(isFrom);
		const to = party.filter((id) => !isFrom(id));
		if (seal.characterId !== holderId || from.length === 0 || to.length === 0) return [];
		const times = enhanced && seal.sealed === 'self' ? spec.enhanced.ownSealShare : 1;
		return [
			{
				start: seal.start,
				end: seal.end + framesOf(spec.tail),
				from: new Set(from),
				to: new Set(to),
				each: (from.length / to.length) * times
			}
		];
	});
}

/** How many shares `id` holds at `t`. */
function sharesAt(splits: readonly Split[], id: string, t: number, keepsOwn: boolean): number {
	let own = 1;
	let given = 0;
	for (const s of splits) {
		if (t < s.start || t >= s.end) continue;
		if (s.from.has(id) && !keepsOwn) own = 0;
		if (s.to.has(id)) given += s.each;
	}
	return own + given;
}

/** `shares` of an effect as a plain number: 12% at 4/3 shares is 16%. */
const timesShares = (fx: BuffEffect, shares: number): Effect => ({
	...fx,
	value: Math.round((fx.value as number) * shares * 100) / 100
});

export function splitBuffWindows(input: {
	casts: readonly CastEvent[];
	windows: readonly TimelineWindow[];
	/** Everyone on the chart. ⚓ The split counts them and no one else, as the
	 *  Sealed bars do. */
	party: readonly CharacterData[];
	constellationLevels: Readonly<Record<string, number>>;
	nextBuffId: number;
}): BuffWindow[] {
	const out: BuffWindow[] = [];
	const seals = input.windows.filter((w): w is SealWindow => w.kind === 'seal');
	const party = input.party.map((c) => c.id);
	for (const holder of input.party) {
		const con = input.constellationLevels[holder.id] ?? 0;
		// One grant's effects share a span; a recast inside it carries it on.
		const grants = new Map<string, { effects: BuffEffect[]; spans: Span[] }>();
		for (const cast of input.casts) {
			if (cast.characterId !== holder.id) continue;
			const effects = getSplitBuffsForCast(holder, con, cast.ability, cast.label, cast.abilityId);
			for (const duration of new Set(effects.map((fx) => fx.duration!))) {
				const part = effects.filter((fx) => fx.duration === duration);
				const key = `${cast.abilityId}|${duration}`;
				let grant = grants.get(key);
				if (!grant) grants.set(key, (grant = { effects: part, spans: [] }));
				const start = cast.fieldStart;
				const end = start + framesOf(duration);
				const last = grant.spans.at(-1);
				if (last && start <= last.end) last.end = end;
				else grant.spans.push({ start, end });
			}
		}
		for (const { effects, spans } of grants.values()) {
			const spec = effects[0].splitWhileSealed!;
			const enhanced = con >= spec.enhanced.constellation;
			const splits = splitsOf(seals, holder.id, party, spec, enhanced);
			for (const receiver of input.party) {
				const held = effects
					.filter(
						(fx) =>
							evalCondition(
								fx.conditions,
								DEFAULT_ASCENSION,
								undefined,
								con,
								undefined,
								undefined,
								{ receiverElement: receiver.element }
							) !== false
					)
					.map((fx) => atConstellation(fx, con) as BuffEffect);
				if (held.length === 0) continue;
				for (const span of spans) {
					const cuts = [
						span.start,
						...splits.flatMap((s) => [s.start, s.end]).filter((t) => t > span.start && t < span.end)
					].sort((a, b) => a - b);
					let steps: { at: number; shares: number; effects: Effect[] }[] = [];
					const close = (end: number): void => {
						if (steps.length === 0) return;
						out.push({
							kind: 'buff',
							id: input.nextBuffId + out.length,
							characterId: holder.id,
							receiverId: receiver.id,
							start: steps[0].at,
							end,
							effects: steps[0].effects,
							duration: framesOf(held[0].duration!),
							buffStart: span.start,
							...(steps.length > 1 ? { shareSteps: steps } : {}),
							source: { type: 'character', trigger: 'split', abilityClass: 'skill' }
						});
						steps = [];
					};
					for (const at of cuts) {
						const shares = sharesAt(splits, receiver.id, at, enhanced);
						if (shares === 0) close(at);
						else if (steps.at(-1)?.shares !== shares)
							steps.push({ at, shares, effects: held.map((fx) => timesShares(fx, shares)) });
					}
					close(span.end);
				}
			}
		}
	}
	return out;
}
