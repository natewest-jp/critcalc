import { describe, expect, it } from 'vitest';
import {
	BANNERS,
	SERVER_UTC_OFFSETS,
	bannerAt,
	characterBannerOf,
	versionLabel,
	earliestStart,
	type Banner,
	type BannerKind
} from './banners';

const KINDS: BannerKind[] = ['character', 'weapon', 'chronicled'];
const TIME = /^\d{4}-\d\d-\d\d \d\d:\d\d:\d\d$/;
const of = (kind: BannerKind) => BANNERS.filter((b) => b.kind === kind);
const on = (kind: BannerKind, date: string) => of(kind).find((b) => b.start.startsWith(date));
const versionNumber = (v: string) => v.split('.').map(Number) as [number, number];

describe('the banner archive', () => {
	it('holds every phase since 1.0, in order', () => {
		expect(of('character').length).toBeGreaterThanOrEqual(109);
		expect(of('weapon').length).toBeGreaterThanOrEqual(108);
		expect(of('chronicled').length).toBeGreaterThanOrEqual(8);
		const starts = BANNERS.map((b) => b.start.slice(0, 10));
		expect(starts).toEqual([...starts].sort());
		expect(BANNERS[0]).toMatchObject({ kind: 'character', version: '1.0', five: ['Venti'] });
	});

	it('writes every time as a wish history does, and ends after it starts', () => {
		for (const b of BANNERS) {
			expect(b.start, b.names[0]).toMatch(TIME);
			expect(b.end, b.names[0]).toMatch(TIME);
			expect(b.end > b.start, `${b.names[0]} ${b.start}`).toBe(true);
		}
	});

	it('starts a phase on the server clock at 18:00, and at the update otherwise', () => {
		for (const b of BANNERS) {
			expect(b.startZone, `${b.kind} ${b.start}`).toBe(
				b.start.endsWith(' 18:00:00') ? 'server' : 'utc+8'
			);
		}
	});

	it('gives each kind its featured items', () => {
		for (const b of of('character')) {
			const label = `${b.start} ${b.names.join(' / ')}`;
			expect([1, 2], label).toContain(b.five.length);
			expect(b.names, label).toHaveLength(b.five.length);
			expect(b.four, label).toHaveLength(3);
		}
		for (const b of of('weapon')) {
			expect(b.five, b.start).toHaveLength(2);
			expect(b.four, b.start).toHaveLength(5);
			expect(b.names).toEqual(['Epitome Invocation']);
		}
		for (const b of of('chronicled')) expect(b.five.length, b.start).toBeGreaterThan(1);
		for (const b of BANNERS) {
			expect(new Set([...b.five, ...b.four]).size, b.start).toBe(b.five.length + b.four.length);
		}
	});

	it('never steps a kind back a version', () => {
		for (const kind of KINDS) {
			const vs = of(kind).map((b) => versionNumber(b.version));
			vs.slice(1).forEach(([maj, min], i) => {
				const [pMaj, pMin] = vs[i];
				expect(maj * 100 + min, `${kind} ${of(kind)[i + 1].start}`).toBeGreaterThanOrEqual(
					pMaj * 100 + pMin
				);
			});
		}
	});

	it('opens a phase after the one before it closes, on every server', () => {
		// The window bannerAt opens without a server starts at the earliest clock
		// any server shows. Only 2.6's end, moved to 2.7's update, reaches past it.
		const overlaps: string[] = [];
		for (const kind of KINDS) {
			const bs = of(kind);
			bs.slice(1).forEach((b, i) => {
				const prev: Banner = bs[i];
				if (earliestStart(b) <= prev.end) overlaps.push(`${kind} ${prev.end}`);
				for (const off of SERVER_UTC_OFFSETS) {
					expect(bannerAt(kind, b.start, off), `${kind} ${b.start} at UTC${off}`).not.toBe(prev);
				}
			});
		}
		expect(overlaps).toEqual(['character 2022-05-31 05:59:59', 'weapon 2022-05-31 05:59:59']);
	});

	// The four places the sources disagreed (docs/rounds/wish-tool-round.md),
	// each settled against the Fandom wiki's banner pages.
	describe('the cross-check with the Fandom wiki', () => {
		it("charts Emilie's Lumidouce Elegy beside Mavuika's weapon in 5.7's second half", () => {
			expect(on('weapon', '2025-07-08')?.five).toEqual([
				'A Thousand Blazing Suns',
				'Lumidouce Elegy'
			]);
		});
		it("spells The Heron's Court as the game does", () => {
			expect(on('character', '2021-07-21')?.names).toEqual(["The Heron's Court"]);
		});
		it('puts the 2026-02-25 Chronicled Wish in 6.4', () => {
			expect(on('chronicled', '2026-02-25')?.version).toBe('6.4');
		});
		it("keeps Heavenlit Prophecy, the wiki's Lightrace Wish, with the Chronicled Wishes", () => {
			expect(on('chronicled', '2026-07-01')?.names).toEqual(['Heavenlit Prophecy']);
		});
	});
});

describe('bannerAt', () => {
	it('finds the banner open at a time on the server clock', () => {
		expect(bannerAt('character', '2020-10-01 12:00:00')?.five).toEqual(['Venti']);
		expect(bannerAt('weapon', '2020-10-01 12:00:00')?.five).toEqual([
			'Aquila Favonia',
			"Amos' Bow"
		]);
	});

	it('reads a dual banner as one phase', () => {
		const b = bannerAt('character', '2021-12-01 12:00:00');
		expect(b?.five).toEqual(['Albedo', 'Eula']);
		expect(b?.names).toEqual(['Secretum Secretorum', 'Born of Ocean Swell']);
	});

	it('changes phase at 18:00 on the server clock', () => {
		expect(bannerAt('character', '2020-10-18 17:59:59')?.five).toEqual(['Venti']);
		expect(bannerAt('character', '2020-10-20 18:00:00')?.five).toEqual(['Klee']);
		expect(bannerAt('character', '2020-10-19 12:00:00')).toBeNull();
	});

	it('opens an update phase the evening before on the America server', () => {
		// 2.7 opened at 11:00 UTC+8 on 2022-05-31: 22:00 the evening before in
		// America (UTC−5). 6.0 opened at 11:00 UTC+8 on 2025-09-10.
		const first60 = on('character', '2025-09-10');
		expect(first60).toBeDefined();
		expect(bannerAt('character', '2025-09-09 22:30:00')).toBe(first60);
		expect(bannerAt('character', '2025-09-09 22:30:00', -5)).toBe(first60);
		expect(bannerAt('character', '2025-09-09 22:30:00', 8)).toBeNull();
	});

	it("needs the server inside 2022-05-31's overlap, and says so", () => {
		const herons = on('character', '2022-04-19');
		const next = on('character', '2022-05-31');
		expect(bannerAt('character', '2022-05-30 23:00:00')).toBeNull();
		expect(bannerAt('character', '2022-05-30 23:00:00', 8)).toBe(herons);
		expect(bannerAt('character', '2022-05-30 23:00:00', -5)).toBe(next);
		expect(bannerAt('character', '2022-05-30 22:30:00', 1)).toBe(herons);
		expect(bannerAt('character', '2022-05-30 23:00:00', 1)).toBeNull();
		expect(bannerAt('character', '2022-05-31 04:30:00', 1)).toBe(next);
	});

	it('keeps the kinds apart', () => {
		const t = '2024-03-20 12:00:00';
		expect(bannerAt('chronicled', t)?.names).toEqual(['Ode to the Dawn Breeze']);
		expect(bannerAt('weapon', t)?.names).toEqual(['Epitome Invocation']);
		expect(bannerAt('chronicled', '2024-05-01 12:00:00')).toBeNull();
	});
});

describe('naming a version and a banner', () => {
	it('names 6.0 to 6.7 as Luna, with the number after it unless short', () => {
		expect(versionLabel('6.0')).toBe('Luna I (6.0)');
		expect(versionLabel('6.7', true)).toBe('Luna VIII');
		expect(versionLabel('5.8')).toBe('5.8');
		expect(versionLabel('7.2')).toBe('7.2');
	});

	it('finds the banner that featured a character, in a phase of two', () => {
		expect(characterBannerOf('2021-12-01 12:00:00', 'Eula')).toMatchObject({ version: '2.3' });
		const albedo = characterBannerOf('2021-12-01 12:00:00', 'Albedo');
		const eula = characterBannerOf('2021-12-01 12:00:00', 'Eula');
		expect(albedo?.banner).not.toBe(eula?.banner);
		expect(characterBannerOf('2021-12-01 12:00:00', 'Diluc')?.banner).toBe(albedo?.banner);
		expect(characterBannerOf('2020-10-19 12:00:00', 'Venti')).toBeNull();
	});
});
