/**
 * src/lib/stores.ts
 *
 * Shared, persistent Svelte stores for critcalc tools.
 * All stores that need localStorage persistence are initialized from
 * localStorage on first load and write back on every change.
 */

import { writable } from 'svelte/store';
import { fromHumanTimingMode, HUMAN_PAD_DEFAULT_F } from '$lib/sim/humanTiming';
import {
	NOTE_SET_IDS,
	ORDER_IDS,
	SOUND_MODES,
	SWAP_STYLES,
	VOICE_IDS,
	type NoteSetId,
	type OrderId,
	type SoundMode,
	type SwapStyle,
	type VoiceId
} from '$lib/playback/tones';
import { browser } from '$app/environment';
import { narrowFormQuery } from '$lib/breakpoints';
import { readLocales, type Locale } from '$lib/i18n/locale';

// ---------------------------------------------------------------------------
// Guarded writes
// ---------------------------------------------------------------------------
//
// Every read below sits in a try/catch; this is the writes' half. A browser
// that blocks site data throws from the localStorage accessor itself, and a
// full quota throws from setItem — and a persist runs INSIDE store.update's
// updater, so an unguarded throw aborts the update and leaves a dead control.
// Without storage the site still works; it just forgets at the end of the
// session (the Visualizers' workspace.ts made the same call first).

function safeSetItem(key: string, value: string): void {
	try {
		localStorage.setItem(key, value);
	} catch {
		/* storage blocked or full — this session just won't persist */
	}
}

// ---------------------------------------------------------------------------
// A saved rotation, in the old bank's shape
// ---------------------------------------------------------------------------
//
// The Builder's pins and a team's rotation list still speak this shape: the
// storage session hands them the profile's rotations through
// `storage/convert.ts` `rotationAsSaved`.

export type SavedNotation = {
	id: string;
	name: string;
	notation: string;
	/** ⚓ The party's slots (design §8.1; `null` = empty). */
	slots?: (string | null)[];
	/** Per slot: placed on purpose (rests) rather than typed (empties). */
	placed?: boolean[];
	tabLoadout?: Record<string, LoadoutEntry>;
	/** The rotation's own constellation levels (Layer 2). */
	tabCon?: Record<string, number>;
	/** The team this rotation is linked to (`RotationBody.teamId`). */
	teamId?: string;
	/** When the rotation last changed (ms). */
	savedAt: number;
};

// ---------------------------------------------------------------------------
// Constellation levels
// ---------------------------------------------------------------------------
//
// Keyed by characterId (e.g. "bennett"), value is 0–6 (C0–C6).
// Shared across all tools, and held per profile (above).

// ── The roster ─────────────────────────────────────────────────────────────
// ⚓ Each PROFILE has its own roster (design §2.1), held in its IndexedDB
// record. The three roster stores start EMPTY and the storage session fills
// them from the active profile (`bindRoster`); their writes go to its sink,
// ⚓ never to localStorage, which stays as the migration found it (copy-only,
// §13.1).

export type RosterPart = 'constellations' | 'ownership' | 'loadout' | 'theaterOff';
let rosterSink: ((part: RosterPart, value: object) => void) | null = null;
/** Write a roster part to the active profile, if one is bound. */
function persistRoster(part: RosterPart, value: object): void {
	if (rosterSink) rosterSink(part, value);
}

function createConstellationStore() {
	const store = writable<Record<string, number>>({});

	return {
		subscribe: store.subscribe,
		setLevel(characterId: string, level: number) {
			store.update((prev) => {
				const next = { ...prev, [characterId]: level };
				persistRoster('constellations', next);
				return next;
			});
		},
		/** Replace the whole map in ONE write — the Roster tab's bulk actions and
		 *  its undo, which would otherwise persist once per character. */
		replaceAll(next: Record<string, number>) {
			store.set({ ...next });
			persistRoster('constellations', next);
		},
		clear() {
			store.set({});
			persistRoster('constellations', {});
		},
		/** The active profile's levels, set without writing anything back. */
		load(next: Record<string, number>) {
			store.set({ ...next });
		}
	};
}

export const constellations = createConstellationStore();

// ---------------------------------------------------------------------------
// Ownership: which characters the user owns / wishlists
// ---------------------------------------------------------------------------
//
// Keyed by characterId; value marks the character as owned or wishlisted.
// Absence = neither (unowned, not wishlisted). Sits alongside `constellations`
// as the roster ledger. Distinct from a constellation level: implicit-C0 no
// longer means "unowned" now that ownership is tracked explicitly.

export type OwnershipMark = 'owned' | 'wishlist';

function createOwnershipStore() {
	const store = writable<Record<string, OwnershipMark>>({});

	function persist(next: Record<string, OwnershipMark>) {
		persistRoster('ownership', next);
		return next;
	}

	return {
		subscribe: store.subscribe,
		/** Mark a character owned/wishlisted, or pass null to clear the mark. */
		setMark(characterId: string, mark: OwnershipMark | null) {
			store.update((prev) => {
				const next = { ...prev };
				if (mark === null) delete next[characterId];
				else next[characterId] = mark;
				return persist(next);
			});
		},
		/** Replace the whole map in ONE write (see constellations.replaceAll). */
		replaceAll(next: Record<string, OwnershipMark>) {
			store.set(persist({ ...next }));
		},
		clear() {
			store.set({});
			persistRoster('ownership', {});
		},
		load(next: Record<string, OwnershipMark>) {
			store.set({ ...next });
		}
	};
}

export const ownership = createOwnershipStore();

// ---------------------------------------------------------------------------
// Loadout: weapon and artifact selection per character
// ---------------------------------------------------------------------------
//
// Layer 1 (character defaults) — keyed by characterId, persisted to localStorage.
// Layer 2 (tab overrides) — lives in Tab.tabLoadout in the rotation planner page.
// Resolution: tab override wins over character default.

export type LoadoutEntry = {
	weaponId?: string;
	weaponRefinement?: 1 | 2 | 3 | 4 | 5;
	artifactSetId?: string;
};

function createLoadoutStore() {
	const store = writable<Record<string, LoadoutEntry>>({});

	function persist(next: Record<string, LoadoutEntry>) {
		persistRoster('loadout', next);
		return next;
	}

	return {
		subscribe: store.subscribe,
		setWeapon(characterId: string, weaponId?: string, refinement?: 1 | 2 | 3 | 4 | 5) {
			store.update((prev) => {
				const entry: LoadoutEntry = { ...prev[characterId] };
				entry.weaponId = weaponId;
				entry.weaponRefinement = refinement;
				return persist({ ...prev, [characterId]: entry });
			});
		},
		setArtifact(characterId: string, artifactSetId?: string) {
			store.update((prev) => {
				const entry: LoadoutEntry = { ...prev[characterId] };
				entry.artifactSetId = artifactSetId;
				return persist({ ...prev, [characterId]: entry });
			});
		},
		clear() {
			store.set({});
			persistRoster('loadout', {});
		},
		load(next: Record<string, LoadoutEntry>) {
			store.set({ ...next });
		}
	};
}

export const loadout = createLoadoutStore();

// ---------------------------------------------------------------------------
// "Can't enter Theater": characters not leveled for Imaginarium Theater
// ---------------------------------------------------------------------------
//
// ⚓ Nate 2026-11-11: one mark per character in place of recording levels.
// A marked character is left out of every Theater mode's count
// (`$lib/theater`). Keyed by characterId; absence = not marked.

function createTheaterOffStore() {
	const store = writable<Record<string, true>>({});

	return {
		subscribe: store.subscribe,
		/** Mark or clear one character. */
		set(characterId: string, off: boolean) {
			store.update((prev) => {
				const next = { ...prev };
				if (off) next[characterId] = true;
				else delete next[characterId];
				persistRoster('theaterOff', next);
				return next;
			});
		},
		/** Replace the whole map in ONE write (the Roster's undo). */
		replaceAll(next: Record<string, true>) {
			store.set({ ...next });
			persistRoster('theaterOff', { ...next });
		},
		clear() {
			store.set({});
			persistRoster('theaterOff', {});
		},
		load(next: Record<string, true>) {
			store.set({ ...next });
		}
	};
}

export const theaterOff = createTheaterOffStore();

/**
 * Show a profile's roster in the three stores and route their writes to
 * `sink` (the storage session's). `null` unbinds.
 */
export function bindRoster(
	roster: {
		constellations: Record<string, number>;
		ownership: Record<string, OwnershipMark>;
		loadout: Record<string, LoadoutEntry>;
		theaterOff?: Record<string, true>;
	},
	sink: ((part: RosterPart, value: object) => void) | null
): void {
	rosterSink = null;
	constellations.load(roster.constellations);
	ownership.load(roster.ownership);
	loadout.load(roster.loadout);
	theaterOff.load(roster.theaterOff ?? {});
	rosterSink = sink;
}

// ---------------------------------------------------------------------------
// Site settings
// ---------------------------------------------------------------------------
//
// Global display preferences. Persists across page loads.

const SITE_SETTINGS_KEY = 'critcalc:siteSettings';

type SiteSettings = {
	useNewOutfits: boolean;
	/** The planner's opt-in coverage strips under the notation box (⚓ Nate
	 *  2026-09-23): OFF by default — they make the tool taller and busier, so
	 *  they are a Settings choice, ⛔ never a toolbar button. */
	showCoverageStrips: boolean;
	/** The planner's key row above the notation on desktop (⚓ Nate
	 *  2026-11-30): ON by default, since the people who want it are the least
	 *  likely to go looking. The phone's dock always has it. */
	showNotationKeys: boolean;
	/** The key row's character picker's order (⚓ Nate 2026-11-30), as last
	 *  chosen. Null: Owned when the roster marks anyone owned, else Newest. */
	pickerSort: 'newest' | 'az' | 'owned' | null;
	/** The one-time "Saved to Theorycraft" notice for the first routed
	 *  what-if copy has been shown (design §4.6). */
	seenGuestNotice: boolean;
	/** The one-time "links open in Theorycraft" dialog has been dismissed
	 *  (shown the first time a link moves someone out of a real profile). */
	seenLinksNotice: boolean;
	/**
	 * The New tag (⚓ Nate 2026-11-11): for each endgame, the cycle whose New
	 * tag was last clicked (a Stygian version, an Abyss or Theater start;
	 * `$lib/endgameCycle`). A cycle other than the running one shows the tag,
	 * on the Builder's season picker over an older lineup and on the
	 * Library's This cycle card, until either is clicked. Absent shows it.
	 */
	seenCycles: Partial<Record<'abyss' | 'stygian' | 'theater', string>>;
	/** Which traveler renders wherever a traveler_* character appears. */
	travelerVariant: 'aether' | 'lumine';
	/**
	 * The languages whose pages hide the top bar's language button (⚓ Nate
	 * 2026-12-02). Per language, so a page in any other language shows it
	 * again, and Settings always offers the language. ⚠ `app.html` reads this
	 * key before the first paint, so the button never flashes: change its
	 * name or shape there too.
	 */
	hideLangButtonIn: Locale[];
	/**
	 * Network latency in milliseconds — the value Genshin shows top-right. The
	 * rotation planner converts it to swap-delay frames (`swapFramesForPing` in
	 * `$lib/utils/frames`: KQM's measured ping + 90 ms) so timings reflect real
	 * play. Stored as ms because that's the number players actually know.
	 */
	swapPing: number;
	/**
	 * ── HUMAN TIMING (2026-09-14) ─────────────────────────────────────────────
	 *
	 * The planner's Human plate (band B): pad the inputs the game does not
	 * buffer and/or let animations finish, so the chart shows a person's
	 * rotation rather than a macro's. ↻ ⚓ Nate 2026-12-04: Human timing is the
	 * CATEGORY, set in Settings as its two values (the delay and Full
	 * animations), with no switch there; `humanTiming` is only the planner's
	 * hand, a comparison against frame-perfect. Editing a value in Settings
	 * lights the hand, and with nothing to add (0 and off) the hand hides.
	 * At an NGA reader's suggestion: a lit switch with a delay of 0 changed
	 * nothing, which made the switch hard to read. Per TASTE like the layers, ⛔ never in the `?r=`
	 * codec — a shared link is read at the READER's setting, not the author's.
	 * ↻ ON by default since 2026-09-24. Model + authority: `$lib/sim/humanTiming.ts`.
	 */
	humanTiming: boolean;
	/** Frames added after every non-buffered input (KQM's starting point is 10). 0 = none. */
	humanTimingPadFrames: number;
	/** Let every non-buffered action play out instead of canceling it. */
	humanTimingFullAnimations: boolean;
	/**
	 * ── THE PLANNER'S TIMELINE LAYERS (2026-08-17) ──────────────────────────
	 *
	 * What the timeline draws BESIDE ability timings. Both are toggled from
	 * band B; a reader who wants only "when does each cast happen" can turn
	 * both off and get exactly that.
	 *
	 * ⚠ WHY THESE PERSIST WHEN ZOOM DOES NOT (plannerView's header says view
	 * state is deliberately not stored). Zoom is per-LOOK — you set it for the
	 * rotation in front of you and it means nothing tomorrow. A layer toggle is
	 * per-TASTE: "I read timelines without buff rows" is a standing preference,
	 * and making someone re-hide them every session would be the tool
	 * forgetting something it was told. They live here rather than in
	 * plannerView for that reason alone.
	 *
	 * ⛔ NOT part of the document, and never in the `?r=` codec (format '2').
	 * A shared link carries a rotation, not the recipient's reading preferences
	 * — and a link that silently hid the recipient's buff rows would be a
	 * defect they could not attribute.
	 */
	showAuraLane: boolean;
	showTimelineBuffs: boolean;
	/**
	 * ── THE BENCH ROW (2026-10-15, ⚓ Nate) ──────────────────────────────────
	 *
	 * Whether the planner draws its bench where the bench is a ROW (the narrow
	 * form: below `toolMin`, or short). Once loadouts and constellations are
	 * set a player rarely reaches for it, and on a phone it costs ~80px of
	 * chart. Band B's Bench plate toggles it; at the desk the ribbon is a
	 * column that costs no height and ignores this entirely.
	 *
	 * Per TASTE like the layers, and persisted the layers' way: only a TOGGLED
	 * choice is stored (as `benchRow`), so a default can still move later.
	 * ⛔ Never in the `?r=` codec — a link carries a rotation, not the
	 * reader's screen.
	 */
	showBenchRow: boolean;
	/**
	 * ── PLAYBACK SOUND (playback round, 2026-09-29) ─────────────────────────
	 *
	 * Whether the planner's Play makes a sound at every input. Per TASTE like
	 * the layers: "I follow the rotation by ear" is a standing preference, and
	 * the sound is the half of playback that works with the tab hidden behind
	 * the game (`$lib/playback/playback.svelte.ts`). ⛔ Never in the `?r=`
	 * codec — a link carries a rotation, not the recipient's speakers.
	 */
	playbackSound: boolean;
	/** Metronome or a melodic voice (⚓ Nate 2026-09-29: sounds are personal —
	 *  chosen in Settings by listening). `$lib/playback/tones.ts` holds them. */
	playbackSoundMode: SoundMode;
	/** Which voice plays when the mode is melodic. */
	playbackVoice: VoiceId;
	/** Which role sits low, mid and high. */
	playbackOrder: OrderId;
	/** Which three steps of the pentatonic the roles take. */
	playbackNotes: NoteSetId;
	/** How the swap hums. */
	playbackSwap: SwapStyle;
	/** Master volume, 0–1. The tones have to sit against the game's own level,
	 *  and that is personal too. */
	playbackVolume: number;
};

/**
 * The resting layers at full width (below `toolMin`, see
 * TIMELINE_LAYER_DEFAULTS_NARROW). ↻ Nothing resets to them any more — band
 * B's reset narrowed to the zoom alone (2026-08-17).
 *
 * ↻ ⚓ NATE 2026-09-01: **BOTH ON.** The original call below (auras OFF) was
 * made the day the lane shipped, when it was one plot and the newest thing in
 * the tool. Since then it has taken the reposition above the axis, the shared
 * marker grammar, the event log, the crosshair and now the gadget strip — "the
 * lane has become so much of a feature it's time to make it the default". ⚠️ The
 * argument that retired is "a reader should have to opt into the most technical
 * surface": a lane nobody finds the toggle for is a lane nobody has, and the
 * reason it looked technical was that it was unfinished.
 *
 * ⚓ The ORIGINAL reasoning, kept because half of it still stands — the buff
 * rows have been part of the timeline's answer since long before the lane, so
 * hiding them by default would change what the planner IS for everyone who
 * never finds the toggle. That is why this pair has only ever moved one way.
 */
export const TIMELINE_LAYER_DEFAULTS = {
	showAuraLane: true,
	showTimelineBuffs: true
} as const;

/**
 * ⚓ NATE 2026-10-14: BELOW `toolMin` BOTH LAYERS START OFF. On a narrow screen
 * the chart's height is the scarce thing, and the buff rows and the aura lane
 * are the two things that spend it on what an ability grants rather than when
 * it is. `toolMin` because that is where the planner already turns narrow (the
 * bench becomes a row, the aside a drawer). ↻ 2026-10-15 (responsive sweep §3
 * item 4, ⚓ Nate): a SHORT screen too (`narrowFormQuery` — a landscape phone
 * at 932×430 is wider than `toolMin` and had ~146px of chart at rest).
 *
 * ⚠️ A DEFAULT, NEVER A CHOICE — which is why the layers persist apart from
 * everything else (`timelineLayers`, holding only what was TOGGLED). This
 * store used to merge its defaults into the saved object and write the whole
 * thing back, so the first save of ANY setting stored both layers as if
 * chosen, and a width-dependent default could never reach that browser
 * again. The default is decided ONCE, at load: rotating a tablet mid-session
 * does not flip a layer, and once toggled a layer holds at every width.
 */
export const TIMELINE_LAYER_DEFAULTS_NARROW = {
	showAuraLane: false,
	showTimelineBuffs: false
} as const;

type LayerKey = keyof typeof TIMELINE_LAYER_DEFAULTS;
type ChosenLayers = Partial<Record<LayerKey, boolean>>;

function layerDefaults(): Record<LayerKey, boolean> {
	return browser && window.matchMedia(narrowFormQuery).matches
		? { ...TIMELINE_LAYER_DEFAULTS_NARROW }
		: { ...TIMELINE_LAYER_DEFAULTS };
}

/** What was toggled, read back from storage — only booleans survive. */
function readChosenLayers(raw: unknown): ChosenLayers {
	const out: ChosenLayers = {};
	if (raw && typeof raw === 'object')
		for (const k of Object.keys(TIMELINE_LAYER_DEFAULTS) as LayerKey[]) {
			const v = (raw as Record<string, unknown>)[k];
			if (typeof v === 'boolean') out[k] = v;
		}
	return out;
}

/** The bench row starts VISIBLE: it is the team editor, and a first-time
 *  visitor has a team to set up. */
export const BENCH_ROW_DEFAULT = true;

/** Sound ON by default: the count-in and the tones are what make Play usable
 *  with the game in front of you, and a first press of Play that did nothing
 *  audible would leave the reader wondering what it was for. */
export const PLAYBACK_SOUND_DEFAULT = true;
/** ⚓ Nate's defaults, landed verbatim — a `tune(nate)`. ↻ 2026-09-30: the
 *  vibraphone, WEIGHTY, Anchor (A · D · E) — "the most solid, safest bet for
 *  most users" (Skill up the evening before). */
export const PLAYBACK_SOUND_DEFAULTS = {
	playbackSound: PLAYBACK_SOUND_DEFAULT,
	playbackSoundMode: 'melodic' as SoundMode,
	playbackVoice: 'vibraphone' as VoiceId,
	playbackOrder: 'weighty' as OrderId,
	playbackNotes: 'anchor' as NoteSetId,
	playbackSwap: 'humLow' as SwapStyle,
	playbackVolume: 0.7
} as const;

/** A typical "decent connection"; 9 swap-delay frames (60 + 90 ms). */
export const SWAP_PING_DEFAULT = 60;

export const HUMAN_TIMING_DEFAULTS = {
	// ⚓ Nate 2026-09-24: ON for a new visitor — a person's rotation is the
	// honest first reading; frame-perfect is the thing you opt into.
	humanTiming: true,
	humanTimingPadFrames: HUMAN_PAD_DEFAULT_F,
	// ⚓ Nate 2026-09-30: OFF. Full animations model a player who never cancels;
	// a rotation someone knows (Flins' C1 `E sQ N5 E sQ N5 E sQ`) cancels N5's
	// recovery on purpose, and full animations pushed its last sQ out of the
	// stance. The pad is the reaction delay every player has; animations are opt-in.
	humanTimingFullAnimations: false
};

const SITE_SETTINGS_DEFAULTS: SiteSettings = {
	useNewOutfits: false,
	showCoverageStrips: false,
	showNotationKeys: true,
	pickerSort: null,
	seenGuestNotice: false,
	seenLinksNotice: false,
	seenCycles: {},
	travelerVariant: 'aether',
	hideLangButtonIn: [],
	...HUMAN_TIMING_DEFAULTS,
	swapPing: SWAP_PING_DEFAULT,
	...TIMELINE_LAYER_DEFAULTS,
	showBenchRow: BENCH_ROW_DEFAULT,
	...PLAYBACK_SOUND_DEFAULTS
};

function loadSiteSettings(): SiteSettings {
	if (!browser) return { ...SITE_SETTINGS_DEFAULTS };
	try {
		const parsed = JSON.parse(localStorage.getItem(SITE_SETTINGS_KEY) ?? '{}');
		const merged: SiteSettings = { ...SITE_SETTINGS_DEFAULTS, ...parsed };
		// The layers: the width's default under whatever was TOGGLED. Top-level
		// `showAuraLane`/`showTimelineBuffs` keys were written before 2026-10-14
		// by every save, chosen or not, so they say nothing and are dropped.
		Object.assign(merged, layerDefaults(), readChosenLayers(parsed.timelineLayers));
		delete (merged as Record<string, unknown>).timelineLayers;
		// The bench row: the default under whatever was TOGGLED, the layers' rule.
		merged.showBenchRow = readChosenBenchRow(parsed) ?? BENCH_ROW_DEFAULT;
		delete (merged as Record<string, unknown>).benchRow;
		// Migrate the legacy frame-based setting to ping-ms. ⚠️ Inverts the OLD
		// gcsim relationship (frames = ping × 0.12) ON PURPOSE: that is the formula
		// the stored frames were authored under, and the PING is what persists —
		// the current ping → frames conversion is `swapFramesForPing`.
		if (typeof parsed.swapPing !== 'number' && typeof parsed.swapFrames === 'number') {
			merged.swapPing = Math.round(parsed.swapFrames / 0.12);
		}
		delete (merged as Record<string, unknown>).swapFrames;
		// The three-way Human timing mode became two switches (2026-12-02).
		if (typeof parsed.humanTimingFullAnimations !== 'boolean') {
			Object.assign(
				merged,
				fromHumanTimingMode(parsed.humanTimingMode, merged.humanTimingPadFrames)
			);
		}
		delete (merged as Record<string, unknown>).humanTimingMode;
		// The padding marks are always drawn since 2026-12-04 (⚓ Nate): the hatch
		// is what tells padding from a cooldown wait, so it is not optional.
		delete (merged as Record<string, unknown>).showHumanPadding;
		merged.hideLangButtonIn = readLocales(parsed.hideLangButtonIn);
		const seen = parsed.seenCycles;
		merged.seenCycles = Object.fromEntries(
			Object.entries(seen && typeof seen === 'object' ? seen : {}).filter(
				([k, v]) => ['abyss', 'stygian', 'theater'].includes(k) && typeof v === 'string'
			)
		);
		// The playback sound settings were reshaped several times on 2026-09-29
		// (sets → a mode plus a voice; assignments → an order plus a note set;
		// the swap's slide → hums). A stored voice id becomes the voice; the
		// retired drum kit and the metronome become the metronome mode; anything
		// unknown falls back to the default.
		const RETIRED_VOICES: Record<string, VoiceId> = {
			epiano: 'pipe',
			musicbox: 'bell',
			kalimba: 'glass',
			handpan: 'glass'
		};
		const legacySet = parsed.playbackSoundSet as string | undefined;
		if (legacySet && parsed.playbackSoundMode === undefined) {
			if ((VOICE_IDS as readonly string[]).includes(legacySet) || legacySet in RETIRED_VOICES) {
				merged.playbackSoundMode = 'melodic';
				merged.playbackVoice = legacySet as VoiceId;
			} else if (legacySet === 'metronome' || legacySet === 'percussive') {
				merged.playbackSoundMode = 'metronome';
			}
		}
		delete (merged as Record<string, unknown>).playbackSoundSet;
		delete (merged as Record<string, unknown>).playbackAssignment;
		// The voices became materials (2026-09-29): the e-piano is the pipe it
		// sounded like, the music box the bell; the kalimba and handpan retired
		// to the glass, the nearest soft voice.
		const v = merged.playbackVoice as string;
		if (v in RETIRED_VOICES) merged.playbackVoice = RETIRED_VOICES[v];
		if (!SOUND_MODES.includes(merged.playbackSoundMode))
			merged.playbackSoundMode = PLAYBACK_SOUND_DEFAULTS.playbackSoundMode;
		if (!VOICE_IDS.includes(merged.playbackVoice))
			merged.playbackVoice = PLAYBACK_SOUND_DEFAULTS.playbackVoice;
		if (!ORDER_IDS.includes(merged.playbackOrder))
			merged.playbackOrder = PLAYBACK_SOUND_DEFAULTS.playbackOrder;
		if (!NOTE_SET_IDS.includes(merged.playbackNotes))
			merged.playbackNotes = PLAYBACK_SOUND_DEFAULTS.playbackNotes;
		if (!SWAP_STYLES.includes(merged.playbackSwap))
			merged.playbackSwap = PLAYBACK_SOUND_DEFAULTS.playbackSwap;
		return merged;
	} catch {
		return { ...SITE_SETTINGS_DEFAULTS };
	}
}

/** The bench row's TOGGLED choice, or undefined if it was never toggled. */
function readChosenBenchRow(parsed: unknown): boolean | undefined {
	const v = (parsed as Record<string, unknown> | null)?.benchRow;
	return typeof v === 'boolean' ? v : undefined;
}

function readStoredChosenBenchRow(): boolean | undefined {
	try {
		return readChosenBenchRow(JSON.parse(localStorage.getItem(SITE_SETTINGS_KEY) ?? '{}'));
	} catch {
		return undefined;
	}
}

function readStoredChosenLayers(): ChosenLayers {
	try {
		return readChosenLayers(
			JSON.parse(localStorage.getItem(SITE_SETTINGS_KEY) ?? '{}').timelineLayers
		);
	} catch {
		return {};
	}
}

function createSiteSettingsStore() {
	const store = writable<SiteSettings>(loadSiteSettings());
	let chosenLayers: ChosenLayers = browser ? readStoredChosenLayers() : {};
	let chosenBenchRow: boolean | undefined = browser ? readStoredChosenBenchRow() : undefined;

	/** Everything but the effective layers and bench row, which are derived;
	 *  what was toggled travels as `timelineLayers` and `benchRow`. */
	function persist(next: SiteSettings) {
		if (browser) {
			const { showAuraLane: _a, showTimelineBuffs: _b, showBenchRow: _c, ...rest } = next;
			safeSetItem(
				SITE_SETTINGS_KEY,
				JSON.stringify({
					...rest,
					timelineLayers: chosenLayers,
					...(chosenBenchRow === undefined ? {} : { benchRow: chosenBenchRow })
				})
			);
		}
		return next;
	}

	return {
		subscribe: store.subscribe,
		setUseNewOutfits(value: boolean) {
			store.update((prev) => persist({ ...prev, useNewOutfits: value }));
		},
		/** A one-time notice has done its job: it is not shown again. */
		markSeen(key: 'seenGuestNotice' | 'seenLinksNotice') {
			store.update((prev) => persist({ ...prev, [key]: true }));
		},
		/** A New tag was clicked: its cycle is announced, and stays so. */
		markCycleSeen(kind: 'abyss' | 'stygian' | 'theater', cycle: string) {
			store.update((prev) =>
				prev.seenCycles[kind] === cycle
					? prev
					: persist({ ...prev, seenCycles: { ...prev.seenCycles, [kind]: cycle } })
			);
		},
		/** Settings' Show again: every one-time notice may show once more. */
		resetSeen() {
			store.update((prev) => persist({ ...prev, seenGuestNotice: false, seenLinksNotice: false }));
		},

		setShowCoverageStrips(value: boolean) {
			store.update((prev) => persist({ ...prev, showCoverageStrips: value }));
		},
		setShowNotationKeys(value: boolean) {
			store.update((prev) => persist({ ...prev, showNotationKeys: value }));
		},
		setPickerSort(value: 'newest' | 'az' | 'owned') {
			store.update((prev) => persist({ ...prev, pickerSort: value }));
		},
		/** Hide or show the language button on `locale`'s pages. */
		setLangButtonHidden(locale: Locale, hidden: boolean) {
			store.update((prev) => {
				const rest = prev.hideLangButtonIn.filter((l) => l !== locale);
				return persist({ ...prev, hideLangButtonIn: hidden ? [...rest, locale] : rest });
			});
		},
		setTravelerVariant(value: 'aether' | 'lumine') {
			store.update((prev) => persist({ ...prev, travelerVariant: value }));
		},
		setSwapPing(value: number) {
			store.update((prev) => persist({ ...prev, swapPing: value }));
		},
		/** One setter for the hand and the two values — the same kind of
		 *  preference, written from two surfaces (band B and Settings). */
		setHumanTiming(next: Partial<Pick<SiteSettings, keyof typeof HUMAN_TIMING_DEFAULTS>>) {
			store.update((prev) => persist({ ...prev, ...next }));
		},
		/** One setter for both timeline layers — they are the same KIND of
		 *  preference, written from band B's two plates. Records them as CHOSEN. */
		setTimelineLayers(next: ChosenLayers) {
			chosenLayers = { ...chosenLayers, ...next };
			store.update((prev) => persist({ ...prev, ...next }));
		},
		/** Band B's Bench plate. Records the choice as CHOSEN. */
		setShowBenchRow(value: boolean) {
			chosenBenchRow = value;
			store.update((prev) => persist({ ...prev, showBenchRow: value }));
		},
		/** One setter for the plate and its two settings — the same kind of
		 *  preference, written from two surfaces (band B and the modal). */
		setPlaybackSound(next: Partial<Pick<SiteSettings, keyof typeof PLAYBACK_SOUND_DEFAULTS>>) {
			store.update((prev) => persist({ ...prev, ...next }));
		}
	};
}

export const siteSettings = createSiteSettingsStore();
