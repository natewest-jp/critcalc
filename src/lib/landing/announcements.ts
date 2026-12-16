// Landing announcements — the "is this current?" signal.
//
// ⚓ The first question a Genshin player asks about any tool is whether it is
// updated for the current patch, and nothing on the site used to answer it.
// So this is a TRUST signal, not a news feed, and it has one hard rule
// (`docs/rounds/landing-card-round.md`): it renders ONLY while there is
// something current. An empty slot is worse than none, and a stale one
// ("New: 7.0 support!" in November) actively signals abandonment — so every
// entry carries its own expiry, and the failure mode is that NOTHING shows,
// never that something stale does.
//
// Copy is draft until Nate's wording pass. Dates are ISO, local-midnight.

import { dev } from '$app/environment';
import { characterIndex, inTheWorks } from '$lib/data/characterIndex.generated';
import { currentAbyss, currentSeason } from '$lib/endgame';
import { currentTheater } from '$lib/theater';
import { htmlLang } from '$lib/i18n/locale';
import { m } from '$lib/paraglide/messages';

/** One quieter line under the headline — its fine print, optionally a link.
 *  `parts` are joined by " · " on a wide screen; on a phone each takes its own
 *  line, so a name never breaks mid-phrase (⚓ Nate, 2026-10-18). */
export interface AnnouncementLine {
	parts: string[];
	href?: '/coverage' | '/builder';
}

export interface Announcement {
	id: string;
	/** The headline — the fact. */
	text: string;
	/** The lines under it, in order. */
	lines: AnnouncementLine[];
	/** The banner stops showing this entry at local midnight on this date. */
	expires: string;
}

/**
 * ↻ 2026-10-18 (⚓ Nate, shapes A + B): "current" is PROVED by what is useful
 * rather than by a list of what is missing. The old fine print named the
 * characters in the works and nothing else, so the banner's only news was a
 * gap. Now:
 *   - the endgame line — this cycle's Spiral Abyss and Stygian Onslaught, read
 *     from the same data the Team Builder's presets use, so it follows the
 *     calendar by itself and links to where those teams are planned;
 *   - the count — characters modeled beside those in progress, so the gap is
 *     a ratio, and the names live on the coverage page it links to.
 * Both are computed AT `now`, which is why this is a function: the page bakes
 * the build-time answer for the first paint and re-asks once mounted.
 */
function announcementsAt(now: Date): Announcement[] {
	return [
		{
			id: 'current-7-2',
			text: m.landing_data_current_to_genshin_impact_version({ version: '7.2' }),
			lines: [endgameLine(now), countLine()].filter((l): l is AnnouncementLine => !!l),
			// 7.2 went live 2026-11-04 and 7.3 is due 2026-12-16, six weeks on
			// (`docs/library/game/release-calendar.md`). ⚠ The 7.1 entry expired
			// on 7.2's patch day and nothing replaced it for a week: the daily
			// check-in now reads this date.
			expires: '2026-12-16'
		}
	];
}

/** "Spiral Abyss (Oct 16) · Stygian Onslaught 7.2 · Imaginarium Theater
 *  (November)" — whichever are live at `now` (all three, normally). ⚓ Nate
 *  2026-10-18: each named by its OWN cadence — the Abyss resets on the 16th,
 *  twice a version, so it carries its reset date; Stygian runs a whole
 *  version, so it carries the version; the Theater runs a calendar month, so
 *  it carries the month (2026-11-11). (The blessing's name went: it is
 *  flavour, and each part keeps to one row at 320.) */
function endgameLine(now: Date): AnnouncementLine | undefined {
	const abyss = currentAbyss(now);
	const season = currentSeason(now);
	const theater = currentTheater(now);
	const parts = [
		abyss && m.landing_spiral_abyss_date({ date: shortDate(abyss.start) }),
		season && m.landing_stygian_onslaught_version({ version: season.version }),
		theater && m.landing_imaginarium_theater_month({ month: monthName(theater.start) })
	].filter(Boolean);
	return parts.length ? { parts: parts as string[], href: '/builder' } : undefined;
}

/** "Oct 16" from an ISO day, read as a LOCAL date (never through UTC, which
 *  would show the 15th west of Greenwich). */
function shortDate(iso: string): string {
	const [y, m, d] = iso.split('-').map(Number);
	return new Date(y, m - 1, d).toLocaleDateString(htmlLang(), { month: 'short', day: 'numeric' });
}

/** "November" from an ISO day, read as a LOCAL date, as `shortDate`. */
function monthName(iso: string): string {
	const [y, m] = iso.split('-').map(Number);
	return new Date(y, m - 1, 1).toLocaleDateString(htmlLang(), { month: 'long' });
}

/** "117 characters modeled · 4 in progress". ⚠ The Traveler counts ONCE, as
 *  a player counts them — the index carries one entry per element (7) — and
 *  the Blank placeholder not at all. "In the
 *  works" is READ from the index (coverage round, 2026-09-23): a kit waiting
 *  on frame data, which the planner times with generic lengths. */
function countLine(): AnnouncementLine {
	const isTraveler = (id: string) => id.startsWith('traveler');
	// ⛔ Not 'blank' — the empty-slot placeholder is in the index but is not a
	// character (⚓ Nate, 2026-10-18).
	const total = characterIndex.filter((c) => c.id !== 'blank' && !isTraveler(c.id)).length + 1;
	const modeled = total - inTheWorks.length;
	const parts: string[] = [m.landing_characters_modeled({ count: modeled })];
	if (inTheWorks.length) parts.push(m.landing_count_in_progress({ count: inTheWorks.length }));
	return { parts, href: '/coverage' };
}

/** The entries still live at `now` — an expiry is exclusive of its own day.
 *  In dev an expired entry still shows, so the landing is always judged with
 *  its band; a build never ships one. */
export function currentAnnouncements(now: Date = new Date()): Announcement[] {
	return announcementsAt(now).filter((a) => dev || now < new Date(`${a.expires}T00:00:00`));
}
