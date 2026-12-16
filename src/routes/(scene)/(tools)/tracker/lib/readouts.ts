// What the Tracker's frame reads from a banner's history: the Chases'
// columns, the 50/50 record, the characters and weapons pulled, and one's
// copies for the highlight. Pure, so the views and the
// column agree on every number.

import {
	hasChases,
	HISTORY_BANNERS,
	pityAfter,
	type Chase,
	type CharacterHistory,
	type Five,
	type FiveKind,
	type HistoryBanner,
	type WishHistory
} from './history';
import type { StepKind } from './wishHistory';
import {
	BANNERS,
	cdfStats,
	dropPmf,
	featuredChance,
	featuredPmf,
	nextCounter,
	RADIANCE_CHANCE,
	RADIANCE_RESET,
	toCdf,
	type RadianceCounter
} from './wish';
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

/** The chase under the pointer (its column), and the side the pointer is on. */
export type HotChase = { col: number; from: 'chart' | 'panel' } | null;

export function chaseColumns(h: WishHistory): Col[] {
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

export function fiftyFiftyRecord(h: Pick<CharacterHistory, 'fives' | 'chases'>): Record {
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

/**
 * Where the character banner stands: a history's own, or Odds' settings where
 * there is no history. A null counter is one that isn't known, and `assumed`
 * below is what it is read as: the one 5.0 set, for a history, or null for
 * the official 55%, as Odds reads its "Don't know".
 */
export type Standing = Pick<CharacterHistory, 'pity' | 'guaranteed' | 'counter'>;

/**
 * What the next 5★ is: held by the guarantee, featured because the Radiance
 * counter is full (the model makes the next 50/50 a Radiance, as Odds' chart
 * does), or a 50/50.
 */
export type NextFive = 'guaranteed' | 'radiance' | 'fifty';

export function nextFive(h: Standing): NextFive {
	if (h.guaranteed) return 'guaranteed';
	return h.counter === 3 ? 'radiance' : 'fifty';
}

/**
 * The model's chance the next 5★ is the featured character: certain on a
 * guarantee, else the counter's. The next wish is made today, so a history
 * with no 5★ since 5.0 (or none after it at all) is at the counter 5.0 set.
 */
export function nextFeatured(
	h: Standing,
	assumed: RadianceCounter | null = RADIANCE_RESET
): number {
	return h.guaranteed ? 1 : featuredChance(BANNERS.character, h.counter ?? assumed);
}

/**
 * The chance each of the next pulls is the one that brings the next featured
 * 5★ (index 0 unused). It has one spike where the next 5★ is sure to be
 * featured, and two on a 50/50, the second for a loss and its guarantee.
 */
export function nextFeaturedPmf(
	h: Standing,
	assumed: RadianceCounter | null = RADIANCE_RESET
): number[] {
	const certain = nextFeatured(h, assumed) === 1;
	return featuredPmf(BANNERS.character, h.pity, certain, h.counter ?? assumed);
}

/** One spike of that curve: its pulls from now, and the chance of having the 5★ by its end. */
export type Landing = { from: number; to: number; chance: number };

/** How tall a pull stands, against its spike's peak, to count as in the spike. */
const SPIKE = 0.15;

/**
 * When the next featured 5★ is likely to land: one spike, or two on a 50/50.
 * Each is measured on its own outcome (the 50/50 won, or lost and then held),
 * so the long flat run before soft pity never counts as part of it.
 */
export function landings(h: Standing, assumed: RadianceCounter | null = RADIANCE_RESET): Landing[] {
	const all = nextFeaturedPmf(h, assumed);
	const cdf = toCdf(all);
	const win = nextFeatured(h, assumed);
	const first = dropPmf(BANNERS.character, h.pity).map((v) => v * win);
	const outcomes = win === 1 ? [first] : [first, all.map((v, k) => v - (first[k] ?? 0))];
	return outcomes.map((pmf) => {
		let peak = 1;
		for (let k = 1; k < pmf.length; k++) if (pmf[k] > pmf[peak]) peak = k;
		const floor = pmf[peak] * SPIKE;
		let from = peak;
		let to = peak;
		while (from > 1 && pmf[from - 1] >= floor) from--;
		while (to + 1 < pmf.length && pmf[to + 1] >= floor) to++;
		return { from, to, chance: cdf[to] };
	});
}

/**
 * The other banners that hold pity, in the Overview's order, with the wish
 * their 5★ is certain by. The standard banner and the Chronicled Wish run on
 * the character banner's table (`docs/library/game/wish-mechanics.md`); the
 * weapon banner is certain at 77, as in Odds, where the game promises 80. The
 * beginners' banner ends after 20 wishes, so it holds none.
 */
const OTHER_BANNERS = [
	{ banner: 'weapon', hard: BANNERS.weapon.hard },
	{ banner: 'standard', hard: BANNERS.character.hard },
	{ banner: 'chronicled', hard: BANNERS.character.hard }
] as const;

/** Where one of the other banners stands: its pity, and the pulls left to hard pity. */
export type BannerNow = {
	banner: (typeof OTHER_BANNERS)[number]['banner'];
	pity: number;
	hard: number;
	left: number;
};

/**
 * Every other banner the player has wished on. Pity is the whole state here:
 * what the next 5★ will be on the weapon and Chronicled banners turns on Fate
 * Points, which an export doesn't record (plan §4.7). With wishes missing from
 * the history the count can pass hard pity, and then one pull is left.
 */
export function otherBanners(log: WishLog | null | undefined): BannerNow[] {
	return OTHER_BANNERS.flatMap(({ banner, hard }) => {
		const rows = log?.banners[banner];
		if (!rows?.length) return [];
		const pity = pityAfter(rows);
		return [{ banner, pity, hard, left: Math.max(1, hard - pity) }];
	});
}

/** The model's mean pity per 5★ on the character banner, from a fresh start. */
export const MODEL_PITY = cdfStats(toCdf(dropPmf(BANNERS.character))).mean;

/**
 * The model's mean wishes per featured 5★ in the long run: `MODEL_PITY` for
 * each 5★ a chase takes, which is one, plus one more for each 50/50 lost. The
 * share lost is read off the counter's steady state (chase by chase, where
 * each 50/50 leaves the counter), and comes to the official 45%.
 */
export const MODEL_CHASE = (() => {
	let p = [0, 1, 0, 0];
	for (let n = 0; n < 500; n++) {
		const q = [0, 0, 0, 0];
		p.forEach((w, k) => {
			const c = k as RadianceCounter;
			const r = RADIANCE_CHANCE[c];
			q[nextCounter(c, 'radiance')] += w * r;
			q[nextCounter(c, 'won')] += (w * (1 - r)) / 2;
			q[nextCounter(c, 'lost')] += (w * (1 - r)) / 2;
		});
		p = q;
	}
	const lost = p.reduce((s, w, k) => s + (w * (1 - RADIANCE_CHANCE[k as RadianceCounter])) / 2, 0);
	return MODEL_PITY * (1 + lost);
})();

/**
 * The quickest and longest finished chases, in wishes (the newer on a tie);
 * null with none. The chase under way is never a record.
 */
export function chaseExtremes(h: CharacterHistory): { quickest: Chase; longest: Chase } | null {
	if (!h.chases.length) return null;
	let quickest = h.chases[0];
	let longest = h.chases[0];
	for (const c of h.chases) {
		if (c.total <= quickest.total) quickest = c;
		if (c.total >= longest.total) longest = c;
	}
	return { quickest, longest };
}

/**
 * The two luck figures, each beside what the model expects (plan §6): pity
 * luck and 50/50 luck move independently, so they stay apart.
 *
 * `pity`: the 5★s and their mean pity (0 with none), against `MODEL_PITY`.
 * `fifty`: the 50/50s rolled (every 5★ but a guarantee), those lost, those
 * won (a likely Radiance among them, and counted again in `radiance`), and
 * the losses the model expects along the history's own path: an even chance
 * before 5.0, then (1 − the Radiance chance at the counter going in) / 2, so
 * a 50/50 at a full counter expects none.
 */
export type Luck = {
	pity: { fives: number; average: number; expected: number };
	fifty: { rolled: number; lost: number; won: number; radiance: number; expected: number };
};

export function luck(h: Pick<CharacterHistory, 'fives'>): Luck {
	const pity = h.fives.reduce((s, f) => s + f.pity, 0);
	let rolled = 0;
	let lost = 0;
	let radiance = 0;
	let expected = 0;
	for (const f of h.fives) {
		if (f.kind === 'guarantee') continue;
		rolled++;
		if (f.kind === 'lost') lost++;
		if (f.kind === 'radiance') radiance++;
		expected += f.before === null ? 1 / 2 : (1 - RADIANCE_CHANCE[f.before]) / 2;
	}
	return {
		pity: {
			fives: h.fives.length,
			average: h.fives.length ? pity / h.fives.length : 0,
			expected: MODEL_PITY
		},
		fifty: { rolled, lost, won: rolled - lost, radiance, expected }
	};
}

/** The banners a log has wishes on, of those a view can show, in the picker's order. */
export function bannersIn(
	log: WishLog | null | undefined,
	view: 'chases' | 'timeline'
): HistoryBanner[] {
	return HISTORY_BANNERS.filter(
		(b) => !!log?.banners[b]?.length && (view === 'timeline' || hasChases(b))
	);
}

/** A character or weapon the history pulled, with its copies. */
export type Pulled = { name: string; star: 4 | 5; copies: number; character: boolean };

/**
 * Everyone the history pulled, 5★s then 4★s, most copies first. Weapons
 * count on every banner but the character banner, where the highlight follows
 * characters.
 */
export function pulledItems(h: WishHistory): Pulled[] {
	const n = new Map<string, Pulled>();
	for (const w of h.wishes) {
		if (w.star === 3 || (h.banner === 'character' && !w.character)) continue;
		const p = n.get(w.name) ?? { name: w.name, star: w.star, copies: 0, character: w.character };
		p.copies++;
		n.set(w.name, p);
	}
	return [...n.values()].sort(
		(a, b) => b.star - a.star || b.copies - a.copies || a.name.localeCompare(b.name)
	);
}

/** One copy of a character or weapon: its wish, and for a 5★, what it was. */
export type Copy = { i: number; time: string; pity: number; kind?: FiveKind };

export function copiesOf(h: WishHistory, name: string): Copy[] {
	const out: Copy[] = [];
	for (const w of h.wishes) {
		if (w.name !== name || w.star === 3) continue;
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
export function sessionOf(h: WishHistory, i: number): number {
	const k = h.sessions.findIndex((s) => s.to >= i);
	return k < 0 ? h.sessions.length - 1 : k;
}

/** Every wish the log holds, across every banner, and the first and last; null with none. */
export function logTotals(
	log: WishLog | null | undefined
): { wishes: number; first: string; last: string } | null {
	let wishes = 0;
	let first = '';
	let last = '';
	for (const rows of Object.values(log?.banners ?? {})) {
		if (!rows?.length) continue;
		wishes += rows.length;
		const a = rows[0][0];
		const b = rows[rows.length - 1][0];
		if (!first || a < first) first = a;
		if (b > last) last = b;
	}
	return wishes ? { wishes, first, last } : null;
}

/** The wishes the Timeline's cursor stops on: every 4★ and 5★, weapons too. */
export function cursorStops(h: WishHistory): number[] {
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
