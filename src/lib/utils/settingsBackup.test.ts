/**
 * src/lib/utils/settingsBackup.test.ts
 *
 * Pins the pure `parseBackup` validator: a well-formed envelope round-trips,
 * garbage is rejected, and every store value is sanitized/clamped so a
 * hand-edited or corrupt file can never reach the stores unsanitized.
 */

import { describe, it, expect } from 'vitest';
import {
	parseBackup,
	sanitizeVizWorkspace,
	BACKUP_VERSION,
	type BackupEnvelope
} from './settingsBackup';

function envelope(data: Record<string, unknown>): string {
	const env: BackupEnvelope = {
		app: 'critcalc',
		version: BACKUP_VERSION,
		exportedAt: 1_700_000_000_000,
		data
	};
	return JSON.stringify(env);
}

describe('parseBackup', () => {
	it('round-trips a well-formed envelope and counts its contents', () => {
		const res = parseBackup(
			envelope({
				'critcalc:siteSettings': { useNewOutfits: true, travelerVariant: 'lumine', swapPing: 100 },
				'critcalc:constellations': { bennett: 6, xingqiu: 2 },
				'critcalc:ownership': { bennett: 'owned', furina: 'wishlist' },
				'critcalc:loadout': { bennett: { weaponId: 'aquila_favonia', weaponRefinement: 3 } },
				'critcalc:savedNotations': [
					{ id: 'a1', name: 'Test', notation: 'E Q', manualSlots: null, savedAt: 123 }
				]
			})
		);

		expect(res.ok).toBe(true);
		if (!res.ok) return;
		expect(res.data['critcalc:constellations']).toEqual({ bennett: 6, xingqiu: 2 });
		expect(res.data['critcalc:siteSettings']).toEqual({
			useNewOutfits: true,
			travelerVariant: 'lumine',
			swapPing: 100
		});
		expect(res.counts).toEqual({
			characters: 2,
			owned: 1,
			loadouts: 1,
			rotations: 1,
			lineups: 0,
			openTabs: 0
		});
	});

	it('rejects invalid JSON', () => {
		const res = parseBackup('{not json');
		expect(res.ok).toBe(false);
	});

	it('rejects a file without the critcalc app marker', () => {
		const res = parseBackup(
			JSON.stringify({ app: 'other', data: { 'critcalc:constellations': {} } })
		);
		expect(res.ok).toBe(false);
	});

	it('rejects an envelope with no recognizable data', () => {
		const res = parseBackup(envelope({ 'critcalc:constellations': 'not-an-object' }));
		expect(res.ok).toBe(false);
	});

	it('clamps and rounds constellation levels out of range', () => {
		const res = parseBackup(
			envelope({ 'critcalc:constellations': { a: 9, b: -3, c: 4.6, d: 'x' } })
		);
		expect(res.ok).toBe(true);
		if (!res.ok) return;
		// a → 6 (cap), b → 0 (floor), c → 5 (rounded), d dropped (non-numeric)
		expect(res.data['critcalc:constellations']).toEqual({ a: 6, b: 0, c: 5 });
	});

	it('drops invalid ownership marks but keeps valid ones', () => {
		const res = parseBackup(
			envelope({ 'critcalc:ownership': { a: 'owned', b: 'bogus', c: 'wishlist' } })
		);
		expect(res.ok).toBe(true);
		if (!res.ok) return;
		expect(res.data['critcalc:ownership']).toEqual({ a: 'owned', c: 'wishlist' });
	});

	it('sanitizes site settings: clamps swap ping, rejects a bad traveler variant', () => {
		const res = parseBackup(
			envelope({
				'critcalc:siteSettings': {
					travelerVariant: 'paimon',
					swapPing: 999,
					useNewOutfits: 'yes'
				}
			})
		);
		expect(res.ok).toBe(true);
		if (!res.ok) return;
		// bad variant + non-boolean outfits dropped; ping clamped to 200
		expect(res.data['critcalc:siteSettings']).toEqual({ swapPing: 200 });
	});

	it('keeps only the site’s own languages in the hidden language buttons', () => {
		const res = parseBackup(
			envelope({ 'critcalc:siteSettings': { hideLangButtonIn: ['ja', 'fr', 7, 'zh'] } })
		);
		expect(res.ok).toBe(true);
		if (!res.ok) return;
		expect(res.data['critcalc:siteSettings']).toEqual({ hideLangButtonIn: ['ja', 'zh'] });
	});

	it('reads a backup from before the two switches: Animations is full animations with no delay', () => {
		const read = (humanTimingMode: string) => {
			const res = parseBackup(
				envelope({
					'critcalc:siteSettings': { humanTiming: true, humanTimingMode, humanTimingPadFrames: 12 }
				})
			);
			return res.ok ? res.data['critcalc:siteSettings'] : null;
		};
		expect(read('padding')).toEqual({
			humanTiming: true,
			humanTimingPadFrames: 12,
			humanTimingFullAnimations: false
		});
		expect(read('animations')).toEqual({
			humanTiming: true,
			humanTimingPadFrames: 0,
			humanTimingFullAnimations: true
		});
		expect(read('both')).toEqual({
			humanTiming: true,
			humanTimingPadFrames: 12,
			humanTimingFullAnimations: true
		});
	});

	it('keeps a delay of 0 and the Full animations switch', () => {
		const res = parseBackup(
			envelope({
				'critcalc:siteSettings': { humanTimingPadFrames: 0, humanTimingFullAnimations: true }
			})
		);
		expect(res.ok && res.data['critcalc:siteSettings']).toEqual({
			humanTimingPadFrames: 0,
			humanTimingFullAnimations: true
		});
	});

	it('sanitizes human timing: clamps the pad, drops a bad mode and the retired marks switch', () => {
		const res = parseBackup(
			envelope({
				'critcalc:siteSettings': {
					humanTiming: true,
					humanTimingMode: 'faster',
					humanTimingPadFrames: 99,
					showHumanPadding: false
				}
			})
		);
		expect(res.ok).toBe(true);
		if (!res.ok) return;
		// bad mode dropped; pad clamped to the slider's ceiling; the retired
		// Mark padding switch dropped (the marks are always drawn)
		expect(res.data['critcalc:siteSettings']).toEqual({
			humanTiming: true,
			humanTimingPadFrames: 20
		});
	});

	it('migrates a legacy frame-based backup to swap ping', () => {
		const res = parseBackup(envelope({ 'critcalc:siteSettings': { swapFrames: 12 } }));
		expect(res.ok).toBe(true);
		if (!res.ok) return;
		// 12 frames / 0.12 = 100ms
		expect(res.data['critcalc:siteSettings']).toEqual({ swapPing: 100 });
	});

	it('drops saved-notation entries missing required string fields', () => {
		const res = parseBackup(
			envelope({
				'critcalc:savedNotations': [
					{ id: 'a', name: 'ok', notation: 'E' },
					{ id: 'b', name: 'no notation' },
					{ notation: 'E Q' }
				]
			})
		);
		expect(res.ok).toBe(true);
		if (!res.ok) return;
		const notes = res.data['critcalc:savedNotations'] as unknown[];
		expect(notes).toHaveLength(1);
	});

	it('counts a names-only team entry as a team, not a rotation', () => {
		const res = parseBackup(
			envelope({
				'critcalc:savedNotations': [
					{ id: 't', name: '', notation: 'Bennett Xiangling Xingqiu Sucrose' },
					{ id: 'r', name: 'Nat', notation: 'Bennett E Q' }
				]
			})
		);
		expect(res.ok).toBe(true);
		if (!res.ok) return;
		expect(res.counts.rotations).toBe(1);
		expect(res.data['critcalc:savedNotations']).toHaveLength(2);
	});

	it('keeps a saved rotation’s synced flag and opened time', () => {
		const res = parseBackup(
			envelope({
				'critcalc:savedNotations': [
					{ id: 'a', name: 'ok', notation: 'E', savedAt: 1, synced: true, openedAt: 5 },
					{ id: 'b', name: 'ok', notation: 'E', savedAt: 1, synced: 'yes', openedAt: NaN }
				]
			})
		);
		expect(res.ok).toBe(true);
		if (!res.ok) return;
		const [a, b] = res.data['critcalc:savedNotations'] as Record<string, unknown>[];
		expect(a.synced).toBe(true);
		expect(a.openedAt).toBe(5);
		expect(b).not.toHaveProperty('synced');
		expect(b).not.toHaveProperty('openedAt');
	});

	it('round-trips saved lineups and sanitizes their teams', () => {
		const res = parseBackup(
			envelope({
				'critcalc:savedBoards': [
					{
						id: 'b1',
						name: 'Spiral',
						preset: 'stygian',
						season: '7.1',
						noRepeats: true,
						savedAt: 10,
						openedAt: 20,
						teams: [
							{
								id: 't1',
								slots: ['bennett', null, 3, 'xingqiu', 'extra'],
								con: { bennett: 9, xingqiu: 'x' },
								pinnedRotationId: 'r1'
							},
							{ slots: ['furina'] }
						]
					},
					{ id: 'b2', name: 'Bad preset', preset: 'theatre', teams: [] },
					{ id: 'b3', name: 'Loose', preset: 'custom', season: 'soon', teams: 'none' }
				]
			}),
			99
		);
		expect(res.ok).toBe(true);
		if (!res.ok) return;
		expect(res.data['critcalc:savedBoards']).toEqual([
			{
				id: 'b1',
				name: 'Spiral',
				preset: 'stygian',
				season: '7.1',
				noRepeats: true,
				savedAt: 10,
				openedAt: 20,
				teams: [
					{
						id: 't1',
						slots: ['bennett', null, null, 'xingqiu'],
						con: { bennett: 6 },
						pinnedRotationId: 'r1'
					}
				]
			},
			{ id: 'b3', name: 'Loose', preset: 'custom', noRepeats: false, savedAt: 99, teams: [] }
		]);
		expect(res.counts.lineups).toBe(2);
	});

	it('carries the coverage strips, chosen layers, bench row and playback sound, and drops bad values', () => {
		const res = parseBackup(
			envelope({
				'critcalc:siteSettings': {
					showCoverageStrips: true,
					showAuraLane: false,
					showBenchRow: false,
					timelineLayers: { showAuraLane: false, showTimelineBuffs: 'no' },
					benchRow: false,
					playbackSound: false,
					playbackSoundMode: 'metronome',
					playbackVoice: 'kazoo',
					playbackVolume: 4
				}
			})
		);
		expect(res.ok).toBe(true);
		if (!res.ok) return;
		expect(res.data['critcalc:siteSettings']).toEqual({
			showCoverageStrips: true,
			timelineLayers: { showAuraLane: false },
			benchRow: false,
			playbackSound: false,
			playbackSoundMode: 'metronome',
			playbackVolume: 1
		});
	});
	it('round-trips the open documents (v2) and sanitizes them', () => {
		const tab = {
			id: 't1',
			label: 'Tab 1',
			notation: 'bennett E Q',
			tabCon: { bennett: 9 },
			viewedAt: 5,
			junk: true
		};
		const board = {
			id: 'b1',
			label: 'Lineup 1',
			preset: 'stygian',
			teams: [{ id: 'x', slots: ['bennett', 7] }],
			noRepeats: true,
			season: '7.1'
		};
		const res = parseBackup(
			envelope({
				'critcalc:rotationTabs': {
					tabs: [tab, { id: 't2', label: 'Bad', notation: 42 }],
					activeTabId: 'gone'
				},
				'critcalc:recentlyClosedRotations': [
					{ tab, closedAt: 9 },
					{ tab: null, closedAt: 1 }
				],
				'critcalc:boards': { boards: [board], activeBoardId: 'b1' },
				'critcalc:recentlyClosedBoards': [{ tab: board }],
				'critcalc:vizWorkspace': { v: 1, assignment: ['crit', 3, 'icd'], slots: 2 }
			}),
			100
		);
		expect(res.ok).toBe(true);
		if (!res.ok) return;
		const tabs = res.data['critcalc:rotationTabs'] as { tabs: unknown[]; activeTabId: string };
		expect(tabs.tabs).toEqual([
			{ id: 't1', label: 'Tab 1', notation: 'bennett E Q', tabCon: { bennett: 6 }, viewedAt: 5 }
		]);
		// An active id that names no surviving tab falls back to the first.
		expect(tabs.activeTabId).toBe('t1');
		expect(res.data['critcalc:recentlyClosedRotations']).toHaveLength(1);
		const boards = res.data['critcalc:boards'] as { boards: { teams: unknown[] }[] };
		expect(boards.boards[0].teams).toEqual([{ id: 'x', slots: ['bennett', null, null, null] }]);
		// A missing closedAt is stamped with `now`.
		expect(res.data['critcalc:recentlyClosedBoards']).toEqual([
			{ tab: expect.objectContaining({ id: 'b1' }), closedAt: 100 }
		]);
		expect(res.data['critcalc:vizWorkspace']).toEqual({
			v: 1,
			assignment: ['crit', 'icd'],
			slots: 2
		});
		expect(res.counts.openTabs).toBe(2);
	});

	it('keeps a v2 workspace (one up became the default) as v2', () => {
		expect(sanitizeVizWorkspace({ v: 2, assignment: ['wish', 4], slots: 'auto' })).toEqual({
			v: 2,
			assignment: ['wish'],
			slots: 'auto'
		});
		expect(sanitizeVizWorkspace({ v: 3, assignment: [] })).toBeUndefined();
	});

	it('loads a v1 file, which has no open documents, and touches none of them', () => {
		const res = parseBackup(
			JSON.stringify({
				app: 'critcalc',
				version: 1,
				exportedAt: 1,
				data: { 'critcalc:constellations': { bennett: 1 } }
			})
		);
		expect(res.ok).toBe(true);
		if (!res.ok) return;
		expect(Object.keys(res.data)).toEqual(['critcalc:constellations']);
		expect(res.counts.openTabs).toBe(0);
	});

	it('drops an open tab whose notation is over the length cap', () => {
		const res = parseBackup(
			envelope({
				'critcalc:rotationTabs': {
					tabs: [{ id: 't1', label: 'Huge', notation: 'E '.repeat(10_000) }],
					activeTabId: 't1'
				}
			})
		);
		expect(res.ok).toBe(false);
	});
});
