// The wish log: every wish a player has imported, kept in their profile
// (`ProfileRecord.wishLog`; docs/design/wish-history-plan.md §2, round 2).
// Read from an export by the Tracker (`tracker/lib/wishLog.ts`). One list per banner,
// oldest first, merged across exports so a history can outgrow the game's
// six-month window.

/** The banners an export records. Wish and Wish-2 share `character`, as they share pity. */
export const LOG_BANNERS = ['character', 'weapon', 'chronicled', 'standard', 'beginner'] as const;
export type LogBanner = (typeof LOG_BANNERS)[number];

/**
 * One wish: when (server time, as the export writes it), what, its rarity,
 * and whether it was a character (1) or a weapon (0). A tuple, because a
 * long history holds tens of thousands of these.
 */
export type LogRow = [time: string, name: string, star: 3 | 4 | 5, character: 0 | 1];

export type WishLog = { v: 1; banners: Partial<Record<LogBanner, LogRow[]>> };

export const EMPTY_LOG: WishLog = { v: 1, banners: {} };

const TIME = /^\d{4}-\d\d-\d\d \d\d:\d\d:\d\d$/;
/** A wish's time as an export writes it, server time: 'YYYY-MM-DD HH:mm:ss'. */
export const isLogTime = (t: string): boolean => TIME.test(t);

/**
 * One banner's wishes, grouped by their second. A ten-pull lands within one
 * second, so a group is a ten-pull (or a single), and two exports that both
 * hold a second hold the same pulls in it.
 */
function bySecond(rows: readonly LogRow[]): Map<string, LogRow[]> {
	const out = new Map<string, LogRow[]>();
	for (const r of rows) {
		const g = out.get(r[0]);
		if (g) g.push(r);
		else out.set(r[0], [r]);
	}
	return out;
}

export type Merged = { log: WishLog; added: number };

/**
 * Two logs as one, with no wish twice. A second both hold keeps the longer
 * of the two (they agree unless one was cut short); a second only one holds
 * is kept as it is. `added` counts the wishes `next` brought that `prev`
 * didn't have.
 */
export function mergeLogs(prev: WishLog, next: WishLog): Merged {
	const banners: WishLog['banners'] = {};
	let added = 0;
	for (const b of LOG_BANNERS) {
		const a = prev.banners[b] ?? [];
		const n = next.banners[b] ?? [];
		if (n.length === 0) {
			if (a.length > 0) banners[b] = a;
			continue;
		}
		const groups = bySecond(a);
		for (const [t, g] of bySecond(n)) {
			const had = groups.get(t)?.length ?? 0;
			if (g.length > had) {
				groups.set(t, g);
				added += g.length - had;
			}
		}
		banners[b] = [...groups.keys()].sort().flatMap((t) => groups.get(t)!);
	}
	return { log: { v: 1, banners }, added };
}

/** Wishes in a log, every banner. */
export const logSize = (log: WishLog): number =>
	LOG_BANNERS.reduce((n, b) => n + (log.banners[b]?.length ?? 0), 0);

/** The first and last wish in a log, every banner; null when it's empty. */
export function logSpan(log: WishLog): { first: string; last: string } | null {
	let first = '';
	let last = '';
	for (const b of LOG_BANNERS) {
		const rows = log.banners[b];
		if (!rows?.length) continue;
		if (!first || rows[0][0] < first) first = rows[0][0];
		if (rows[rows.length - 1][0] > last) last = rows[rows.length - 1][0];
	}
	return first ? { first, last } : null;
}

/**
 * A log read back from storage or a backup file, or null when it isn't one.
 * A row that doesn't fit the shape is dropped rather than failing the whole
 * log, and each banner is put back in time order.
 */
export function readWishLog(raw: unknown): WishLog | null {
	if (!raw || typeof raw !== 'object') return null;
	const { v, banners } = raw as { v?: unknown; banners?: unknown };
	if (v !== 1 || !banners || typeof banners !== 'object') return null;
	const out: WishLog['banners'] = {};
	for (const b of LOG_BANNERS) {
		const rows = (banners as Record<string, unknown>)[b];
		if (!Array.isArray(rows)) continue;
		const kept = rows.filter(
			(r): r is LogRow =>
				Array.isArray(r) &&
				r.length === 4 &&
				typeof r[0] === 'string' &&
				TIME.test(r[0]) &&
				typeof r[1] === 'string' &&
				r[1] !== '' &&
				(r[2] === 3 || r[2] === 4 || r[2] === 5) &&
				(r[3] === 0 || r[3] === 1)
		);
		if (kept.length > 0)
			out[b] = kept
				.map((r, i) => [r, i] as const)
				.sort(byTime)
				.map(([r]) => r);
	}
	return { v: 1, banners: out };
}

/** Time order, and the stored order within a second (a stable sort's job, said out loud). */
const byTime = (x: readonly [LogRow, number], y: readonly [LogRow, number]) =>
	x[0][0] < y[0][0] ? -1 : x[0][0] > y[0][0] ? 1 : x[1] - y[1];
