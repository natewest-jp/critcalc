/**
 * src/lib/data/characterData.ts
 *
 * Lazy character payload loader. Each character JSON is its own content-hashed
 * file, fetched on demand — in normal use only the ≤4 slotted characters ever
 * load. The identity index in characterIndex.generated.ts (via
 * characterLookup.ts) stays eager/sync.
 *
 * ⚠️ Fetched, never `import()`ed: Chrome and Safari remember a failed import for
 * the life of the page, so it can't be tried again, and it doesn't say why it
 * failed. A 404 here means one thing: a deploy replaced the file under this tab.
 *
 * The loaded cache is a SvelteMap, so reads from $derived/$effect contexts
 * re-run when a payload lands — components read getLoadedCharacter() and
 * populate reactively once loadCharacter() resolves.
 */

import { SvelteMap } from 'svelte/reactivity';
import type { CharacterData } from '$lib/types/character';
import { loadAbilityNames } from '$lib/i18n/abilityNames';
import { loadKitNotes } from '$lib/i18n/kitNotes';

const urls = import.meta.glob('./characters/*.json', {
	query: '?url',
	import: 'default',
	eager: true
}) as Record<string, string>;

/** Why a payload isn't here: the site was `updated` since this tab opened, so
 *  only a reload can load it, or the file was `unreachable`. */
export type LoadFailure = 'updated' | 'unreachable';

/** 🎛️ The wait before a failed download is tried once more (ms). */
const RETRY_MS = 1000;

const loaded = new SvelteMap<string, CharacterData>();
const failed = new SvelteMap<string, LoadFailure>();
const inFlight = new Map<string, Promise<CharacterData | null>>();

/** Sync, reactive read of an already-loaded payload. Null until loadCharacter(id) resolves. */
export function getLoadedCharacter(id: string): CharacterData | null {
	return loaded.get(id) ?? null;
}

/** Sync, reactive list of the characters that wouldn't load (`CharacterLoadBanners`). */
export function failedCharacters(): { id: string; why: LoadFailure }[] {
	return [...failed].map(([id, why]) => ({ id, why }));
}

async function download(url: string): Promise<CharacterData | LoadFailure> {
	try {
		const res = await fetch(url);
		if (res.status === 404) return 'updated';
		if (res.ok) return (await res.json()) as CharacterData;
	} catch {
		// Offline, dropped, or not JSON (a sign-in page in between).
	}
	return 'unreachable';
}

/**
 * Load a character payload by id (character JSON filenames match ids).
 * Idempotent: cached payloads resolve immediately, in-flight loads dedupe.
 * Never rejects: an unknown id, and a payload that wouldn't load, resolve to
 * null, and the second is in `failedCharacters` until it does load.
 */
export function loadCharacter(id: string): Promise<CharacterData | null> {
	const cached = loaded.get(id);
	if (cached) return Promise.resolve(cached);

	const pending = inFlight.get(id);
	if (pending) return pending;

	const url = urls[`./characters/${id}.json`];
	// A replaced file stays missing until the page reloads.
	if (!url || failed.get(id) === 'updated') return Promise.resolve(null);

	const promise = (async () => {
		// The page's ability names and kit notes land with the payload, so neither
		// shows in English first (a no-op in English). Without them the character
		// still loads, in English.
		const tables = Promise.allSettled([loadAbilityNames(), loadKitNotes()]);
		let got = await download(url);
		if (got === 'unreachable') {
			await new Promise((r) => setTimeout(r, RETRY_MS));
			got = await download(url);
		}
		await tables;
		if (typeof got === 'string') {
			failed.set(id, got);
			return null;
		}
		loaded.set(id, got);
		failed.delete(id);
		return got;
	})().finally(() => {
		inFlight.delete(id);
	});
	inFlight.set(id, promise);
	return promise;
}

/** Try the unreachable ones again (the connection came back). */
export async function retryUnreachable(): Promise<void> {
	const ids = [...failed].filter(([, why]) => why === 'unreachable').map(([id]) => id);
	await Promise.all(ids.map(loadCharacter));
}
