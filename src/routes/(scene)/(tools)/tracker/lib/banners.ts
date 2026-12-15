// The banner archive (docs/design/wish-history-plan.md §3): every event wish
// since 1.0, read from `$lib/data/banners/banners.json`. Where it came from,
// and how it is kept up to date, is `src/lib/data/banners/README.md`.

import archive from '$lib/data/banners/banners.json';

/** A wish history's banner kinds that change from phase to phase. The standard
 *  and beginners' banners never change, so they aren't here. */
export type BannerKind = 'character' | 'weapon' | 'chronicled';

/**
 * Which clock a time is on. `server`: the player's own server clock, which is
 * what a wish history records. `utc+8`: one instant for every server, written
 * as a UTC+8 clock (a version update, and an end moved to one).
 */
export type BannerZone = 'server' | 'utc+8';

/**
 * One phase of one kind of event wish. On the character banner both of a
 * phase's banners are one entry (`names` and `five` in step), because they
 * share pity and the guarantee. Times are `YYYY-MM-DD HH:MM:SS`, as a wish
 * history writes them.
 */
export type Banner = {
	kind: BannerKind;
	version: string;
	/** The banner's name; on the character banner, one per featured 5★. */
	names: string[];
	start: string;
	startZone: BannerZone;
	end: string;
	endZone: BannerZone;
	/** The featured 5★s (on a Chronicled Wish, every one it lets you chart). */
	five: string[];
	/** The featured 4★s. */
	four: string[];
};

export const BANNERS: readonly Banner[] = archive.banners as Banner[];

/** Every server's clock, as hours from UTC: Asia, TW/HK/MO and China run on
 *  UTC+8, Europe on UTC+1, America on UTC−5, none of them with daylight time. */
export const SERVER_UTC_OFFSETS: readonly number[] = [8, 1, -5];

const HOUR_MS = 3_600_000;
/** How far behind a UTC+8 clock the slowest server's clock reads. */
const UTC8_LEAD_MS = (8 - Math.min(...SERVER_UTC_OFFSETS)) * HOUR_MS;

function shift(time: string, ms: number): string {
	const t = Date.parse(`${time.replace(' ', 'T')}Z`) + ms;
	return new Date(t).toISOString().slice(0, 19).replace('T', ' ');
}

/** A banner time on one server's clock, `utcOffset` hours from UTC. */
function onServer(time: string, zone: BannerZone, utcOffset: number): string {
	return zone === 'server' ? time : shift(time, (utcOffset - 8) * HOUR_MS);
}

/** The earliest any server's clock can read at a banner's start. */
export function earliestStart(b: Banner): string {
	return b.startZone === 'server' ? b.start : shift(b.start, -UTC8_LEAD_MS);
}

const BY_KIND: Record<BannerKind, Banner[]> = {
	character: BANNERS.filter((b) => b.kind === 'character'),
	weapon: BANNERS.filter((b) => b.kind === 'weapon'),
	chronicled: BANNERS.filter((b) => b.kind === 'chronicled')
};

/**
 * The banner a wish was made on, from its kind and its time on the player's
 * server clock, or null when no banner of that kind was open then, or when the
 * time can't say which.
 *
 * Given the server's `utcOffset`, every window is exact. Without it, a phase
 * that opens with a version update (one instant everywhere) opens at the
 * earliest clock any server shows for it, which is safe because no wish can
 * be made between phases while every server is down for the update, and the
 * archive's tests check that this reaches back into the phase before only at
 * the one end that was itself an instant: 2.6's, moved to 2.7's update
 * (2022-05-31). A time in that overlap is null without the server.
 */
export function bannerAt(kind: BannerKind, time: string, utcOffset?: number): Banner | null {
	if (utcOffset !== undefined) {
		return (
			BY_KIND[kind].find(
				(b) =>
					time >= onServer(b.start, b.startZone, utcOffset) &&
					time <= onServer(b.end, b.endZone, utcOffset)
			) ?? null
		);
	}
	// No server runs ahead of UTC+8, so a UTC+8 end is already the latest
	// clock any server shows for it.
	const open = BY_KIND[kind].filter((b) => time >= earliestStart(b) && time <= b.end);
	return open.length === 1 ? open[0] : null;
}

const ROMAN = ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X'];

/**
 * A version as the game names it: 6.0 to 6.7 are Luna I to Luna VIII, the
 * Luna name first and the number after it where there's room (⚓ Nate
 * 2026-12-13). `short` drops the number. Every other version is its number.
 * TODO: data gap — the Luna names in Japanese and Chinese (the game's own).
 */
export function versionLabel(version: string, short = false): string {
	const m = /^6\.(\d)$/.exec(version);
	if (!m) return version;
	const name = `Luna ${ROMAN[Number(m[1])]}`;
	return short ? name : `${name} (${version})`;
}

/**
 * The character banner a featured 5★ came from: the phase's version, and of
 * its banners the one that featured this character (the first, when none
 * did: a lost 50/50). Null outside the archive.
 * TODO: data gap — banner names in Japanese and Chinese.
 */
export function characterBannerOf(
	time: string,
	name: string
): { version: string; banner: string } | null {
	const b = bannerAt('character', time);
	if (!b) return null;
	const k = b.five.indexOf(name);
	return { version: b.version, banner: b.names[k >= 0 ? k : 0] };
}
