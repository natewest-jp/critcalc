/**
 * scripts/lib/yatta.mjs
 *
 * The advance source for a new character's kit: Yatta (gi.yatta.moe, the
 * successor to Project Amber), read when genshin-db has not caught up with a
 * patch yet. It returns genshin-db-shaped objects (`characters`, `talents`,
 * `constellations`), so `ingest-character.mjs` builds the same stub from
 * either source. Both are built from the game's own data files; the kit text
 * differs only in markup, which `cleanText` converts to genshin-db's form.
 *
 * Yatta's list endpoint can lag its per-character records, so the character
 * ID comes from lunaris.moe's live character list (the newest `x.y.0` build).
 *
 * ⚠️ No leaks: Yatta also serves beta characters. `releaseGate` refuses a
 * character until twelve days before its patch goes live: the official
 * livestream that announces the kits airs on the Friday night before, and
 * the patch goes live on a Wednesday (Nate, 2026-12-19). Rule and dates:
 * docs/library/game/release-calendar.md.
 */

import { readFileSync } from 'node:fs';

const UA = { headers: { 'User-Agent': 'critcalc.app ingest (https://critcalc.app)' } };
const YATTA = 'https://gi.yatta.moe/api/v2';
const LUNARIS = 'https://api.lunaris.moe/data';

const DAY = 86_400_000;
/** How long before a patch goes live its characters may be prepared: the
 *  official livestream announces the kits on the Friday twelve days ahead
 *  (Nate). ⚠️ Counted from the patch day's midnight UTC, the window opens on
 *  the livestream's Friday, some hours before the stream airs. */
export const PREP_WINDOW_DAYS = 12;
/** Patches follow every 42 days (release-calendar.md). Each known patch's
 *  date is its Stygian season's, a week earlier: season-dates.json is the
 *  hand-kept list of versions, so a label is never guessed across a major. */
const PATCH_CYCLE_DAYS = 42;
const SEASON_DATES = JSON.parse(
	readFileSync(new URL('../../src/lib/data/endgame/season-dates.json', import.meta.url), 'utf8')
);
const KNOWN_PATCHES = Object.entries(SEASON_DATES.stygian)
	.map(([version, date]) => ({ version, date: Date.parse(`${date}T00:00:00Z`) - 7 * DAY }))
	.sort((a, b) => a.date - b.date);

async function getJson(url) {
	const res = await fetch(url, UA);
	if (!res.ok) throw new Error(`${url} answered ${res.status}`);
	return res.json();
}

/** Yatta's language codes for the site's locales besides English. */
const YATTA_LANGUAGES = { ja: 'jp', zh: 'chs' };

/** The character's game ID, by English name, from lunaris's newest live build. */
async function avatarIdOf(name) {
	const { versions } = await getJson(`${LUNARIS}/version.json`);
	const live = versions.filter((v) => /^\d+\.\d+\.0$/.test(v));
	for (const v of live) {
		let list;
		try {
			list = await getJson(`${LUNARIS}/${v}/charlist.json`);
		} catch {
			continue;
		}
		const hit = Object.entries(list).find(
			([, c]) => c.enName?.toLowerCase() === name.toLowerCase()
		);
		if (hit) return hit[0];
		return null; // the newest live list answered: the character is not in it
	}
	throw new Error('lunaris.moe served no live character list');
}

/** The patch a release instant belongs to: the latest patch Wednesday on or
 *  before it. Sources stamp a release a day or two before the patch (the
 *  maintenance window), so two days of slack keep it in its own patch. */
export function patchOf(releaseMs) {
	const at = releaseMs + 2 * DAY;
	const known = KNOWN_PATCHES.findLast((p) => p.date <= at);
	// Older than the list: long live, with no label to give.
	if (!known) return { date: new Date(releaseMs), version: undefined, counted: true };
	const newest = KNOWN_PATCHES.at(-1);
	if (known !== newest || at < newest.date + PATCH_CYCLE_DAYS * DAY) {
		return { date: new Date(known.date), version: known.version, counted: false };
	}
	// Past the newest listed patch: count on. ⚠️ Counting minors cannot see a
	// major bump (6.7 → 7.0), so the label is marked as counted.
	const steps = Math.floor((at - newest.date) / (PATCH_CYCLE_DAYS * DAY));
	const [major, minor] = newest.version.split('.').map(Number);
	return {
		date: new Date(newest.date + steps * PATCH_CYCLE_DAYS * DAY),
		version: `${major}.${minor + steps}`,
		counted: true
	};
}

/** Refuses a character whose patch is more than the prep window away. */
export function releaseGate(releaseMs, now = Date.now()) {
	if (!releaseMs) throw new Error('Yatta gives no release date: treat it as unannounced.');
	const patch = patchOf(releaseMs);
	const opens = patch.date.getTime() - PREP_WINDOW_DAYS * DAY;
	if (now < opens) {
		throw new Error(
			`patch ${patch.version} goes live ${patch.date.toISOString().slice(0, 10)}; its characters can be prepared from ${new Date(opens).toISOString().slice(0, 10)} (release-calendar.md).`
		);
	}
	return patch;
}

/** Yatta's kit text → genshin-db's: a linked term is bold, other colour tags
 *  drop, the escaped newline becomes a real one, the PC wording wins over the
 *  mobile and console variants, and the leading `#` that flags a templated
 *  string goes. */
export function cleanText(s) {
	return (s ?? '')
		.replace(/^#/, '')
		.replace(/\{LAYOUT_MOBILE#[^}]*\}\{LAYOUT_PC#([^}]*)\}\{LAYOUT_PS#[^}]*\}/g, '$1')
		.replace(/\\n/g, '\n')
		.replace(
			/\{LINK#[^}]*\}([\s\S]*?)\{\/LINK\}/g,
			(_, inner) => `**${inner.replace(/<\/?color[^>]*>/g, '')}**`
		)
		.replace(/<color=[^>]*>\*\*([\s\S]*?)\*\*<\/color>/g, '**$1**')
		.replace(/<\/?color[^>]*>/g, '')
		.replace(/<\/?i>/g, '')
		.replace(/\{M#([^}]*)\}\{F#([^}]*)\}/g, '$2');
}

const ELEMENTS = {
	Fire: 'Pyro',
	Water: 'Hydro',
	Wind: 'Anemo',
	Electric: 'Electro',
	Grass: 'Dendro',
	Ice: 'Cryo',
	Rock: 'Geo'
};
const WEAPONS = {
	WEAPON_SWORD_ONE_HAND: 'Sword',
	WEAPON_CLAYMORE: 'Claymore',
	WEAPON_POLE: 'Polearm',
	WEAPON_CATALYST: 'Catalyst',
	WEAPON_BOW: 'Bow'
};
const REGIONS = {
	MONDSTADT: 'Mondstadt',
	LIYUE: 'Liyue',
	INAZUMA: 'Inazuma',
	SUMERU: 'Sumeru',
	FONTAINE: 'Fontaine',
	NATLAN: 'Natlan',
	NODKRAI: 'Nod-Krai',
	SNEZHNAYA: 'Snezhnaya',
	FATUI: 'Snezhnaya'
};
const GENDERS = { BOY: 'Male', MALE: 'Male', GIRL: 'Female', LADY: 'Female', LOLI: 'Female' };

function regionOf(code) {
	if (!code) return undefined;
	const key = Object.keys(REGIONS).find((r) => code.replace(/_/g, '').startsWith(r));
	return key ? REGIONS[key] : 'Other';
}

/** A Yatta talent's per-level promote table → genshin-db's `attributes`. */
function attributesOf(talent) {
	const levels = Object.values(talent.promote ?? {}).sort((a, b) => a.level - b.level);
	if (levels.length === 0) return undefined;
	const labels = levels[0].description.filter((l) => l).map(cleanText);
	const used = new Set([...labels.join('').matchAll(/\{(param\d+)/g)].map((m) => m[1]));
	const parameters = {};
	for (const key of used) {
		const i = Number(key.slice(5)) - 1;
		parameters[key] = levels.map((l) => l.params[i]);
	}
	return { labels, parameters };
}

/** Reads one character from Yatta and returns genshin-db-shaped records. */
export async function loadFromYatta(name, { now = Date.now() } = {}) {
	const id = await avatarIdOf(name);
	if (!id) throw new Error(`lunaris.moe's live character list has no "${name}"`);
	const { data } = await getJson(`${YATTA}/en/avatar/${id}`);
	const patch = releaseGate(data.release * 1000, now);

	const talents = Object.values(data.talent);
	// type 0: Normal Attack, then Skill (an alternate sprint, if any, after
	// them); type 1: the Burst; type 2: the passives, in genshin-db's order.
	const active = talents.filter((t) => t.type === 0);
	const combat = [active[0], active[1], talents.find((t) => t.type === 1)];
	const passives = talents.filter((t) => t.type === 2);
	if (combat.some((t) => !t)) throw new Error(`${name}: Yatta lacks a combat talent`);

	// The talent's closing italic line is its flavor text, which genshin-db
	// keeps apart from the description.
	const asTalent = (t) => {
		if (!t) return t;
		const m = t.description.match(/^([\s\S]*?)(?:\\n)+<i>([\s\S]*)<\/i>$/);
		return {
			name: t.name,
			description: cleanText(m ? m[1] : t.description),
			...(m && { flavorText: cleanText(m[2]) }),
			attributes: attributesOf(t)
		};
	};
	const cons = Object.values(data.constellation).sort((a, b) => a.id - b.id);

	// The character's own name in each locale, for the game-names table until
	// genshin-db has it (src/lib/data/gameNamesAdvance.json).
	const names = {};
	for (const [locale, code] of Object.entries(YATTA_LANGUAGES))
		names[locale] = (await getJson(`${YATTA}/${code}/avatar/${id}`)).data.name;

	return {
		id,
		patch,
		names,
		characters: {
			name: data.name,
			elementText: ELEMENTS[data.element],
			weaponText: WEAPONS[data.weaponType],
			gender: GENDERS[data.bodyType],
			affiliation: data.fetter?.native,
			region: regionOf(data.region),
			rarity: data.rank,
			version: patch.version
		},
		talents: {
			combat1: asTalent(combat[0]),
			combat2: asTalent(combat[1]),
			combat3: asTalent(combat[2]),
			...Object.fromEntries(passives.map((p, i) => [`passive${i + 1}`, asTalent(p)]))
		},
		constellations: Object.fromEntries(
			cons.map((c, i) => [`c${i + 1}`, { name: c.name, description: cleanText(c.description) }])
		)
	};
}
