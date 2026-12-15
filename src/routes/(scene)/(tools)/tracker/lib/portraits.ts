// A wish's name, as an export writes it (the game's English name: "Yumemizuki
// Mizuki"), to the site's character id, for the portrait. A name the site
// doesn't know yet (a character still in the works) has none, and the chart
// draws a plain disc.

import { characterIndex } from '$lib/data/characterIndex.generated';
import { normalizeName } from '$lib/data/parseRolesCsv';
import { characterName } from '$lib/i18n/gameNames';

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
 * page's language; a weapon or an unknown name as the export writes it.
 */
export function shownName(name: string): string {
	const id = characterIdOf(name);
	return id ? characterName(id) : name;
}
