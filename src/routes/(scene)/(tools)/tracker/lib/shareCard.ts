// What the share card says (docs/design/wish-history-plan.md §9): a period of
// the character banner's history, and its figures from `readouts.ts`, so the
// card and the Overview can't disagree. Pure; `shareCardPaint.ts` draws it.

import type { WishLog } from '$lib/storage/wishLog';
import type { Chase, CharacterHistory, Five } from './history';
import {
	fiftyFiftyRecord,
	logTotals,
	luck,
	type Luck,
	type Record as FiftyRecord
} from './readouts';

/** Everything the card can show, in the card's order; each can be left out. */
export const CARD_PARTS = [
	'pity',
	'fifty',
	'chase',
	'chases',
	'famous',
	'nemesis',
	'wishes'
] as const;
export type CardPart = (typeof CARD_PARTS)[number];
/** The parts that are luck, turned on and off together or one by one (⚓ Nate 2026-12-15). */
export const LUCK_PARTS = ['pity', 'fifty', 'chase'] as const satisfies readonly CardPart[];

/**
 * The pulls everyone groans at, one to a rarity (⚓ Nate 2026-12-15), by the
 * export's English names. The plurals are English's.
 */
export const FAMOUS = [
	{ name: 'Debate Club', many: 'Debate Clubs' },
	{ name: 'Eye of Perception', many: 'Eyes of Perception' },
	{ name: 'Qiqi', many: 'Qiqis' }
] as const;

/** What the player chose: a year (null: the whole history), and the parts shown. */
export type CardPick = { year: string | null; show: Record<CardPart, boolean> };

/**
 * A new card shows everything but the wishes made, so nobody shares their
 * total by accident (⚓ Nate 2026-12-15, on Claude's recommendation).
 */
export const newCard = (): CardPick => ({
	year: null,
	show: {
		pity: true,
		fifty: true,
		chase: true,
		chases: true,
		famous: true,
		nemesis: true,
		wishes: false
	}
});

/**
 * The card's width, and its height with everything on it, in its own px. The
 * dialog holds that much room whatever is shown, so its checkboxes never move
 * (⚓ Nate 2026-12-15).
 */
export const CARD_SHAPE = { w: 1200, full: 1241 };

/** 🎛️ The most chases a card holds with their busts still readable; the newest are kept. */
export const MAX_CHASES = 24;

/** The years the character banner was wished on, newest first. */
export function cardYears(h: CharacterHistory): string[] {
	return [...new Set(h.wishes.map((w) => w.time.slice(0, 4)))].sort().reverse();
}

export type CardFacts = {
	luck: Luck;
	/** Every chase of the period, counted. */
	record: FiftyRecord;
	/** The newest of them, oldest first, at most `MAX_CHASES`. */
	chases: Chase[];
	/** The character banner's first and last wish of the period; null with none. */
	span: { first: string; last: string } | null;
	/** Wishes on every banner; null with none. */
	totals: ReturnType<typeof logTotals>;
	/** How many of each of `FAMOUS`, on every banner. None is worth showing too. */
	famous: number[];
	/** Who won the most of the player's 50/50s; null with none lost. */
	nemesis: Nemesis | null;
};

export type Nemesis = { name: string; count: number };

/** The standard character most 50/50s were lost to; on a tie, the latest to win one. */
export function nemesisOf(fives: readonly Five[]): Nemesis | null {
	const n = new Map<string, number>();
	let top: Nemesis | null = null;
	for (const f of fives) {
		if (f.kind !== 'lost') continue;
		const count = (n.get(f.name) ?? 0) + 1;
		n.set(f.name, count);
	}
	for (const f of fives) {
		const count = f.kind === 'lost' ? n.get(f.name)! : 0;
		if (count && count >= (top?.count ?? 0)) top = { name: f.name, count };
	}
	return top;
}

/**
 * A period's figures. The history is replayed whole before it is cut, so a
 * year that opens on a guarantee reads as one. A 5★ counts in the year it
 * came, with all its pity, and a chase in the year its featured 5★ came.
 */
export function cardFacts(
	h: CharacterHistory,
	log: WishLog | null,
	year: string | null
): CardFacts {
	const inYear = (t: string) => year === null || t.startsWith(year);
	const fives = h.fives.filter((f) => inYear(f.time));
	const chases = h.chases.filter((c) => inYear(c.top.time));
	const part: WishLog | null = log && {
		v: 1,
		banners: Object.fromEntries(
			Object.entries(log.banners).map(([b, rows]) => [b, rows?.filter((r) => inYear(r[0]))])
		)
	};
	const wishes = h.wishes.filter((w) => inYear(w.time));
	return {
		span: wishes.length ? { first: wishes[0].time, last: wishes[wishes.length - 1].time } : null,
		luck: luck({ fives }),
		record: fiftyFiftyRecord({ fives, chases }),
		chases: chases.slice(-MAX_CHASES),
		totals: logTotals(part),
		nemesis: nemesisOf(fives),
		famous: FAMOUS.map(({ name }) =>
			Object.values(part?.banners ?? {}).reduce(
				(n, rows) => n + (rows?.filter((r) => r[1] === name).length ?? 0),
				0
			)
		)
	};
}
