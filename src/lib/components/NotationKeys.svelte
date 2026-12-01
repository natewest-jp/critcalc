<script lang="ts">
	/**
	 * NotationKeys — the planner's key row (design: docs/design/planner-key-row.md).
	 *
	 * A row of buttons that types notation, for someone who would rather tap a
	 * rotation than type it: the four seats (switch to), the attacks, that
	 * character's skill and burst, a wait, a repeat, and ◀ ▶ ⌫. Every edit is
	 * worked out by `notationKeys` from the text and the caret, and lands as
	 * one undoable edit.
	 *
	 * ⚓ Nate 2026-11-30: ONE row for the desk and the phone. On the desk the
	 * groups hold their places and a key that does not apply here dims; in the
	 * phone's dock (`compact`) it is left out, since the row scrolls sideways
	 * and every key it shows costs a swipe.
	 *
	 * ⚠️ A key fires on LIFT, not on `click`: its pointerdown is cancelled so a
	 * press never takes focus from the editor (the phone's keyboard stays up,
	 * the desk's caret stays put), and in WebKit's touch path that swallowed
	 * the click as well (measured, the mobile round). The tap rule is the
	 * dock's: lifted within TAP_SLOP, so swiping the row sideways never types.
	 * `click` stays for KEYBOARD activation only (`detail === 0`).
	 *
	 * ⚓ Nate 2026-11-30: an EMPTY seat is a + key that opens a character
	 * picker on the spot, so a blank planner needs no typing either. A pick
	 * seats the character RESTING (`onSeat`, the bench's own write) and types
	 * nothing: someone choosing a team first would otherwise get a string of
	 * empty turns. Their seat key then starts their turn.
	 */
	import { onMount, tick } from 'svelte';
	import SidePortrait from './SidePortrait.svelte';
	import { sideLayout } from '$lib/sidePortrait';
	import { m } from '$lib/paraglide/messages';
	import Mark from './Mark.svelte';
	import type { NotationEditor } from '$lib/utils/notationEditor';
	import {
		adjustRepeat,
		adjustWait,
		backspace,
		DEFAULT_CHAIN,
		keyContext,
		leaveGroup,
		pressNormal,
		pressRepeat,
		stepCaret,
		switchTo,
		typeAction,
		WAIT_FIRST,
		REPEAT_FIRST,
		groupAt,
		type KeyEdit
	} from '$lib/utils/notationKeys';
	import { notationSegments } from '$lib/utils/notationEdit';
	import {
		characterKey,
		getAllCharacterIndex,
		getCharacterIndexEntry,
		getIndexEntryByDisplayName
	} from '$lib/data/characterLookup';
	import { getLoadedCharacter } from '$lib/data/characterData';
	import { characterName } from '$lib/i18n/gameNames';
	import { ownership, siteSettings } from '$lib/stores';
	import { newestFirst } from '$lib/utils/release';
	import type { CharacterIndexEntry } from '$lib/types/character';
	import { rotationTwin } from '$lib/travelerTwin.svelte';

	let {
		notation,
		cursor,
		seats,
		editor,
		compact = false,
		onSeat,
		editWidth = 0
	}: {
		notation: string;
		/** The editor's caret, as `onCursor` reports it. */
		cursor: number;
		/** The bench's four seats, by character id. */
		seats: readonly (string | null)[];
		editor: NotationEditor | null;
		/** The phone's dock: keys that do not apply are left out, not dimmed. */
		compact?: boolean;
		/** Seat `id` resting in seat `index` (an empty seat's picker). */
		onSeat?: (index: number, id: string) => void;
		/** The desk: the width of the box's Undo/Redo/Clear block, which ◀ ▶ ⌫
		 *  split in thirds above it. 0 leaves them their own size. */
		editWidth?: number;
	} = $props();

	/** px a finger may travel and still count as a tap (the dock's rule). */
	const TAP_SLOP = 10;
	/** ⚓ Nate: `tE` and `pE` are KQM's other spellings of a plain `E`, so the
	 *  row offers the one spelling. */
	const ALIASES = ['tE', 'pE'];

	// Whether the box has focus. Before it ever had one, its caret rests at 0,
	// and a key there would type in front of the whole rotation: the row reads
	// the end instead.
	let focused = $state(false);
	onMount(() => {
		const sync = () => queueMicrotask(() => (focused = editor?.hasFocus() ?? false));
		document.addEventListener('focusin', sync);
		document.addEventListener('focusout', sync);
		return () => {
			document.removeEventListener('focusin', sync);
			document.removeEventListener('focusout', sync);
		};
	});
	const restsAtStart = (from: number, to: number) => !focused && from === 0 && to === 0;
	let pos = $derived(
		restsAtStart(cursor, cursor) ? notation.length : Math.min(cursor, notation.length)
	);
	let ctx = $derived(keyContext(notation, pos));

	type Seat = { index: number; id: string | null; name: string; label: string };
	let seatKeys = $derived.by((): Seat[] => {
		const segments = notationSegments(notation);
		return seats.map((id, index) => {
			if (!id) return { index, id: null, name: '', label: '' };
			// The name the notation already spells for them (a Traveler's twin),
			// else the index's.
			const seg = segments.find((s) => s.charId === id);
			const name = seg
				? notation.slice(seg.nameFrom, seg.nameTo)
				: (getCharacterIndexEntry(id)?.displayName ?? id);
			return { index, id, name, label: characterName(id) };
		});
	});
	/** ⚓ Nate 2026-12-01: ONE + key, after the filled seats, for the first
	 *  empty seat: a second blank face told nothing the first did not. */
	let addKey = $derived(seatKeys.find((s) => !s.id) ?? null);

	// ── The face on a seat key: the bench's own portrait, its disc filling the
	// key's height. The hair rises over the key's top (⚓ Nate: let it), so the
	// portrait is pulled up by its overhang and the key keeps its height.
	/** 🎛️ The disc's diameter, px: the key's height less its 3px inset. ⚠ The
	 *  key's height is `--nk-key-h` (the desk's on RotationTimeline's
	 *  `.rp-composer-body`, the dock's on `.nk--compact` below): change one,
	 *  change this. */
	const FACE_D = { desk: 34, dock: 38 };
	let faceD = $derived(compact ? FACE_D.dock : FACE_D.desk);
	let faceOver = $derived(sideLayout(faceD).overhang);

	// ── THE PICKER ──────────────────────────────────────────────────────────
	/** 🎛️ A tile's disc in the picker, px. */
	const TILE_D = 40;
	let pickFor = $state<number | null>(null);
	let query = $state('');
	let searchEl = $state<HTMLInputElement | null>(null);
	let pickerEl = $state<HTMLElement | null>(null);
	/** One Traveler a team: any seated variant takes them all off the list. */
	let taken = $derived(new Set(seats.filter((id): id is string => !!id).map(characterKey)));
	// ⚓ Nate 2026-11-30: ONE order at a time, chosen below the search, and
	// remembered: Newest (the Coverage page's rule), A–Z, or Owned (your
	// roster's owned characters only, newest first). Until one is chosen:
	// Owned when the roster marks anyone owned, else Newest. Blank, the
	// planner's stand-in, comes last in every order.
	type Sort = 'newest' | 'az' | 'owned';
	const SORTS: Sort[] = ['newest', 'az', 'owned'];
	const sortLabel = (s: Sort) =>
		s === 'newest'
			? m.planner_key_sort_newest()
			: s === 'az'
				? m.planner_key_sort_az()
				: m.planner_key_sort_owned();
	let ownsAny = $derived(Object.values($ownership).some((v) => v === 'owned'));
	let sort = $derived<Sort>($siteSettings.pickerSort ?? (ownsAny ? 'owned' : 'newest'));
	let candidates = $derived.by(() => {
		const q = query.trim().toLowerCase();
		const hit = (id: string, names: string[]) =>
			!q || [...names, characterName(id)].some((n) => n.toLowerCase().includes(q));
		const order =
			sort === 'az'
				? (a: CharacterIndexEntry, b: CharacterIndexEntry) =>
						characterName(a.id).localeCompare(characterName(b.id))
				: newestFirst;
		const last = (e: CharacterIndexEntry) => Number(e.id === 'blank');
		return getAllCharacterIndex()
			.filter(
				(e) =>
					!taken.has(characterKey(e.id)) &&
					(sort !== 'owned' || $ownership[e.id] === 'owned') &&
					hit(e.id, [e.name, e.displayName])
			)
			.sort((a, b) => last(a) - last(b) || order(a, b));
	});
	async function openPicker(index: number) {
		if (pickFor === index) {
			pickFor = null;
			return;
		}
		pickFor = index;
		query = '';
		// The desk's search takes the keys; a phone's would raise its keyboard
		// over the faces, which are the point.
		await tick();
		if (!compact) searchEl?.focus();
	}
	function pick(id: string) {
		const index = pickFor;
		pickFor = null;
		if (index !== null) onSeat?.(index, id);
	}
	// A press anywhere else closes it.
	$effect(() => {
		if (pickFor === null) return;
		const away = (e: PointerEvent) => {
			const t = e.target;
			if (t instanceof Element && !pickerEl?.contains(t) && !t.closest('.nk-add')) pickFor = null;
		};
		document.addEventListener('pointerdown', away, true);
		return () => document.removeEventListener('pointerdown', away, true);
	});

	let currentId = $derived(
		ctx.name || ctx.nextName ? getIndexEntryByDisplayName(ctx.name ?? ctx.nextName ?? '')?.id : null
	);

	let entry = $derived(ctx.name ? getIndexEntryByDisplayName(ctx.name) : null);
	let inTurn = $derived(!!ctx.name);
	let casts = $derived(
		entry?.casts?.length ? entry.casts.filter((c) => !ALIASES.includes(c)) : ['E', 'Q']
	);
	/** ⚓ Nate 2026-12-01: E and Q are the game's own keybinds, read alike in
	 *  every language, so they keep the letter alone. A hold (`hE`, `h1E`)
	 *  says so in words, its token beneath. */
	const castWord = (t: string) => (/^h\d?E$/.test(t) ? m.planner_key_hold_e() : null);
	/** The attacks after N, each with its word (a getter: a message read at
	 *  module load would freeze one locale for the whole prerender). */
	let attacks = $derived([
		{ token: 'C', word: () => m.planner_key_charged() },
		...(entry?.plunge ? [{ token: 'P', word: () => m.planner_key_plunge() }] : []),
		{ token: 'D', word: () => m.planner_key_dash() }
	]);
	let element = $derived(entry?.element ?? null);
	let chain = $derived.by(() => {
		const data = entry ? getLoadedCharacter(entry.id) : null;
		const lengths = (data?.abilities ?? [])
			.filter((a) => a.abilityType === 'normal')
			.map((a) => ('hits' in a ? a.hits.length : 0));
		return lengths.length ? Math.max(...lengths) : DEFAULT_CHAIN;
	});

	/** Run a key against the text and the box's selection. */
	function run(make: (doc: string, from: number, to: number) => KeyEdit | null) {
		if (!editor) return;
		let { from, to } = editor.selection();
		if (restsAtStart(from, to)) from = to = notation.length;
		const edit = make(notation, from, to);
		if (edit) editor.applyKey(edit);
	}
	const moveTo = (caret: number) => editor?.applyKey({ from: caret, to: caret, insert: '', caret });

	// The tap rule (see the header).
	let down: { id: number; x: number; y: number } | null = null;
	function tap(act: () => void) {
		return {
			onpointerdown(e: PointerEvent) {
				e.preventDefault();
				down = { id: e.pointerId, x: e.clientX, y: e.clientY };
			},
			onpointerup(e: PointerEvent) {
				const d = down;
				down = null;
				if (!d || d.id !== e.pointerId) return;
				if (Math.hypot(e.clientX - d.x, e.clientY - d.y) <= TAP_SLOP) act();
			},
			onpointercancel() {
				down = null;
			},
			onclick(e: MouseEvent) {
				if (e.detail === 0) act();
			}
		};
	}

	const canWaitLess = $derived(!!adjustWait(notation, pos, -1));
	const canWaitMore = $derived(!!adjustWait(notation, pos, 1));
	const canRepeatLess = $derived(!!adjustRepeat(notation, pos, -1));
	const canRepeatMore = $derived(!!adjustRepeat(notation, pos, 1));
	/** The group the caret sits just after: the Repeat key shows its count. */
	const afterGroup = $derived(ctx.group ? null : groupAt(notation, pos));
	const canBack = $derived(pos > 0);
	const canForward = $derived(pos < notation.length);
	const canDelete = $derived(!!backspace(notation, pos, pos));
	/** Show a key: always on the desk (dimmed when idle), only when live in the dock. */
	const shown = (live: boolean) => live || !compact;
</script>

<!-- A two-line key's face: the word in the page's language over the token. -->
{#snippet face(word: string, token: string)}
	<span class="nk-word">{word}</span><span class="nk-tok">{token}</span>
{/snippet}

<div class="nk-wrap" class:nk-wrap--compact={compact}>
	<div
		class="rp-dock-keys nk"
		class:nk--compact={compact}
		role="toolbar"
		aria-label={m.planner_notation_keys()}
	>
		<div class="nk-group">
			{#each seatKeys as seat (seat.index)}
				{@const current = !!seat.id && seat.id === currentId}
				{#if seat.id && shown(!current)}
					<button
						class="btn btn--sm rp-dock-key nk-seat"
						class:is-active={current}
						type="button"
						disabled={current}
						aria-label={m.planner_key_switch_to({ name: seat.label })}
						title={m.planner_key_switch_to({ name: seat.label })}
						{...tap(() => run((d, f) => switchTo(d, f, seat.name)))}
					>
						<span class="nk-face" style:margin-top="-{faceOver}px">
							<SidePortrait id={seat.id} size={faceD} fadeRight={2} twin={$rotationTwin} />
						</span>
						<span class="nk-seat-name">{seat.label}</span>
					</button>
				{/if}
			{/each}
			{#if addKey}
				{@const seat = addKey}
				<button
					class="btn btn--sm rp-dock-key nk-seat nk-add"
					class:is-active={pickFor === seat.index}
					type="button"
					aria-label={m.bench_choose_a_character_for_this_slot()}
					title={m.bench_choose_a_character_for_this_slot()}
					aria-expanded={pickFor === seat.index}
					{...tap(() => openPicker(seat.index))}
				>
					<!-- The bench's empty seat: the game's blank portrait, a + where
					     the name goes (⚓ Nate 2026-11-30). -->
					<span class="nk-face" style:margin-top="-{faceOver}px">
						<SidePortrait id={null} size={faceD} />
					</span>
					<span class="nk-seat-name nk-add-mark"><Mark name="plus" /></span>
				</button>
			{/if}
		</div>

		{#if shown(inTurn)}
			<!-- ⚓ Nate 2026-12-01: an attack key says what it is in the page's
			     language, with the token it types small beneath, so it also
			     teaches the notation. -->
			<div class="nk-group">
				<button
					class="btn btn--sm rp-dock-key nk-two"
					type="button"
					disabled={!inTurn}
					{...tap(() => run((d, f) => pressNormal(d, f, chain)))}
				>
					{@render face(
						m.planner_key_normal(),
						`N${ctx.normal ? (ctx.normal + 1 > chain ? 1 : ctx.normal + 1) : 1}`
					)}
				</button>
				<!-- ⚓ Nate 2026-11-30: P only for a kit with a measured plunge, as
				     the skill keys follow the kit (it sat dimmed nearly always). -->
				{#each attacks as a (a.token)}
					<button
						class="btn btn--sm rp-dock-key nk-two"
						type="button"
						disabled={!inTurn}
						{...tap(() => run((d, f) => typeAction(d, f, a.token)))}
					>
						{@render face(a.word(), a.token)}
					</button>
				{/each}
			</div>
			<!-- The skill and burst wear the turn's element as a wash (⚓ Nate
			     2026-12-01), as the box's own skill and burst tokens do. -->
			<div class="nk-group" style:--nk-el={element ? `var(--el-${element}-main)` : undefined}>
				{#each casts as t (t)}
					{@const word = castWord(t)}
					<button
						class="btn btn--sm rp-dock-key nk-cast"
						class:nk-two={!!word}
						type="button"
						disabled={!inTurn}
						{...tap(() => run((d, f) => typeAction(d, f, t)))}
					>
						{#if word}{@render face(word, t)}{:else}{t}{/if}
					</button>
				{/each}
			</div>
			<!-- ── Wait and repeat: ONE control each, its − and + inside its ends
			     (⚓ Nate 2026-12-01). The key types the token; it shows the one at
			     the caret, which − and + step. -->
			<div class="nk-group">
				<div class="nk-stepper">
					{#if shown(canWaitLess)}
						<button
							class="btn btn--sm rp-dock-key nk-step"
							type="button"
							disabled={!canWaitLess}
							aria-label={m.planner_key_shorter_wait()}
							title={m.planner_key_shorter_wait()}
							{...tap(() => run((d, f) => adjustWait(d, f, -1)))}><Mark name="minus" /></button
						>
					{/if}
					<button
						class="btn btn--sm rp-dock-key nk-two nk-mid"
						type="button"
						disabled={!inTurn}
						{...tap(() => run((d, f) => typeAction(d, f, WAIT_FIRST)))}
					>
						{@render face(
							m.planner_key_wait(),
							ctx.wait ? (ctx.wait.seconds ? `~${ctx.wait.seconds}s` : '~?s') : WAIT_FIRST
						)}
					</button>
					{#if shown(canWaitMore)}
						<button
							class="btn btn--sm rp-dock-key nk-step"
							type="button"
							disabled={!canWaitMore}
							aria-label={m.planner_key_longer_wait()}
							title={m.planner_key_longer_wait()}
							{...tap(() => run((d, f) => adjustWait(d, f, 1)))}><Mark name="plus" /></button
						>
					{/if}
				</div>
				<div class="nk-stepper">
					{#if shown(canRepeatLess)}
						<button
							class="btn btn--sm rp-dock-key nk-step"
							type="button"
							disabled={!canRepeatLess}
							aria-label={m.planner_key_fewer_repeats()}
							title={m.planner_key_fewer_repeats()}
							{...tap(() => run((d, f) => adjustRepeat(d, f, -1)))}><Mark name="minus" /></button
						>
					{/if}
					{#if ctx.group}
						<button
							class="btn btn--sm rp-dock-key nk-two nk-mid"
							type="button"
							title={m.planner_key_done_title()}
							{...tap(() => run((d, f) => leaveGroup(d, f)))}
						>
							{@render face(m.planner_key_done(), `×${ctx.group.count}`)}
						</button>
					{:else}
						<button
							class="btn btn--sm rp-dock-key nk-two nk-mid"
							type="button"
							disabled={!inTurn}
							title={m.planner_key_repeat_title()}
							{...tap(() => run((d, f, t) => pressRepeat(d, f, t)))}
						>
							{@render face(m.planner_key_repeat(), `×${afterGroup?.count ?? REPEAT_FIRST}`)}
						</button>
					{/if}
					{#if shown(canRepeatMore)}
						<button
							class="btn btn--sm rp-dock-key nk-step"
							type="button"
							disabled={!canRepeatMore}
							aria-label={m.planner_key_more_repeats()}
							title={m.planner_key_more_repeats()}
							{...tap(() => run((d, f) => adjustRepeat(d, f, 1)))}><Mark name="plus" /></button
						>
					{/if}
				</div>
			</div>
		{/if}

		<div
			class="nk-group nk-group--edit"
			class:nk-group--thirds={!compact && editWidth > 0}
			style:width={!compact && editWidth > 0 ? `${editWidth}px` : undefined}
		>
			<button
				class="btn btn--sm rp-dock-key nk-step"
				type="button"
				disabled={!canBack}
				aria-label={m.planner_key_back()}
				title={m.planner_key_back()}
				{...tap(() => moveTo(stepCaret(notation, pos, -1)))}><Mark name="caretBack" /></button
			>
			<button
				class="btn btn--sm rp-dock-key nk-step"
				type="button"
				disabled={!canForward}
				aria-label={m.planner_key_forward()}
				title={m.planner_key_forward()}
				{...tap(() => moveTo(stepCaret(notation, pos, 1)))}><Mark name="caretForward" /></button
			>
			<button
				class="btn btn--sm rp-dock-key nk-step"
				type="button"
				disabled={!canDelete}
				aria-label={m.planner_key_delete()}
				title={m.planner_key_delete()}
				{...tap(() => run((d, f, t) => backspace(d, f, t)))}><Mark name="backspace" /></button
			>
		</div>
	</div>
	{#if pickFor !== null}
		<div
			class="nk-picker ctx-dark"
			role="dialog"
			aria-label={m.bench_choose_a_character_for_this_slot()}
			bind:this={pickerEl}
		>
			<input
				class="field nk-search"
				type="search"
				placeholder={m.planner_key_search_characters()}
				aria-label={m.planner_key_search_characters()}
				bind:this={searchEl}
				bind:value={query}
				onkeydown={(e) => {
					if (e.key === 'Escape') pickFor = null;
					else if (e.key === 'Enter' && candidates[0]) pick(candidates[0].id);
				}}
			/>
			<div class="segment nk-sort" role="radiogroup" aria-label={m.coverage_sort()}>
				{#each SORTS as value (value)}
					<button
						type="button"
						class="btn"
						class:is-active={sort === value}
						role="radio"
						aria-checked={sort === value}
						{...tap(() => siteSettings.setPickerSort(value))}>{sortLabel(value)}</button
					>
				{/each}
			</div>
			{#if candidates.length}
				<div class="nk-tiles">
					{#each candidates as c (c.id)}
						<button class="nk-tile" type="button" {...tap(() => pick(c.id))}>
							<SidePortrait id={c.id} size={TILE_D} twin={$rotationTwin} />
							<span class="nk-tile-name">{characterName(c.id)}</span>
						</button>
					{/each}
				</div>
			{:else}
				<p class="nk-none">
					{sort === 'owned' && !ownsAny ? m.planner_key_no_owned() : m.planner_key_no_match()}
				</p>
			{/if}
		</div>
	{/if}
</div>

<style>
	.nk-wrap {
		position: relative;
		min-width: 0;
	}
	.nk-wrap--compact {
		flex: 1 0 100%;
	}
	/* 🎛️ The row's knob: the gap between groups. A key's height is
	   `--nk-key-h`, set on the desk by RotationTimeline's `.rp-composer-body`
	   (the box and the pad below share it) and on the dock below. */
	.nk {
		--nk-group-gap: 14px;
		display: flex;
		align-items: center;
		gap: var(--nk-group-gap);
		flex-wrap: wrap;
		row-gap: 6px;
	}
	/* The dock's row scrolls sideways rather than wraps (its height must not
	   move under the thumb), at the phone's taller key. */
	.nk--compact {
		--nk-key-h: 44px;
		--nk-group-gap: 10px;
		flex-wrap: nowrap;
		overflow-x: auto;
		/* A scroller clips all four edges, so the faces' hair needs room inside
		   it: taken as padding, given back as margin (the same place). */
		padding-top: 12px;
		margin-top: -12px;
		scrollbar-width: none;
	}
	.nk--compact::-webkit-scrollbar {
		display: none;
	}
	.nk-group {
		display: flex;
		align-items: center;
		gap: 4px;
		flex: none;
	}
	.nk--compact .nk-group {
		gap: 6px;
	}
	/* The edit keys stand at the row's far end on the desk. */
	.nk:not(.nk--compact) .nk-group--edit {
		margin-left: auto;
	}
	/* Over the box's Undo/Redo/Clear: their width in thirds, at their own 2px
	   gap, so the two tiers read as one pad. */
	.nk-group--thirds {
		display: grid;
		grid-template-columns: repeat(3, 1fr);
		gap: 2px;
	}
	.nk-group--thirds .rp-dock-key {
		width: 100%;
	}
	.rp-dock-key {
		flex: none;
		min-width: var(--nk-key-h, 40px);
		height: var(--nk-key-h, 40px);
		justify-content: center;
		font-family: var(--font-mono);
		font-size: 15px;
		/* ⚠ CASE IS NOTATION: .btn uppercases its label, and `sQ` is not `SQ`.
		   The key shows exactly what it types. */
		text-transform: none;
		letter-spacing: 0;
	}
	/* Disabled dims the INK, not the plate, as the history pair does. */
	.rp-dock-key:disabled {
		opacity: 1;
		color: color-mix(in srgb, var(--text) 35%, transparent);
	}
	/* ── A two-line key: the word over the token it types. 🎛️ The token's
	   size and how far its ink falls back from the word's. */
	.nk-two {
		--nk-tok-size: 11px;
		--nk-tok-ink: 60%;
		flex-direction: column;
		gap: 3px;
		padding-inline: 0.6rem;
		line-height: 1;
	}
	.nk-word {
		font-family: var(--font-body);
		font-size: var(--fs-sm);
		font-weight: var(--fw-semibold);
	}
	.nk-tok {
		font-family: var(--font-mono);
		font-size: var(--nk-tok-size);
		font-weight: var(--fw-normal);
		color: color-mix(in srgb, currentColor var(--nk-tok-ink), transparent);
	}
	/* ── The skill and burst: the turn's element as a wash over the plate
	   (a gradient layer, so the face itself is never mixed twice).
	   🎛️ The wash's strength. */
	.nk-cast:not(:disabled) {
		--nk-wash: color-mix(in srgb, var(--nk-el, transparent) 24%, transparent);
		background-image: linear-gradient(var(--nk-wash), var(--nk-wash));
		color: var(--text);
	}
	.nk-seat {
		gap: 6px;
		padding-left: 3px;
		font-family: var(--font-body);
		font-size: var(--fs-md);
	}
	/* 🎛️ tune(nate) 2026-11-30: the portrait's ring at a key's size, 1px (the
	   bench's 2px reads heavy this small). The picker's tiles keep the 2px. */
	.nk-face {
		--spt-ring-width: 1px;
		display: block;
		flex: none;
	}
	.nk-add-mark {
		display: inline-flex;
		padding-right: 2px;
	}
	.nk-seat-name {
		max-width: 9em;
		overflow: hidden;
		text-overflow: ellipsis;
		white-space: nowrap;
	}
	/* The turn's own character, and the seat whose picker is open: the
	   toolbar's "on" (`.btn.is-active`, gold at 20% into the slate face; ⚓ Nate
	   2026-11-30, in place of a gold ring). Lit, not dimmed, though the
	   current seat is not pressable. */
	.rp-dock-key.is-active:disabled {
		background: color-mix(in srgb, var(--accent) 20%, var(--btn-face));
		color: var(--ink-active);
	}
	/* ── A stepper: ONE plate, its − and + narrow ends of it with no rule
	   between (⚓ Nate 2026-12-01). The plate is the group's; each part lights
	   on its own hover. */
	.nk-stepper {
		display: flex;
		border-radius: var(--r-sm);
		background: var(--btn-face);
		overflow: hidden;
	}
	.nk-stepper > .btn {
		border-radius: 0;
		background: transparent;
	}
	.nk-stepper > .btn:hover:not(:disabled) {
		background: var(--btn-face-hover);
	}
	/* The plate clips, so the focus ring draws inside it. */
	.nk-stepper > .btn:focus-visible {
		outline-offset: -2px;
	}
	/* 🎛️ The width of a stepper's − and +. */
	.nk-stepper > .nk-step {
		min-width: 24px;
		width: 24px;
	}
	/* The key between a − and a +: wide enough that its token changing
	   (~0.5s, ~1.5s) does not move its neighbours. */
	.nk-mid {
		min-width: 4.5em;
	}
	.nk-step {
		min-width: var(--nk-key-h, 40px);
		padding-inline: 0;
	}

	/* The picker: an object over the chart, opening UP from the row (the row
	   sits at the screen's foot). */
	.nk-picker {
		position: absolute;
		bottom: calc(100% + 8px);
		left: 0;
		z-index: 2;
		width: min(30rem, 100%);
		box-sizing: border-box;
		padding: 8px;
		border-radius: var(--r-md);
		background: var(--surface);
		box-shadow:
			inset 0 0 0 1px var(--border),
			0 8px 24px rgb(0 0 0 / 0.45);
	}
	.nk-wrap--compact .nk-picker {
		width: 100%;
	}
	.nk-search {
		width: 100%;
		box-sizing: border-box;
		margin-bottom: 6px;
	}
	.nk-sort {
		display: flex;
		margin-bottom: 4px;
	}
	.nk-sort > .btn {
		flex: 1;
		justify-content: center;
	}
	/* 🎛️ How much of the list shows before it scrolls. */
	.nk-tiles {
		display: grid;
		grid-template-columns: repeat(auto-fill, minmax(64px, 1fr));
		gap: 4px;
		max-height: min(18rem, 40svh);
		overflow-y: auto;
		/* Room inside the scroller for the first row's hair. */
		padding-top: 14px;
	}
	.nk-tile {
		display: flex;
		flex-direction: column;
		align-items: center;
		gap: 3px;
		padding: 4px 2px;
		border: 0;
		border-radius: var(--r-sm);
		background: none;
		color: var(--text);
		cursor: pointer;
		transition: background-color var(--t-snap);
	}
	@media (hover: hover) {
		.nk-tile:hover {
			background: var(--fill-rest);
		}
	}
	.nk-tile:focus-visible {
		outline: 2px solid var(--sel-ring);
	}
	.nk-tile-name {
		max-width: 100%;
		overflow: hidden;
		text-overflow: ellipsis;
		white-space: nowrap;
		font-size: var(--fs-sm);
	}
	.nk-none {
		margin: 4px 2px;
		font-size: var(--fs-md);
		color: var(--muted);
	}
</style>
