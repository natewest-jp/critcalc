// One banner's history, read for the Chases and the Timeline
// (docs/design/wish-history-plan.md §6): pity at every wish, what each 5★
// was, the chases, and the sessions. Built from the wish log. The character
// banner's model is the Radiance helper's (`wishHistory.ts`), so the two never
// disagree; the weapon banner's losses are read from the banner archive.

import { RADIANCE_RESET, type CounterSpread, type RadianceCounter } from './wish';
import { isLoss, RADIANCE_SINCE, replayHistory, type StepKind } from './wishHistory';
import type { LogBanner, LogRow } from '$lib/storage/wishLog';
import { bannerAt } from './banners';

/**
 * The banners the Timeline shows. The beginners' banner is left out: it ends
 * after 20 wishes, so it never holds pity.
 */
export type HistoryBanner = Exclude<LogBanner, 'beginner'>;
export const HISTORY_BANNERS = ['character', 'weapon', 'standard', 'chronicled'] as const;

/**
 * What a 5★ was. `plain` is one the export says nothing more about: a standard
 * one, or a Chronicled one, where the item charted isn't recorded. On the
 * weapon banner, `won` means only that a featured weapon came without a loss
 * before it: the 75/25 won, or a Fate Point paid, and the export doesn't say
 * which. So the page calls it "featured" there, never "won" (⚓ Nate
 * 2026-12-15).
 */
export type FiveKind = StepKind | 'plain';

/**
 * One wish, with the 5★ pity it reached (1 on the first wish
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
 * into it and after it. Both are null where there is no counter: before 5.0,
 * when a 5★ was a win, a loss, or the guarantee a loss gave, and on every
 * banner but the character banner. `chance` is the model's chance of a featured
 * character going in.
 */
export type Five = HWish & {
	kind: FiveKind;
	before: RadianceCounter | null;
	counter: RadianceCounter | null;
	chance: number;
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

export type WishHistory = {
	banner: HistoryBanner;
	wishes: HWish[];
	fives: Five[];
	chases: Chase[];
	open: OpenChase | null;
	sessions: Session[];
	/** After the last wish: pity, a guarantee held, and the counter (null with no 5★ since 5.0). */
	pity: number;
	guaranteed: boolean;
	counter: RadianceCounter | null;
	/** The counter's spread, where the history leaves it open between values; null where it doesn't. */
	spread: CounterSpread | null;
};
export type CharacterHistory = WishHistory & { banner: 'character' };

const SESSION_GAP_MS = 2 * 60 * 1000;
const ms = (t: string) => Date.parse(t.replace(' ', 'T') + 'Z');

/** Every wish with its pity, oldest first. */
function withPity(rows: readonly LogRow[]): HWish[] {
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
	return wishes;
}

/** All on one value. */
const isSettled = (s: CounterSpread) => s.some((w) => w === 1);

export function characterHistory(rows: readonly LogRow[]): CharacterHistory {
	const wishes = withPity(rows);

	// What each 5★ was. From 5.0 on, the Radiance helper's replay says (it
	// carries a guarantee in from before 5.0); before it, a loss gives the
	// guarantee and nothing more.
	const fiveWishes = wishes.filter((w) => w.star === 5);
	const replay = replayHistory(fiveWishes);
	const fives: Five[] = [];
	let held = false;
	let k = 0;
	for (const w of fiveWishes) {
		if (w.time >= RADIANCE_SINCE) {
			const before = k > 0 ? replay.steps[k - 1].counter : RADIANCE_RESET;
			const step = replay.steps[k++];
			fives.push({ ...w, kind: step.kind, before, counter: step.counter, chance: step.chance });
		} else {
			const kind: StepKind = held ? 'guarantee' : isLoss(w.name, w.time) ? 'lost' : 'won';
			held = kind === 'lost';
			fives.push({
				...w,
				kind,
				before: null,
				counter: null,
				chance: kind === 'guarantee' ? 1 : 0.5
			});
		}
	}
	return {
		...assemble('character', wishes, fives),
		banner: 'character',
		counter: replay.steps.length > 0 ? replay.counter : null,
		spread: isSettled(replay.spread) ? null : replay.spread
	};
}

/** The standard banner's 5★ weapons, which a lost 75/25 gives. */
const STANDARD_FIVE_STAR_WEAPONS: ReadonlySet<string> = new Set([
	"Amos' Bow",
	'Aquila Favonia',
	'Lost Prayer to the Sacred Winds',
	'Primordial Jade Winged-Spear',
	'Skyward Atlas',
	'Skyward Blade',
	'Skyward Harp',
	'Skyward Pride',
	'Skyward Spine',
	"Wolf's Gravestone"
]);

/**
 * Was this weapon banner 5★ a lost 75/25? The archive says, since a standard
 * weapon can be featured too. Where it can't (a banner newer than the
 * archive), a standard weapon counts as a loss.
 */
function isWeaponLoss(name: string, time: string): boolean {
	const b = bannerAt('weapon', time);
	return b ? !b.five.includes(name) : STANDARD_FIVE_STAR_WEAPONS.has(name);
}

/** One banner's history, whichever banner it is. */
export function bannerHistory(banner: HistoryBanner, rows: readonly LogRow[]): WishHistory {
	if (banner === 'character') return characterHistory(rows);
	const wishes = withPity(rows);
	let held = false;
	const fives = wishes
		.filter((w) => w.star === 5)
		.map((w): Five => {
			let kind: FiveKind = 'plain';
			if (banner === 'weapon') {
				// A loss is a loss even after another, which only wishes missing
				// from the history can show.
				kind = isWeaponLoss(w.name, w.time) ? 'lost' : held ? 'guarantee' : 'won';
				held = kind === 'lost';
			}
			return { ...w, kind, before: null, counter: null, chance: 1 };
		});
	return assemble(banner, wishes, fives);
}

/** Whether a banner has a featured 5★ to chase, and so has chases. */
export const hasChases = (banner: HistoryBanner) => banner === 'character' || banner === 'weapon';

/** The chases, the sessions, and where the history stands, from its wishes and 5★s. */
function assemble(banner: HistoryBanner, wishes: HWish[], fives: Five[]): WishHistory {
	const chases: Chase[] = [];
	let from = 0;
	let lost: Five | undefined;
	let lostFrom = 0;
	for (const f of hasChases(banner) ? fives : []) {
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
		hasChases(banner) && (from < wishes.length || lost)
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
		banner,
		wishes,
		fives,
		chases,
		open,
		sessions,
		pity: wishes.length - (last ? last.i + 1 : 0),
		guaranteed: last?.kind === 'lost',
		counter: null,
		spread: null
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
	spread: CounterSpread | null;
	/** Wishes since the weapon banner's last 5★; null with no weapon wishes. */
	weaponPity: number | null;
};

export function historyOdds(
	h: CharacterHistory,
	weapon: readonly LogRow[] | undefined
): HistoryOdds {
	const last = h.wishes[h.wishes.length - 1];
	// No 5★ since 5.0 leaves the counter where 5.0 set every account's.
	const counter = h.counter ?? (last && last.time >= RADIANCE_SINCE ? RADIANCE_RESET : null);
	return {
		pity: h.pity,
		guaranteed: h.guaranteed,
		counter,
		spread: h.spread,
		weaponPity: weapon?.length ? pityAfter(weapon) : null
	};
}
