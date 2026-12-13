import { describe, expect, it } from 'vitest';
import { logFromPaimonSheets } from './paimonLog';

// Made-up wishes in Paimon.moe's export shape, never a player's export.
const HEAD = ['Type', 'Name', 'Time', '⭐', 'Pity', '#Roll', 'Group', 'Banner', 'Part'];
const row = (type: string, name: string, time: string, star: number) => [
	type,
	name,
	time,
	String(star),
	'1',
	'1',
	'1',
	'Some Banner',
	''
];
const sheets = (s: Record<string, string[][]>) =>
	new Map<string, string[][]>([
		...Object.entries(s).map(([k, rows]) => [k, [HEAD, ...rows]] as [string, string[][]]),
		[
			'Information',
			[
				['Paimon.moe Wish History Export', ''],
				['Version', '4']
			]
		]
	]);

describe('reading an export into a log', () => {
	it('keeps every banner the export holds, with characters told from weapons', () => {
		const got = logFromPaimonSheets(
			sheets({
				'Character Event': [
					row('Weapon', 'Slingshot', '2026-01-01 10:00:00', 3),
					row('Character', 'Bennett', '2026-01-01 10:00:00', 4)
				],
				'Weapon Event': [row('Weapon', 'The Flute', '2026-01-02 10:00:00', 4)],
				'Chronicled Wish': [row('Weapon', 'Debate Club', '2026-01-03 10:00:00', 3)],
				Standard: [row('Character', 'Diluc', '2026-01-04 10:00:00', 5)],
				"Beginners' Wish": [row('Character', 'Noelle', '2026-01-05 10:00:00', 4)]
			})
		);
		expect(got).toEqual({
			v: 1,
			banners: {
				character: [
					['2026-01-01 10:00:00', 'Slingshot', 3, 0],
					['2026-01-01 10:00:00', 'Bennett', 4, 1]
				],
				weapon: [['2026-01-02 10:00:00', 'The Flute', 4, 0]],
				chronicled: [['2026-01-03 10:00:00', 'Debate Club', 3, 0]],
				standard: [['2026-01-04 10:00:00', 'Diluc', 5, 1]],
				beginner: [['2026-01-05 10:00:00', 'Noelle', 4, 1]]
			}
		});
	});

	it('reads an Excel day number as a time, and skips a row it can’t read', () => {
		const got = logFromPaimonSheets(
			sheets({
				'Character Event': [
					row('Character', 'Jean', '45868.5', 5),
					row('Character', 'Jean', 'yesterday', 5),
					row('Character', '', '2026-01-01 10:00:00', 4)
				]
			})
		);
		expect(got).toEqual({ v: 1, banners: { character: [['2025-07-30 12:00:00', 'Jean', 5, 1]] } });
	});

	it('says why a file isn’t a history it can read', () => {
		expect(logFromPaimonSheets(new Map([['Sheet1', [['a']]]]))).toBe('not-paimon');
		expect(logFromPaimonSheets(sheets({}))).toBe('not-paimon');
		expect(logFromPaimonSheets(sheets({ 'Character Event': [] }))).toBe('no-wishes');
	});
});
