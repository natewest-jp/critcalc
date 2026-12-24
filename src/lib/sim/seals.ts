/**
 * src/lib/sim/seals.ts
 *
 * ⚓ SEALS (Anastasya; the Seal round, 2026-12-23). `SealSpec` holds the rules;
 * docs/rounds/party-seal-2026-12-23.md holds the measurements.
 *
 * ⚓ A Seal is not a time freeze. It stops one thing, the swap to a sealed
 * character, and every other clock runs on. So the sim keeps the character on
 * field where they are (`sealHolding`, `runToSealEnd`) and changes nothing else.
 *
 * ⚓ THE SHATTER IS PREDICTED, NOT POLLED, the way a stack threshold's fire is
 * (`accrual.ts`): time adds 1 a frame, so the next crack is arithmetic. A cut
 * moves the fill, bumps the generation, and predicts again; the stale task is a
 * no-op.
 *
 * ⚠️ A live Seal's end can move EARLIER while the clock waits for it, so nothing
 * advances to a predicted end in one step: `runToSealEnd` goes task by task.
 */

import type { DirectStellarHit, SealSpec } from '$lib/types/ability';
import type { CharacterData } from '$lib/types/character';
import type { CastEvent, TimelineWindow } from '$lib/utils/rotationEvents';
import { Band, type Clock } from './clock';
import type { StateWindowRec, SimContext } from './context';
import { stellarRadianceAt } from './fields';
import { applyTransientState } from './states';

export type SealRun = {
	spec: SealSpec;
	holderId: string;
	/** The burst that brought it. */
	castId: number;
	/** The burst's first hit, which `releases.until` counts from. */
	anchor: number;
	/** Not full by this frame, it is given up: the ice and the portrait's frame go
	 *  together (Nate, in game). */
	givenUpAt: number;
	start: number;
	/** What hits and attacks have added to the fill, on top of time. */
	cut: number;
	/** Instants the ice cracked, the shatter not among them. */
	cracks: number[];
	gen: number;
	/** Set once it is over. */
	end?: number;
	shattered?: boolean;
	onEnd: (run: SealRun) => void;
};

/** A burst's Seal that waits for its holder to swap out (`sealed: 'self'`). */
export type ArmedSeal = {
	spec: Extract<SealSpec, { sealed: 'self' }>;
	castId: number;
	anchor: number;
};

/** The frame the fill reaches `amount`, with nothing more cutting it. */
const reaches = (run: SealRun, amount: number): number => Math.ceil(run.start + amount - run.cut);

export function startSeal(
	clock: Clock,
	of: Pick<SealRun, 'spec' | 'holderId' | 'castId' | 'anchor' | 'givenUpAt' | 'onEnd'>
): SealRun {
	const run: SealRun = { ...of, start: clock.now, cut: 0, cracks: [], gen: 0 };
	clock.schedule(run.givenUpAt, Band.EXPIRE, () => finish(clock, run, false));
	predict(clock, run);
	return run;
}

function finish(clock: Clock, run: SealRun, shattered: boolean): void {
	if (run.end !== undefined) return;
	run.end = clock.now;
	run.shattered = shattered;
	run.gen++;
	run.onEnd(run);
}

function predict(clock: Clock, run: SealRun): void {
	const gen = ++run.gen;
	const next = run.spec.cracksAt[run.cracks.length];
	const at = Math.max(clock.now, reaches(run, next ?? run.spec.fillsIn));
	clock.schedule(at, Band.TICK, () => {
		if (run.gen !== gen) return;
		if (next === undefined) return finish(clock, run, true);
		run.cracks.push(clock.now);
		predict(clock, run);
	});
}

export function cutSeal(clock: Clock, run: SealRun, amount: number): void {
	if (run.end !== undefined) return;
	run.cut += amount;
	predict(clock, run);
}

/** What a Normal Attack at this place in the string adds, and when; `null` when
 *  it is cut off (`ranFor` frames in) before its share arrives. */
export function attackCutOf(
	spec: Extract<SealSpec, { sealed: 'teammates' }>,
	comboIndex: number,
	ranFor: number
): { cut: number; after: number } | null {
	const c = spec.attackCuts[comboIndex];
	if (!c) return null;
	const after = c.after ?? 0;
	return ranFor < after ? null : { cut: c.cut, after };
}

/** Run the clock to a Seal's LIVE end — see the header. */
export function runToSealEnd(clock: Clock, run: SealRun): void {
	while (run.end === undefined) if (clock.step() === null) return;
}

// ── In the sim ──────────────────────────────────────────────────────────────

export const teamHasSeal = (chars: readonly CharacterData[]): boolean =>
	chars.some((c) => c.abilities.some((a) => a.abilityType === 'burst' && a.seal !== undefined));

const liveSeal = (ctx: SimContext, holderId: string): SealRun | undefined =>
	ctx.sealRuns.findLast((s) => s.holderId === holderId && s.end === undefined);

function begin(
	ctx: SimContext,
	clock: Clock,
	holderId: string,
	seal: Pick<SealRun, 'spec' | 'castId' | 'anchor' | 'givenUpAt'>
): void {
	ctx.sealRuns.push(
		startSeal(clock, {
			...seal,
			holderId,
			onEnd: (run) => {
				const { state, until } = run.spec.releases;
				const closes = run.anchor + until;
				if (!run.shattered || clock.now >= closes) return;
				const cs = ctx.getCharState(holderId);
				// A chain an earlier release left partway through is over.
				cs.chains.delete('skill');
				applyTransientState(
					ctx,
					{
						state,
						duration: (closes - clock.now) / 60,
						// The teammates' form belongs to a stance that ends as she leaves.
						...(run.spec.sealed === 'teammates' ? { terminatesOnSwap: true } : {})
					},
					cs,
					holderId,
					clock.now,
					new Set(),
					0,
					{ sourceCastId: run.castId }
				);
			}
		})
	);
}

/** A burst with a Seal was cast: call before the clock leaves its start. */
export function sealOnCast(
	ctx: SimContext,
	clock: Clock,
	holderId: string,
	spec: SealSpec,
	cast: CastEvent
): void {
	const anchor = cast.firstHitAt ?? cast.time;
	if (spec.sealed === 'self') {
		ctx.armedSeals.set(holderId, { spec, castId: cast.id, anchor });
		return;
	}
	if (spec.pauses) {
		const cs = ctx.getCharState(holderId);
		const end = cs.states.get(spec.pauses);
		const rec = ctx.stateWindowRecs.findLast(
			(r) => r.characterId === holderId && r.name === spec.pauses && r.end === end
		);
		if (end !== undefined && end > cast.time && rec) {
			const left = end - cast.time;
			rec.end = anchor + spec.releases.until + left;
			cs.states.set(spec.pauses, rec.end);
			ctx.sealPauses.set(holderId, { rec, left });
		}
	}
	clock.schedule(anchor, Band.LAND, () =>
		begin(ctx, clock, holderId, {
			spec,
			castId: cast.id,
			anchor,
			givenUpAt: anchor + spec.releases.until
		})
	);
}

/** A clock a Seal paused, started again (`endsSealPause`). */
export function endSealPause(ctx: SimContext, holderId: string, at: number): void {
	const pause = ctx.sealPauses.get(holderId);
	if (!pause) return;
	ctx.sealPauses.delete(holderId);
	// Closed early, by a swap: nothing is left to run.
	if (pause.rec.end <= at) return;
	const end = Math.min(pause.rec.end, at + pause.left);
	ctx.getCharState(holderId).states.set(pause.rec.name, end);
	pause.rec.end = end;
}

/** The swap away from `leaverId` has landed: a Seal of her own starts. */
export function sealOnSwapOut(ctx: SimContext, clock: Clock, leaverId: string): void {
	const armed = ctx.armedSeals.get(leaverId);
	if (!armed) return;
	// The state it starts in is also as long as it can last.
	const givenUpAt = ctx.getCharState(leaverId).states.get(armed.spec.startsIn) ?? -1;
	if (givenUpAt <= clock.now) return;
	ctx.armedSeals.delete(leaverId);
	begin(ctx, clock, leaverId, { ...armed, givenUpAt });
}

/** The live Seal that keeps `nextId` from taking `currentId`'s place. */
export function sealHolding(
	ctx: SimContext,
	currentId: string,
	nextId: string
): SealRun | undefined {
	const own = liveSeal(ctx, nextId);
	if (own?.spec.sealed === 'self') return own;
	const theirs = liveSeal(ctx, currentId);
	return theirs?.spec.sealed === 'teammates' ? theirs : undefined;
}

/** The teammates' Seal the holder's E waits for: one that will shatter by time
 *  alone before it is given up, and before `readyAt`, the E's own cooldown. */
export function sealBeforeSkill(
	ctx: SimContext,
	holderId: string,
	readyAt: number
): SealRun | undefined {
	const run = liveSeal(ctx, holderId);
	if (run?.spec.sealed !== 'teammates') return undefined;
	const shatters = reaches(run, run.spec.fillsIn);
	return shatters < Math.min(readyAt, run.givenUpAt) ? run : undefined;
}

/** A Normal Attack starts: it cuts its own character's Seal of the teammates. */
export function sealOnAttack(
	ctx: SimContext,
	clock: Clock,
	characterId: string,
	comboIndex: number,
	ranFor: number
): void {
	const run = liveSeal(ctx, characterId);
	if (run?.spec.sealed !== 'teammates') return;
	const c = attackCutOf(run.spec, comboIndex, ranFor);
	if (!c) return;
	if (c.after === 0) cutSeal(clock, run, c.cut);
	else clock.schedule(clock.now + c.after, Band.LAND, () => cutSeal(clock, run, c.cut));
}

/** Queue the direct Stellar hits that follow a cast or a tick at `from`. No
 *  Seal on the team, no work: nothing else reads them. */
export function scheduleDirectStellar(
	ctx: SimContext,
	clock: Clock,
	ownerId: string,
	hits: readonly DirectStellarHit[] | undefined,
	from: number,
	byCast: boolean
): void {
	if (!hits || !ctx.team.teamHasSeal) return;
	for (const hit of hits) {
		const at = from + hit.frame;
		clock.schedule(at, Band.LAND, () => {
			if (hit.inRadiance && !stellarRadianceAt(ctx.stellarConductTimes, ctx.stellarSwirls, at))
				return;
			if (hit.ownerIn && !((ctx.getCharState(ownerId).states.get(hit.ownerIn) ?? -1) > at)) return;
			const lastCast = ctx.directStellarCastAt.get(ownerId);
			if (
				hit.afterCastHit !== undefined &&
				!(lastCast !== undefined && at <= lastCast + hit.afterCastHit)
			)
				return;
			if (byCast) ctx.directStellarCastAt.set(ownerId, at);
			for (const run of ctx.sealRuns) {
				if (run.end !== undefined || run.spec.sealed !== 'self') continue;
				const own = run.holderId === ownerId;
				// ⚓ A teammate's counts only once the ice has cracked (Nate, runs D and H).
				if (!own && run.cracks.length === 0) continue;
				cutSeal(clock, run, own ? run.spec.stellarCuts.own : run.spec.stellarCuts.teammate);
			}
		});
	}
}

/** A cast arms, or a variant's disarms, the hit its holder's next swap-out
 *  brings (`directStellarOnSwapOut`). `constellation` is false for a variant. */
export function armStellarSwapOut(
	ctx: SimContext,
	holderId: string,
	hit: { frame: number; constellation: number },
	castAt: number,
	constellation: number | false
): void {
	if (constellation === false || constellation < hit.constellation)
		ctx.stellarSwapOuts.delete(holderId);
	else ctx.stellarSwapOuts.set(holderId, { frame: hit.frame, until: castAt + 1800 });
}

/** Call after `sealOnSwapOut`: the hit can cut the Seal this same swap starts. */
export function stellarOnSwapOut(ctx: SimContext, clock: Clock, leaverId: string): void {
	const armed = ctx.stellarSwapOuts.get(leaverId);
	if (!armed) return;
	ctx.stellarSwapOuts.delete(leaverId);
	if (clock.now < armed.until)
		scheduleDirectStellar(ctx, clock, leaverId, [{ frame: armed.frame }], clock.now, false);
}

/** Every Seal as a window. ⚠️ After the clock has drained: a Seal the rotation
 *  stopped inside has reached its end by then. */
export function sealWindows(ctx: SimContext): Extract<TimelineWindow, { kind: 'seal' }>[] {
	return ctx.sealRuns.map((run) => ({
		kind: 'seal',
		characterId: run.holderId,
		sealed: run.spec.sealed,
		start: run.start,
		end: run.end!,
		cracks: run.cracks,
		shattered: run.shattered === true,
		sourceCastId: run.castId
	}));
}

export type SealPause = { rec: StateWindowRec; left: number };
