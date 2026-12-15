// A weapon's icon, by the name a wish history writes (the game's English
// one). The files are `static/assets/weapons/*.webp`, every weapon an event
// wish has featured, written by `scripts/fetch-weapon-icons.mjs` from the
// banner archive. The weapons the planner equips have their own `.png`s
// (`weaponLookup.ts`). That script imports this module, so it stays free of
// `$lib` imports.

import { WEAPON_ICONS } from './weaponIcons.generated.ts';

/** "Amos' Bow" → `amos-bow`. */
export const weaponSlug = (name: string): string =>
	name
		.toLowerCase()
		.replace(/['’]/g, '')
		.replace(/[^a-z0-9]+/g, '-')
		.replace(/^-|-$/g, '');

/** The icon for a weapon's name, or null when the site has none. */
export function weaponIcon(name: string): string | null {
	const slug = weaponSlug(name);
	return WEAPON_ICONS.has(slug) ? `/assets/weapons/${slug}.webp` : null;
}
