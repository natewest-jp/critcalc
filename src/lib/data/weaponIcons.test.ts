import { existsSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import archive from './banners/banners.json';
import { characterIndex } from './characterIndex.generated';
import { WEAPON_ICONS } from './weaponIcons.generated';
import { weaponIcon, weaponSlug } from './weaponIcons';

describe('weapon icons', () => {
	it('spells a slug without its apostrophes', () => {
		expect(weaponSlug("Amos' Bow")).toBe('amos-bow');
		expect(weaponSlug('Flower-Wreathed Feathers')).toBe('flower-wreathed-feathers');
		expect(weaponSlug('“The Catch”')).toBe('the-catch');
	});

	it('gives none for a weapon no event wish features', () => {
		expect(weaponIcon('Slingshot')).toBeNull();
	});

	// After a new phase: `node scripts/fetch-weapon-icons.mjs`.
	it('has one for every weapon the banner archive features', () => {
		const characters = new Set(characterIndex.map((c) => c.name));
		const weapons = archive.banners
			.filter((b) => b.kind === 'weapon')
			.flatMap((b) => [...b.five, ...b.four])
			.concat(
				archive.banners
					.filter((b) => b.kind === 'chronicled')
					.flatMap((b) => [...b.five, ...b.four])
					.filter((n) => !characters.has(n))
			);
		expect([...new Set(weapons)].filter((n) => !weaponIcon(n))).toEqual([]);
	});

	it('lists only files that exist', () => {
		const missing = [...WEAPON_ICONS].filter((s) => !existsSync(`static/assets/weapons/${s}.webp`));
		expect(missing).toEqual([]);
	});
});
