// The character banner's history, read for the Chases and the Timeline
// (docs/design/wish-history-plan.md §6): pity at every wish, what each 5★
// was, the chases, and the sessions. Built from the wish log; the model is
// the Radiance helper's (`wishHistory.ts`), so the two never disagree.

import { RADIANCE_RESET, type RadianceCounter } from './wish';
import { isLoss, RADIANCE_SINCE, replayHistory, type StepKind } from './wishHistory';
import type { LogRow } from '$lib/storage/wishLog';

/**
 * One character banner wish, with the 5★ pity it reached (1 on the first wish
 * after a 5★), and the 4★ pity (1 on the first after a 4★). A 5★ leaves the
 * 4★ count alone, so a 4★ it displaces comes on the 11th.
 */
export type HWish = {
	i: number;
	time: string;
	name: string;
	star: 3 | 4 | 5;
	character: boolean;
	pity: number;
	pity4: number;
};

/**
 * A 5★ and what it was. `before` and `counter` are the Radiance counter going
 * into it and after it, and null before 5.0, when there was no counter: a 5★
 * then was a win, a loss, or the guarantee a loss gave.
 */
export type Five = HWish & {
	kind: StepKind;
	before: RadianceCounter | null;
	counter: RadianceCounter | null;
};

/**
 * One chase: the wishes from one featured 5★ to the next. A loss and the
 * guarantee it gave are one chase, so `lost` rides under `top` and `total`
 * counts both runs.
 */
export type Chase = { from: number; to: number; lost?: Five; top: Five; total: number };

/** The chase under way: wishes since the last 5★, and a loss it already holds. */
export type OpenChase = { from: number; wishes: number; lost?: Five };

/** Wishes made together: one banner's pulls, each within two minutes of the last. */
export type Session = { from: number; to: number };

export type CharacterHistory = {
	wishes: HWish[];
	fives: Five[];
	chases: Chase[];
	open: OpenChase | null;
	sessions: Session[];
	/** After the last wish: pity, a guarantee held, and the counter (null with no 5★ since 5.0). */
	pity: number;
	guaranteed: boolean;
	counter: RadianceCounter | null;
};

const SESSION_GAP_MS = 2 * 60 * 1000;
const ms = (t: string) => Date.parse(t.replace(' ', 'T') + 'Z');

export function characterHistory(rows: readonly LogRow[]): CharacterHistory {
	const wishes: HWish[] = [];
	let pity = 0;
	let pity4 = 0;
	for (const [time, name, star, character] of rows) {
		pity++;
		pity4++;
		wishes.push({ i: wishes.length, time, name, star, character: character === 1, pity, pity4 });
		if (star === 5) pity = 0;
		if (star === 4) pity4 = 0;
	}

	// What each 5★ was. From 5.0 on, the Radiance helper's replay says (it
	// carries a guarantee in from before 5.0); before it, a loss gives the
	// guarantee and nothing more.
	const fiveWishes = wishes.filter((w) => w.star === 5);
	const replay = replayHistory(fiveWishes);
	const fives: Five[] = [];
	let held = false;
	let k = 0;
	for (const w of fiveWishes) {
		if (w.time.slice(0, 10) >= RADIANCE_SINCE) {
			const before = k > 0 ? replay.steps[k - 1].counter : RADIANCE_RESET;
			const step = replay.steps[k++];
			fives.push({ ...w, kind: step.kind, before, counter: step.counter });
		} else {
			const kind: StepKind = held ? 'guarantee' : isLoss(w.name, w.time) ? 'lost' : 'won';
			held = kind === 'lost';
			fives.push({ ...w, kind, before: null, counter: null });
		}
	}

	const chases: Chase[] = [];
	let from = 0;
	let lost: Five | undefined;
	let lostFrom = 0;
	for (const f of fives) {
		if (f.kind === 'lost') {
			lost = f;
			lostFrom = from;
		} else if (lost) {
			chases.push({ from: lostFrom, to: f.i, lost, top: f, total: lost.pity + f.pity });
			lost = undefined;
		} else {
			chases.push({ from, to: f.i, top: f, total: f.pity });
		}
		from = f.i + 1;
	}
	const open =
		from < wishes.length || lost
			? { from: lost ? lostFrom : from, wishes: wishes.length - from, lost }
			: null;

	const sessions: Session[] = [];
	for (let i = 0; i < wishes.length; i++) {
		const s = sessions[sessions.length - 1];
		if (s && ms(wishes[i].time) - ms(wishes[s.to].time) <= SESSION_GAP_MS) s.to = i;
		else sessions.push({ from: i, to: i });
	}

	const last = fives[fives.length - 1];
	return {
		wishes,
		fives,
		chases,
		open,
		sessions,
		pity: wishes.length - (last ? last.i + 1 : 0),
		guaranteed: last?.kind === 'lost',
		counter: replay.steps.length > 0 ? replay.counter : null
	};
}

/** Wishes since a banner's last 5★ (all of them, with none): its pity now. */
export function pityAfter(rows: readonly LogRow[]): number {
	let k = rows.length - 1;
	while (k >= 0 && rows[k][2] !== 5) k--;
	return rows.length - 1 - k;
}

/** Every 4★ character in the history, most copies first, then by name. */
export function fourStarCharacters(h: CharacterHistory): { name: string; copies: number }[] {
	const n = new Map<string, number>();
	for (const w of h.wishes)
		if (w.star === 4 && w.character) n.set(w.name, (n.get(w.name) ?? 0) + 1);
	return [...n]
		.map(([name, copies]) => ({ name, copies }))
		.sort((a, b) => b.copies - a.copies || a.name.localeCompare(b.name));
}

/** What Odds reads from a history: the state after its last wish. */
export type HistoryOdds = {
	pity: number;
	guaranteed: boolean;
	counter: RadianceCounter | null;
	/** Wishes since the weapon banner's last 5★; null with no weapon wishes. */
	weaponPity: number | null;
};

export function historyOdds(
	h: CharacterHistory,
	weapon: readonly LogRow[] | undefined
): HistoryOdds {
	const last = h.wishes[h.wishes.length - 1];
	// No 5★ since 5.0 leaves the counter where 5.0 set every account's.
	const counter =
		h.counter ?? (last && last.time.slice(0, 10) >= RADIANCE_SINCE ? RADIANCE_RESET : null);
	return {
		pity: h.pity,
		guaranteed: h.guaranteed,
		counter,
		weaponPity: weapon?.length ? pityAfter(weapon) : null
	};
}
