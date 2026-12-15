// What the Tracker's frame reads from a character banner history: the Chases'
// columns, the 50/50 record and the characters pulled for the side column,
// and one character's copies for the highlight. Pure, so the views and the
// column agree on every number.

import type { Chase, CharacterHistory, Five } from './history';
import type { StepKind } from './wishHistory';
import type { WishLog } from '$lib/storage/wishLog';

/** One column of the Chases: a finished chase, or the one under way. */
export type Col = {
	chase: Chase | null;
	open: boolean;
	lost?: Five;
	top?: Five;
	total: number;
	/** Its first and last wish. */
	from: number;
	to: number;
};

export function chaseColumns(h: CharacterHistory): Col[] {
	const cols: Col[] = h.chases.map((c) => ({
		chase: c,
		open: false,
		lost: c.lost,
		top: c.top,
		total: c.total,
		from: c.from,
		to: c.to
	}));
	if (h.open)
		cols.push({
			chase: null,
			open: true,
			lost: h.open.lost,
			total: (h.open.lost?.pity ?? 0) + h.open.wishes,
			from: h.open.from,
			to: h.wishes.length - 1
		});
	return cols;
}

/** The column a wish falls in, or -1 before the first. */
export function columnOf(cols: readonly Col[], i: number): number {
	return cols.findIndex((c) => i >= c.from && i <= c.to);
}

/** The column shown when nothing is chosen: the newest finished chase. */
export function defaultColumn(cols: readonly Col[]): number {
	return cols.length - (cols[cols.length - 1]?.open && cols.length > 1 ? 2 : 1);
}

/** How the 50/50s went, and the wishes each featured 5★ took on average. */
export type Record = {
	won: number;
	lost: number;
	radiance: number;
	/** Finished chases, and their mean length in wishes (0 with none). */
	chases: number;
	average: number;
};

export function fiftyFiftyRecord(h: CharacterHistory): Record {
	const n = (k: StepKind) => h.fives.filter((f) => f.kind === k).length;
	const total = h.chases.reduce((s, c) => s + c.total, 0);
	return {
		won: n('won'),
		lost: n('lost'),
		radiance: n('radiance'),
		chases: h.chases.length,
		average: h.chases.length ? total / h.chases.length : 0
	};
}

/** A character the history pulled, with its copies. */
export type Pulled = { name: string; star: 4 | 5; copies: number };

/**
 * Every character the history pulled, 5★s then 4★s, most copies first. 4★
 * weapons are left out: the highlight follows characters.
 */
export function pulledCharacters(h: CharacterHistory): Pulled[] {
	const n = new Map<string, Pulled>();
	for (const w of h.wishes) {
		if (w.star === 3 || !w.character) continue;
		const p = n.get(w.name) ?? { name: w.name, star: w.star, copies: 0 };
		p.copies++;
		n.set(w.name, p);
	}
	return [...n.values()].sort(
		(a, b) => b.star - a.star || b.copies - a.copies || a.name.localeCompare(b.name)
	);
}

/** One copy of a character: its wish, and for a 5★, what it was. */
export type Copy = { i: number; time: string; pity: number; kind?: StepKind };

export function copiesOf(h: CharacterHistory, name: string): Copy[] {
	const out: Copy[] = [];
	for (const w of h.wishes) {
		if (w.name !== name || !w.character || w.star === 3) continue;
		out.push({
			i: w.i,
			time: w.time,
			pity: w.pity,
			kind: w.star === 5 ? h.fives.find((f) => f.i === w.i)?.kind : undefined
		});
	}
	return out;
}

/** The session a wish is in (the last one, past the end). */
export function sessionOf(h: CharacterHistory, i: number): number {
	const k = h.sessions.findIndex((s) => s.to >= i);
	return k < 0 ? h.sessions.length - 1 : k;
}

/**
 * Every 3★ weapon the log holds, across every banner, most first: a bit of
 * fun under the charts (⚓ Nate 2026-12-14), never a figure the views lean on.
 */
export function threeStarTally(log: WishLog | null | undefined): {
	name: string;
	count: number;
}[] {
	const n = new Map<string, number>();
	for (const rows of Object.values(log?.banners ?? {}))
		for (const [, name, star] of rows ?? []) if (star === 3) n.set(name, (n.get(name) ?? 0) + 1);
	return [...n]
		.map(([name, count]) => ({ name, count }))
		.sort((a, b) => b.count - a.count || a.name.localeCompare(b.name));
}

/** The wishes the Timeline's cursor stops on: every 4★ and 5★, weapons too. */
export function cursorStops(h: CharacterHistory): number[] {
	return h.wishes.filter((w) => w.star > 3).map((w) => w.i);
}

/**
 * The stop the cursor rests on for the Tracker's wish: that wish, or the
 * last stop before it (a chase under way can end on a 3★); the newest stop
 * with no wish chosen; -1 with no stops.
 */
export function cursorAt(stops: readonly number[], focus: number): number {
	if (!stops.length) return -1;
	if (focus < 0) return stops[stops.length - 1];
	let k = -1;
	for (const s of stops) if (s <= focus) k = s;
	return k < 0 ? stops[0] : k;
}
