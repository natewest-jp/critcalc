import { describe, it, expect } from 'vitest';
import { existsSync } from 'node:fs';
import { join } from 'node:path';
import {
	ABYSS_CYCLES,
	BOSSES,
	SEASONS,
	blessingImage,
	currentAbyss,
	monsterImage,
	SPRITES,
	bossImage,
	bossRuns,
	bossTitleParts,
	checkAlternatives,
	currentSeason,
	liveSeasons,
	spriteImage
} from './endgame';
import seasonDates from './data/endgame/season-dates.json';

/**
 * The endgame presets' data (lineups design §2.6). It is GENERATED from
 * lunaris.moe, so these are the rules a re-fetch must keep: every season has
 * three battlefields on known bosses with real HP, every image the site will
 * ask for exists, every sprite a check names is mapped, and ⚓ nothing shows
 * before its live date.
 */
const STATIC = join(process.cwd(), 'static');

describe('the Stygian data', () => {
	it('every season has three battlefields on known bosses, with both HP values', () => {
		for (const s of SEASONS) {
			expect(s.battlefields, s.version).toHaveLength(3);
			for (const b of s.battlefields) {
				expect(BOSSES[b.boss], `${s.version} ${b.boss}`).toBeDefined();
				expect(b.hp.fearless).toBeGreaterThan(0);
				expect(b.hp.dire).toBeGreaterThan(b.hp.fearless);
			}
		}
	});

	it("the 7.3 Shellspinner has its released HP, not lunaris's beta values", () => {
		// The released tables: base HP × level curve × 4.3 (Fearless) and × 11.6 (Dire).
		const field = SEASONS.find((s) => s.version === '7.3')?.battlefields.find(
			(b) => b.boss === 'chimeric-shellspinner-immutable-chitin'
		);
		expect(field?.hp).toEqual({ fearless: 12780284, dire: 37738913 });
	});

	it('seasons follow each other without gaps or overlaps', () => {
		const sorted = [...SEASONS].sort((a, b) => a.start.localeCompare(b.start));
		sorted.forEach((s, i) => {
			expect(s.start < s.end, s.version).toBe(true);
			if (sorted[i + 1]) expect(s.end).toBe(sorted[i + 1].start);
		});
	});

	it('every boss has its art and its circle icon on disk', () => {
		for (const id of Object.keys(BOSSES)) {
			expect(existsSync(join(STATIC, bossImage(id, 'art'))), id).toBe(true);
			expect(existsSync(join(STATIC, bossImage(id, 'icon'))), id).toBe(true);
		}
	});

	it('every sprite a check names is mapped and on disk', () => {
		for (const s of SEASONS)
			for (const b of s.battlefields)
				for (const c of b.checks)
					for (const m of c.text.en.matchAll(/\{sprite:(\d+)\}/g)) {
						expect(SPRITES[Number(m[1])], m[1]).toBeDefined();
						expect(existsSync(join(STATIC, spriteImage(Number(m[1])))), m[1]).toBe(true);
					}
	});
});

describe('what shows when', () => {
	it('shows nothing before its live date (no leaks)', () => {
		const first = [...SEASONS].sort((a, b) => a.start.localeCompare(b.start))[0];
		const dayBefore = new Date(`${first.start}T00:00:00Z`);
		dayBefore.setUTCDate(dayBefore.getUTCDate() - 1);
		expect(liveSeasons(dayBefore)).toEqual([]);
		expect(liveSeasons(new Date(`${first.start}T12:00:00Z`))[0].version).toBe(first.version);
	});

	it('the current season is the newest live one', () => {
		expect(currentSeason(new Date('2026-10-09T12:00:00Z'))?.version).toBe('7.1');
		expect(currentSeason(new Date('2026-09-01T12:00:00Z'))?.version).toBe('7.0');
	});

	it('lists every season a boss ran in, newest first', () => {
		const runs = bossRuns('frostnight-herra-hatred-and-rage', new Date('2026-10-09T12:00:00Z'));
		expect(runs.map((s) => s.version)).toEqual(['6.5', '6.1']);
	});
});

describe('a check, as parts', () => {
	it('splits alternatives and keeps the icons', () => {
		expect(checkAlternatives('{sprite:11034} reactions | {sprite:11004} characters')).toEqual([
			[{ sprite: 11034 }, { text: 'reactions' }],
			[{ sprite: 11004 }, { text: 'characters' }]
		]);
	});
});

describe('the Abyss', () => {
	it('every cycle has its blessing text and icon', () => {
		for (const c of ABYSS_CYCLES) {
			expect(c.name.en, c.start).toBeTruthy();
			expect(c.text.en, c.start).toBeTruthy();
			expect(
				c.halves.map((h) => !!h.en),
				c.start
			).toEqual([true, true]);
			expect(c.chambers, c.start).toHaveLength(3);
			for (const ch of c.chambers)
				for (const m of ch.halves.flat()) {
					expect(m.name.en, m.icon).toBeTruthy();
					expect(existsSync(join(STATIC, monsterImage(m.icon))), m.icon).toBe(true);
				}
			expect(existsSync(join(STATIC, blessingImage(c.icon))), c.icon).toBe(true);
		}
	});

	it('the current cycle is the newest live one', () => {
		expect(currentAbyss(new Date('2026-10-09T12:00:00Z'))?.name.en).toBe('Cascading Moon');
		expect(currentAbyss(new Date('2026-09-15T12:00:00Z'))).toBeUndefined();
	});

	it('shows nothing once the newest cycle has ended (the end guard)', () => {
		const newest = [...ABYSS_CYCLES].sort((a, b) => b.start.localeCompare(a.start))[0];
		const lastDay = new Date(`${newest.end}T00:00:00Z`);
		lastDay.setUTCDate(lastDay.getUTCDate() - 1);
		expect(currentAbyss(lastDay)?.start).toBe(newest.start);
		expect(currentAbyss(new Date(`${newest.end}T00:00:00Z`))).toBeUndefined();
		// A named successor takes over on the same day.
		const next = { ...newest, start: newest.end, end: '2099-01-01' };
		expect(currentAbyss(new Date(`${newest.end}T00:00:00Z`), [newest, next])?.start).toBe(
			newest.end
		);
	});
});

describe('the hand-kept dates follow the release calendar', () => {
	// docs/library/game/release-calendar.md (Nate, 2026-11-06): Stygian goes live
	// the Wednesday after its patch and runs six weeks; the Abyss resets on the
	// 16th. A failure here means a typo, or the game broke a rule, and then the
	// calendar page should say so.
	const DAY = 86_400_000;
	const utc = (d: string) => Date.parse(`${d}T00:00:00Z`);

	it('every Stygian season starts on a Wednesday, 42 days after the one before', () => {
		const starts = Object.entries(seasonDates.stygian).sort((a, b) => utc(a[1]) - utc(b[1]));
		for (const [version, date] of starts) expect(new Date(utc(date)).getUTCDay(), version).toBe(3);
		for (let i = 1; i < starts.length; i++)
			expect((utc(starts[i][1]) - utc(starts[i - 1][1])) / DAY, starts[i][0]).toBe(42);
	});

	it('every Abyss cycle starts on the 16th', () => {
		for (const date of Object.keys(seasonDates.abyss)) expect(date.slice(8), date).toBe('16');
	});

	it('every Theater season starts on the 1st', () => {
		for (const date of seasonDates.theater) expect(date.slice(8), date).toBe('01');
	});
});

describe('the game text in other languages', () => {
	/** A check's chip draws the page language's alternatives beside verdicts
	 *  read from the English, matched by position, so a translation must keep
	 *  English's alternatives and the sprites in each. */
	const sprites = (text: string) =>
		checkAlternatives(text).map((alt) =>
			alt.flatMap((p) => ('sprite' in p ? [p.sprite] : [])).join(',')
		);
	it("every translated check keeps English's alternatives and sprites", () => {
		for (const season of SEASONS)
			for (const field of season.battlefields)
				for (const check of field.checks) {
					const lines = check.text as Record<string, string | undefined>;
					for (const [lang, text] of Object.entries(lines)) {
						if (lang === 'en' || !text) continue;
						expect(sprites(text), `${lang}: ${text}`).toEqual(sprites(check.text.en));
					}
				}
	});

	it('splits a boss title in English and in Japanese', () => {
		expect(bossTitleParts('Battle-Hardened Domovoy Sculptor: Gale Hewing')).toEqual({
			name: 'Battle-Hardened Domovoy Sculptor',
			variant: 'Gale Hewing'
		});
		expect(bossTitleParts('百戦錬磨のドモヴォーイの彫刻師（百風）')).toEqual({
			name: '百戦錬磨のドモヴォーイの彫刻師',
			variant: '百風'
		});
		expect(
			bossTitleParts("Lord of the Hidden Depths: Whisperer of Nightmares — Ravager's Edge")
		).toEqual({
			name: 'Lord of the Hidden Depths',
			variant: "Whisperer of Nightmares — Ravager's Edge"
		});
		expect(bossTitleParts('Wavebinder')).toEqual({ name: 'Wavebinder', variant: null });
	});

	it('names every boss in Japanese but the one the game has no title for', () => {
		const missing = Object.entries(BOSSES)
			.filter(([, b]) => !b.name.ja)
			.map(([slug]) => slug);
		// The text map has this boss only as another mode's variant (…の影).
		expect(missing).toEqual([
			'battle-hardened-pioneer-secret-source-control-array-will-of-the-hive'
		]);
	});
});
