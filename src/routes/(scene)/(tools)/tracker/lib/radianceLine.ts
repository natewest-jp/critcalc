// The Radiance counter, read from the 5★s a player remembers, for one with no
// export: who they got on the character banner, newest first. Nobody is asked
// how a 5★ came. A featured 5★ with a standard one just before it was the
// guarantee, and one with another featured 5★ before it won its 50/50.
//
// It starts from what the counter is over a long run and lets each 5★ move
// it, so there is an estimate from the first one, and it is settled when one
// value holds 90% (`isSure`). Waiting for a single value to be left may never
// end: without the animation, a win at 6 to 8 leaves two
// (docs/rounds/radiance-counter-2026-12-31.md has the measurements).

import { BANNERS as ARCHIVE, earliestStart, type Banner } from './banners';
import type { CharacterHistory, FiveKind } from './history';
import {
	COUNTER_FULL,
	COUNTERS,
	isSure,
	likeliest,
	RADIANCE_CHANCE,
	RADIANCE_RESET,
	rollSpread,
	SETTLED_SPREAD,
	spreadOf,
	type CounterSpread
} from './wish';
import { RADIANCE_SINCE } from './wishHistory';

/** One 5★ of the line. */
export type LineFive =
	| { kind: 'standard' }
	| {
			kind: 'featured';
			/** As the banner archive names them; null when the player doesn't remember. */
			name: string | null;
			/** The start of the banner they were picked from (its key in the archive). */
			phase: string | null;
			/** Did Capturing Radiance play? null: not sure. Only read on a 50/50. */
			radiance: boolean | null;
	  };

/** The guarantee 5.0 began with, for a line that reaches it. */
export type LineStart = 'held' | 'none' | 'unsure';

export type Line = {
	/** Newest first. */
	fives: LineFive[];
	/** Set once the line reaches 5.0, where every counter started at 3. */
	start: LineStart | null;
};

export const emptyLine = (): Line => ({ fives: [], start: null });

/** What a row of the line shows. `open`: how it came isn't known yet. */
export type LineRow = {
	name: string | null;
	kind: Exclude<FiveKind, 'plain'> | 'open';
	version: string | null;
	/** Its 50/50 may have been a Radiance, so the animation is worth asking about. */
	asks: boolean;
	/** The player saw the animation. */
	seen: boolean;
	/** Before the last Radiance, so it no longer counts. */
	past: boolean;
};

export type LineReading = {
	/** What the line makes of the counter now; null when it can't all be true. */
	spread: CounterSpread | null;
	guaranteed: boolean;
	rows: LineRow[];
	/** Nothing older could change it: a Radiance the player saw, or 5.0. */
	anchored: boolean;
};

/** How often an account held a guarantee as 5.0 began: a loss follows half of all
 *  50/50s, and each gives one more 5★, so a third of 5★s leave one held. */
const HELD_AT_5_0 = 1 / 3;

const sumOf = (w: readonly number[]) => w.reduce((s, x) => s + x, 0);
const scaled = (w: readonly number[], by: number) => w.map((x) => x * by);
const plus = (a: readonly number[], b: readonly number[]) => a.map((x, k) => x + b[k]);
const NOTHING: readonly number[] = COUNTERS.map(() => 0);

/** Was this 5★ a 50/50 the player can say more about: the 5★ before it a featured one? */
const isWin = (fives: readonly LineFive[], i: number) =>
	fives[i].kind === 'featured' && fives[i + 1]?.kind === 'featured';

export function readLine(line: Line): LineReading {
	const { fives, start } = line;
	const guaranteed = fives[0]?.kind === 'standard';
	if (!fives.length)
		return {
			spread: start ? spreadOf(RADIANCE_RESET) : null,
			guaranteed,
			rows: [],
			anchored: start !== null
		};
	// A Radiance leaves the counter at 3, so nothing older than the last one counts.
	const seenAt = fives.findIndex((f, i) => isWin(fives, i) && f.kind === 'featured' && f.radiance);
	const rows: LineRow[] = new Array(fives.length);

	// The counter before the next 5★, split by whether a guarantee was held.
	const heldThen =
		start === 'none' || fives.at(-1)!.kind === 'standard' ? 0 : start === 'held' ? 1 : HELD_AT_5_0;
	let free: readonly number[] = start
		? scaled(spreadOf(RADIANCE_RESET), 1 - heldThen)
		: SETTLED_SPREAD;
	let held: readonly number[] = start
		? scaled(spreadOf(RADIANCE_RESET), heldThen)
		: rollSpread(SETTLED_SPREAD, 'lost');
	let possible = true;

	for (let i = fives.length - 1; i >= 0; i--) {
		const f = fives[i];
		const past = seenAt >= 0 && i > seenAt;
		if (i === seenAt) free = spreadOf(COUNTER_FULL);
		if (f.kind === 'standard') {
			rows[i] = {
				name: null,
				kind: 'lost',
				version: null,
				asks: false,
				seen: false,
				past
			};
			held = rollSpread(free, 'lost');
			free = NOTHING;
		} else {
			const win = isWin(fives, i);
			const all = sumOf(free);
			/** The chance, going in, that this 50/50 was a Radiance. */
			const chance = all > 0 ? free.reduce((s, w, k) => s + w * RADIANCE_CHANCE[k], 0) / all : 0;
			const seen = win && f.radiance === true;
			const full = all > 0 && free[COUNTER_FULL] / all > 1 - 1e-9;
			rows[i] = {
				name: f.name,
				version:
					ARCHIVE.find((b) => b.kind === 'character' && b.start === f.phase)?.version ?? null,
				kind:
					sumOf(held) === 0
						? seen || full
							? 'radiance'
							: 'won'
						: all === 0
							? 'guarantee'
							: 'open',
				asks: win && (f.radiance !== null || (chance > 1e-9 && !full)),
				seen,
				past
			};
			const radiance = win && f.radiance === false ? NOTHING : rollSpread(free, 'radiance');
			const plain = seen ? NOTHING : rollSpread(free, 'won');
			free = plus(plus(radiance, plain), held);
			held = NOTHING;
		}
		const sum = sumOf(free) + sumOf(held);
		if (sum > 0) {
			free = scaled(free, 1 / sum);
			held = scaled(held, 1 / sum);
		} else {
			// Nothing is left of it. The rows after it are still drawn, from
			// what is usual, and what went wrong before a Radiance is moot.
			if (!past) possible = false;
			if (f.kind === 'standard') held = SETTLED_SPREAD;
			else free = SETTLED_SPREAD;
		}
	}

	const spread = guaranteed ? held : free;
	const total = sumOf(spread);
	return {
		spread: possible ? scaled(spread, 1 / total) : null,
		guaranteed,
		rows,
		anchored: seenAt >= 0 || start !== null
	};
}

/** Is there anything left to ask of the line's older end? */
export const isSettled = (r: LineReading): boolean =>
	r.anchored || (r.spread !== null && isSure(r.spread));

/** A counter as Odds keeps it: its likeliest, and the spread where it is open. */
export function counterOf(spread: CounterSpread): {
	counter: ReturnType<typeof likeliest>;
	spread: CounterSpread | null;
} {
	return { counter: likeliest(spread), spread: Math.max(...spread) > 1 - 1e-9 ? null : spread };
}

/** The 5★s of an imported history as a line's rows, newest first, back to 5.0. */
export function historyRows(
	h: CharacterHistory,
	versionAt: (time: string) => string | null
): LineRow[] {
	return h.fives
		.filter((f) => f.time >= RADIANCE_SINCE && f.kind !== 'plain')
		.map((f) => ({
			name: f.name,
			kind: f.kind as LineRow['kind'],
			version: versionAt(f.time),
			asks: false,
			seen: false,
			past: false
		}))
		.reverse();
}

// ── Who it can have been ────────────────────────────────────────────────────

/** Every character banner since 5.0 that has opened by `now`, newest first. */
export function phasesUpTo(now: number): Banner[] {
	return ARCHIVE.filter(
		(b) =>
			b.kind === 'character' &&
			earliestStart(b) >= RADIANCE_SINCE &&
			// UTC+8 is the first server to reach a banner that opens on its own clock.
			Date.parse(`${b.start.replace(' ', 'T')}+08:00`) <= now
	).reverse();
}

/** Where a pick goes: the line's older end, its newer end, or in place of a row. */
export type LineSlot = 'older' | 'newer' | number;

/** What fits a slot, from the 5★s on either side of it. */
export function slotRules(line: Line, slot: LineSlot) {
	const { fives } = line;
	const newer = slot === 'older' ? fives.at(-1) : slot === 'newer' ? undefined : fives[slot - 1];
	const older = slot === 'older' ? undefined : slot === 'newer' ? fives[0] : fives[slot + 1];
	// Not every 5★ says which banner it came from, so the nearest that does bounds it.
	const at = slot === 'older' ? fives.length : slot === 'newer' ? -1 : slot;
	const phaseOf = (f: LineFive | undefined) => (f?.kind === 'featured' ? f.phase : null);
	return {
		/** A lost 50/50 is followed by its guarantee, so two never touch. */
		standard: newer?.kind !== 'standard' && older?.kind !== 'standard',
		until: fives.slice(0, Math.max(0, at)).map(phaseOf).filter(Boolean).at(-1) ?? null,
		since:
			fives
				.slice(at + 1)
				.map(phaseOf)
				.find(Boolean) ?? null
	};
}

export function place(line: Line, slot: LineSlot, five: LineFive): Line {
	const fives = [...line.fives];
	if (slot === 'older') fives.push(five);
	else if (slot === 'newer') fives.unshift(five);
	else fives[slot] = five;
	return { ...line, fives };
}

// ── Kept in the profile ─────────────────────────────────────────────────────

/** A saved line, read back; anything it can't read makes an empty one. */
export function parseLine(raw: unknown): Line {
	const r = raw as { v?: unknown; fives?: unknown; start?: unknown } | null | undefined;
	if (typeof r !== 'object' || r === null || r.v !== 1 || !Array.isArray(r.fives))
		return emptyLine();
	const text = (v: unknown) => (typeof v === 'string' ? v : null);
	const fives: LineFive[] = [];
	for (const f of r.fives as Record<string, unknown>[]) {
		if (f?.kind === 'standard') fives.push({ kind: 'standard' });
		else if (f?.kind === 'featured')
			fives.push({
				kind: 'featured',
				name: text(f.name),
				phase: text(f.phase),
				radiance: typeof f.radiance === 'boolean' ? f.radiance : null
			});
		else return emptyLine();
	}
	const start = r.start === 'held' || r.start === 'none' || r.start === 'unsure' ? r.start : null;
	return { fives, start };
}

export const saveLine = (line: Line) => ({ v: 1, ...line });
