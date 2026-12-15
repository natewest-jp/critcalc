// A wish's name, as an export writes it (the game's English name: "Yumemizuki
// Mizuki"), to the site's character id, for the portrait. A name the site
// doesn't know yet (a character still in the works) has none, and the chart
// draws a plain disc.

import { characterIndex } from '$lib/data/characterIndex.generated';
import { normalizeName } from '$lib/data/parseRolesCsv';
import { weaponIcon, weaponSlug } from '$lib/data/weaponIcons';
import { characterName, weaponName } from '$lib/i18n/gameNames';
import { getAvatar, hasAvatar } from '$lib/utils/getAvatar';

const fold = (s: string) => normalizeName(s).toLowerCase();

let ids: Map<string, string> | undefined;

/** The character id for an export's name, or null. */
export function characterIdOf(name: string): string | null {
	if (!ids) {
		ids = new Map();
		for (const c of characterIndex) {
			if (c.id === 'blank' || c.id.startsWith('traveler')) continue;
			ids.set(fold(c.name), c.id);
			if (c.displayName) ids.set(fold(c.displayName), c.id);
		}
	}
	return ids.get(fold(name)) ?? null;
}

/**
 * An export's name as the site shows it ("Kamisato Ayaka" is Ayaka), in the
 * page's language. A weapon takes the game's own name there too, where the site
 * has it, and an unknown name stays as the export writes it.
 * TODO: data gap — Japanese and Chinese names for the weapons the site has no
 * data file for (`gameNames.generated.ts` covers only those it does).
 */
export function shownName(name: string): string {
	const id = characterIdOf(name);
	return id ? characterName(id) : weaponName(weaponSlug(name).replaceAll('-', '_'), name);
}

/** A pull's picture: a character's portrait, or a weapon's icon. */
export type Face = { src: string; weapon: boolean };

/**
 * The picture for an export's name, or null when the site has none. A weapon
 * has one icon, whatever the size asked for.
 */
export function faceOf(
	name: string,
	newOutfits: boolean,
	size: 'circle' | 'full' = 'circle'
): Face | null {
	const id = characterIdOf(name);
	if (id) return hasAvatar(id) ? { src: getAvatar(id, newOutfits, size), weapon: false } : null;
	const icon = weaponIcon(name);
	return icon ? { src: icon, weapon: true } : null;
}
