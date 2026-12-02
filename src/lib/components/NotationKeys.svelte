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
	 * ⚓ Nate 2026-11-30: ONE set of keys for the desk and the phone, laid out
	 * by `layout`. On the desk the groups hold their places and a key that
	 * does not apply here dims; the row drops its seats' names, then breaks
	 * into two lines, as it runs out of width (`fit`). On the phone the open
	 * dock is a pad in the system keyboard's place (⚓ Nate 2026-12-01), and
	 * over the system keyboard it is one sideways-scrolling strip with the
	 * keys that do not apply left out, since every key it shows costs a swipe.
	 *
	 * ⚠️ A key fires on LIFT, not on `click`, so a press never takes focus
	 * from the editor: `$lib/utils/tapKeys` says why.
	 *
	 * ⚓ Nate 2026-11-30: an EMPTY seat is a + key that opens a character
	 * picker on the spot (`CharacterPicker`), so a blank planner needs no
	 * typing either. A pick
	 * seats the character RESTING (`onSeat`, the bench's own write) and types
	 * nothing: someone choosing a team first would otherwise get a string of
	 * empty turns. Their seat key then starts their turn.
	 */
	import { onMount, untrack } from 'svelte';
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
		stepWait,
		waitToken,
		REPEAT_FIRST,
		REPEAT_MAX,
		WAIT_MAX,
		WAIT_STEP,
		stepRepeat,
		groupAt,
		type KeyEdit
	} from '$lib/utils/notationKeys';
	import { notationSegments } from '$lib/utils/notationEdit';
	import { getCharacterIndexEntry, getIndexEntryByDisplayName } from '$lib/data/characterLookup';
	import { getLoadedCharacter } from '$lib/data/characterData';
	import { characterName } from '$lib/i18n/gameNames';
	import { rotationTwin } from '$lib/travelerTwin.svelte';
	import { tapRule } from '$lib/utils/tapKeys';
	import CharacterPicker from './CharacterPicker.svelte';

	let {
		notation,
		cursor,
		seats,
		editor,
		layout = 'desk',
		onSwitchInput,
		onSeat
	}: {
		notation: string;
		/** The editor's caret, as `onCursor` reports it. */
		cursor: number;
		/** The bench's four seats, by character id. */
		seats: readonly (string | null)[];
		editor: NotationEditor | null;
		/** Where the row stands. `desk`: a line over the box, keys that do not
		 *  apply dimmed in place. `pad`: the phone's dock in the system
		 *  keyboard's place, a row per kind, dimmed in place too, so a key never
		 *  moves under the thumb. `strip`: the dock's one sideways-scrolling row
		 *  over the system keyboard, keys that do not apply left out. */
		layout?: 'desk' | 'pad' | 'strip';
		/** The phone's switch between the pad and the system keyboard. */
		onSwitchInput?: () => void;
		/** Seat `id` resting in seat `index` (an empty seat's picker). */
		onSeat?: (index: number, id: string) => void;
	} = $props();

	let compact = $derived(layout !== 'desk');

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

	// ── THE PICKER (`CharacterPicker`) ───────────────────────────────────────
	let pickFor = $state<number | null>(null);
	const openPicker = (index: number) => (pickFor = pickFor === index ? null : index);
	function pick(id: string) {
		const index = pickFor;
		pickFor = null;
		if (index !== null) onSeat?.(index, id);
	}

	let currentId = $derived(
		ctx.name || ctx.nextName ? getIndexEntryByDisplayName(ctx.name ?? ctx.nextName ?? '')?.id : null
	);

	let entry = $derived(ctx.name ? getIndexEntryByDisplayName(ctx.name) : null);
	let inTurn = $derived(!!ctx.name);
	const castsOf = (e: { casts?: string[] } | null | undefined) =>
		e?.casts?.length ? e.casts.filter((c) => !ALIASES.includes(c)) : ['E', 'Q'];
	let casts = $derived(castsOf(entry));

	// ── THE ROW KEEPS THE BENCH'S SHAPE (⚓ Nate 2026-12-02). Kits differ in
	// length (a Hold E, a second burst, a plunge), and a row that followed the
	// turn would slide Repeat, Wait and ◀ ▶ ⌫ out from under the pointer as
	// the caret crossed a turn, and could flip the desk's `fit` with it. So
	// the row reserves room for the widest kit SEATED: its length, and so its
	// form, changes with the bench and the window, never with the caret.
	let benchKits = $derived(seats.flatMap((id) => (id ? [getCharacterIndexEntry(id)] : [])));
	/** Every other seated kit's skill and burst keys, laid out unseen under
	 *  the live ones so the group takes the widest one's width (the desk only:
	 *  the pad's keys share their row, the strip scrolls). */
	let castGhosts = $derived.by(() => {
		if (layout !== 'desk') return [];
		const live = casts.join(' ');
		const sets: string[][] = [];
		for (const e of benchKits) {
			const set = castsOf(e);
			const key = set.join(' ');
			if (key !== live && !sets.some((o) => o.join(' ') === key)) sets.push(set);
		}
		return sets;
	});
	/** P stands for the whole bench, dimmed for a turn whose kit has no plunge
	 *  (⚓ Nate 2026-11-30: no P at all when nobody seated plunges). The strip
	 *  leaves out a key that does not apply, so it follows the turn. */
	let benchPlunges = $derived(benchKits.some((e) => e?.plunge));
	/** ⚓ Nate 2026-12-01: E and Q are the game's own keybinds, read alike in
	 *  every language, so they keep the letter alone. A hold (`hE`, `h1E`)
	 *  says so in words, its token beneath. */
	const castWord = (t: string) => (/^h\d?E$/.test(t) ? m.planner_key_hold_e() : null);
	/** The attacks after N, each with its word (a getter: a message read at
	 *  module load would freeze one locale for the whole prerender). */
	let attacks = $derived([
		{ token: 'C', word: () => m.planner_key_charged(), live: true },
		...(entry?.plunge || (layout !== 'strip' && benchPlunges)
			? [{ token: 'P', word: () => m.planner_key_plunge(), live: !!entry?.plunge }]
			: []),
		{ token: 'D', word: () => m.planner_key_dash(), live: true }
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
	type Make = (doc: string, from: number, to: number) => KeyEdit | null;
	/** A key's edit against the text and the box's selection. */
	function edit(make: Make): KeyEdit | null {
		if (!editor) return null;
		let { from, to } = editor.selection();
		if (restsAtStart(from, to)) from = to = notation.length;
		return make(notation, from, to);
	}
	function run(make: Make) {
		const e = edit(make);
		if (e) editor?.applyKey(e);
	}

	// ── THE PREVIEW (⚓ Nate 2026-12-01): on the desk, a key under the pointer
	// shows in the box what it would type, ghosted, and what it would replace,
	// faded, so a key teaches before it is pressed. A press ends it; the
	// pointer must come back for the next. Asked again when the caret moves.
	let hovered = $state<Make | null>(null);
	/** Whether a preview is up. ⚠ Only a change is dispatched: an empty one
	 *  per keystroke would be a transaction in the middle of IME composition. */
	let previewing = false;
	$effect(() => {
		void [notation, cursor, focused];
		const e = hovered ? edit(hovered) : null;
		const show = e && (e.insert || e.to > e.from) ? e : null;
		if (!show && !previewing) return;
		previewing = !!show;
		untrack(() => editor?.preview(show));
	});
	/** A key that types: the tap rule, and the preview while it is pointed at. */
	function press(make: Make) {
		return {
			...tap(() => {
				hovered = null;
				run(make);
			}),
			onpointerenter(e: PointerEvent) {
				if (e.pointerType === 'mouse' && !compact) hovered = make;
			},
			onpointerleave() {
				hovered = null;
			}
		};
	}
	const moveTo = (caret: number) => editor?.applyKey({ from: caret, to: caret, insert: '', caret });

	const tap = tapRule();

	// ── THE WAIT'S TWO WAYS (⚓ Nate 2026-12-01). With the caret just after a
	// wait, − and + step that wait. Anywhere else they set the key's own
	// value, which the key then types: ~0.5s and + after, or + + + and ~2s at
	// once. Either way − and + stop only at a limit (`stepWait`).
	/** What the wait key types, set by − + while no wait is at the caret. */
	let waitDraft = $state(WAIT_FIRST);
	const canWaitLess = $derived(
		ctx.wait ? !!adjustWait(notation, pos, -1) : stepWait(waitDraft, -1) !== null
	);
	const canWaitMore = $derived(
		ctx.wait ? !!adjustWait(notation, pos, 1) : stepWait(waitDraft, 1) !== null
	);
	/** − or +: the wait at the caret (an edit, previewed), else the key's value. */
	function waitStep(dir: 1 | -1) {
		if (ctx.wait) return press((d, f) => adjustWait(d, f, dir));
		return tap(() => (waitDraft = stepWait(waitDraft, dir) ?? waitDraft));
	}
	// ── REPEAT'S TWO WAYS, the wait's (⚓ Nate 2026-12-01). With the caret in a
	// group or just after one, − and + step its count; anywhere else they set
	// the count the key opens a group with.
	/** The group the caret sits just after: the Repeat key shows its count. */
	const afterGroup = $derived(ctx.group ? null : groupAt(notation, pos));
	/** The count the Repeat key opens with, set by − + away from a group. */
	let repeatDraft = $state(REPEAT_FIRST);
	const atGroup = $derived(!!(ctx.group ?? afterGroup));
	const canRepeatLess = $derived(
		atGroup ? !!adjustRepeat(notation, pos, -1) : stepRepeat(repeatDraft, -1) !== null
	);
	const canRepeatMore = $derived(
		atGroup ? !!adjustRepeat(notation, pos, 1) : stepRepeat(repeatDraft, 1) !== null
	);
	/** − or +: the group at the caret (an edit, previewed), else the key's count. */
	function repeatStep(dir: 1 | -1) {
		if (atGroup) return press((d, f) => adjustRepeat(d, f, dir));
		return tap(() => (repeatDraft = stepRepeat(repeatDraft, dir) ?? repeatDraft));
	}
	const canBack = $derived(pos > 0);
	const canForward = $derived(pos < notation.length);
	const canDelete = $derived(!!backspace(notation, pos, pos));
	/** Show a key: always on the desk and the pad (dimmed when idle), only
	 *  when live in the strip. */
	const shown = (live: boolean) => live || layout !== 'strip';

	// ── THE DESK'S FIT (⚓ Nate 2026-12-01). The row is one line while it fits;
	// then its seats drop their names to faces; then it breaks into two lines
	// on purpose (seats and ◀ ▶ ⌫ over the actions) rather than wrapping
	// raggedly; and when the actions still overrun their line, Repeat and Wait
	// move up beside the seats (2026-12-02). In two lines the seats keep their
	// names while the top line has room for them.
	//
	// ⚠️ Every width is worked out for every form, whatever form is showing,
	// so a form never decides its own way out of itself: if the sums differ
	// by form, the two forms each pick the other and the row flips every
	// frame (a hidden name once left out its seat's end padding, and the row
	// flickered across a 20px band). A seat's end padding therefore lives on
	// its name, hidden or not. And a fuller form must clear by `FIT_HOLD`
	// to come back, since sub-pixel widths can still disagree by a hair (a
	// width rounded part by part once put the row a pixel apart from itself).
	/** 🎛️ px of slack the row keeps before it changes form, so a key whose
	 *  token grows by a character does not flip it back and forth. */
	const FIT_SLACK = 8;
	/** px a fuller form must clear by to replace the current one. */
	const FIT_HOLD = 1;
	let wrapEl = $state<HTMLElement | null>(null);
	let rowEl = $state<HTMLElement | null>(null);
	/** `one`: one line. `split`: seats and ◀ ▶ ⌫ over the actions. `lift`:
	 *  seats, Repeat, Wait and ◀ ▶ ⌫ over the attacks and the skill and burst. */
	let fit = $state<'one' | 'split' | 'lift'>('one');
	/** The seats as faces only, their names dropped. */
	let faces = $state(false);
	function measureFit() {
		const row = rowEl;
		const wrap = wrapEl;
		if (layout !== 'desk' || !row || !wrap) return;
		const gap = parseFloat(getComputedStyle(row).columnGap) || 0;
		const w = (kind: string) => {
			const el = row.querySelector<HTMLElement>(`.nk-group--${kind}`);
			return el ? el.getBoundingClientRect().width : 0;
		};
		// The names, at their own width even while hidden (absolute, not none).
		const names = [...row.querySelectorAll<HTMLElement>('.nk-seat:not(.nk-add) .nk-seat-name')];
		const seatGap = names.length
			? parseFloat(getComputedStyle(names[0].parentElement!).columnGap) || 0
			: 0;
		const nameRoom = names.reduce((t, n) => t + n.getBoundingClientRect().width + seatGap, 0);
		const seatsFaces = w('seats') - (faces ? 0 : nameRoom);
		const seatsNamed = seatsFaces + nameRoom;
		const [attacks, casts, steppers, edit] = ['attacks', 'casts', 'steppers', 'edit'].map(w);
		const room = wrap.clientWidth - FIT_SLACK;
		const line = (...parts: number[]) =>
			parts.reduce((t, p) => t + p, 0) + gap * (parts.length - 1);
		/** The first form that fits, names first; the last if none does. */
		const forms: ['one' | 'split' | 'lift', boolean, number[]][] = [
			['one', false, [line(seatsNamed, attacks, casts, steppers, edit)]],
			['one', true, [line(seatsFaces, attacks, casts, steppers, edit)]],
			['split', false, [line(seatsNamed, edit), line(attacks, casts, steppers)]],
			['split', true, [line(seatsFaces, edit), line(attacks, casts, steppers)]],
			['lift', false, [line(seatsNamed, steppers, edit), line(attacks, casts)]],
			['lift', true, [line(seatsFaces, steppers, edit), line(attacks, casts)]]
		];
		const now = forms.findIndex(([f, fc]) => f === fit && fc === faces);
		const [form, face] =
			forms.find(([, , lines], i) => lines.every((l) => l <= room - (i < now ? FIT_HOLD : 0))) ??
			forms[5];
		fit = form;
		faces = face;
	}
	let fitRaf = 0;
	const scheduleFit = () => {
		if (!fitRaf)
			fitRaf = requestAnimationFrame(() => {
				fitRaf = 0;
				measureFit();
			});
	};
	$effect(() => {
		const wrap = wrapEl;
		if (layout !== 'desk' || !wrap) return;
		const ro = new ResizeObserver(scheduleFit);
		ro.observe(wrap);
		void document.fonts?.ready.then(scheduleFit);
		return () => {
			ro.disconnect();
			cancelAnimationFrame(fitRaf);
			fitRaf = 0;
		};
	});
	// The keys change with the caret and the seats.
	$effect(() => {
		void [notation, pos, seats, casts, inTurn, ctx];
		scheduleFit();
	});
</script>

<!-- A two-line key's face: the word in the page's language over the token. -->
{#snippet face(word: string, token: string)}
	<span class="nk-word">{word}</span><span class="nk-tok">{token}</span>
{/snippet}
<!-- A stepper's key, as wide as its widest face (the other word, the longest
     token) laid out unseen beneath, so neither change moves its neighbours. -->
{#snippet fixedFace(word: string, token: string, wordAlt: string, tokenAlt: string)}
	<span class="nk-word nk-fix"
		><span>{word}</span><span class="nk-unseen" aria-hidden="true">{wordAlt}</span></span
	><span class="nk-tok nk-fix"
		><span>{token}</span><span class="nk-unseen" aria-hidden="true">{tokenAlt}</span></span
	>
{/snippet}

<!-- ── The groups, each a snippet, so the desk, the pad and the strip can lay
     the same keys out their own ways. -->
{#snippet seatGroup()}
	<div class="nk-group nk-group--seats">
		{#if layout === 'pad'}{@render inputSwitch()}{/if}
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
					{...press((d, f) => switchTo(d, f, seat.name))}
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
{/snippet}

{#snippet attackGroup()}
	<!-- ⚓ Nate 2026-12-01: an attack key says what it is in the page's
	     language, with the token it types small beneath, so it also teaches
	     the notation. -->
	<div class="nk-group nk-group--attacks">
		<button
			class="btn btn--sm rp-dock-key nk-two"
			type="button"
			disabled={!inTurn}
			{...press((d, f) => pressNormal(d, f, chain))}
		>
			{@render face(
				m.planner_key_normal(),
				`N${ctx.normal ? (ctx.normal + 1 > chain ? 1 : ctx.normal + 1) : 1}`
			)}
		</button>
		<!-- ⚓ Nate 2026-11-30: P only for a kit with a measured plunge, as the
		     skill keys follow the kit (it sat dimmed nearly always). -->
		{#each attacks as a (a.token)}
			<button
				class="btn btn--sm rp-dock-key nk-two"
				type="button"
				disabled={!inTurn || !a.live}
				{...press((d, f) => typeAction(d, f, a.token))}
			>
				{@render face(a.word(), a.token)}
			</button>
		{/each}
	</div>
{/snippet}

{#snippet castGroup()}
	<!-- The skill and burst wear the turn's element as a wash (⚓ Nate
	     2026-12-01), as the box's own skill and burst tokens do. -->
	<!-- On the desk the live keys stand over the other seated kits' keys,
	     laid out unseen, so the group is as wide as the widest kit and E and Q
	     (every kit's first two) never move. -->
	<div
		class="nk-group nk-group--casts"
		class:nk-stack={castGhosts.length > 0}
		style:--nk-el={element ? `var(--el-${element}-main)` : undefined}
	>
		<div class="nk-layer">
			{#each casts as t (t)}
				{@const word = castWord(t)}
				<button
					class="btn btn--sm rp-dock-key nk-cast"
					class:nk-two={!!word}
					type="button"
					disabled={!inTurn}
					{...press((d, f) => typeAction(d, f, t))}
				>
					{#if word}{@render face(word, t)}{:else}{t}{/if}
				</button>
			{/each}
		</div>
		{#each castGhosts as set (set.join(' '))}
			<div class="nk-layer nk-unseen" aria-hidden="true">
				{#each set as t (t)}
					{@const word = castWord(t)}
					<span class="btn btn--sm rp-dock-key nk-cast" class:nk-two={!!word}>
						{#if word}{@render face(word, t)}{:else}{t}{/if}
					</span>
				{/each}
			</div>
		{/each}
	</div>
{/snippet}

{#snippet stepperGroup()}
	<!-- ── Repeat and wait: ONE control each, its − and + inside its ends
	     (⚓ Nate 2026-12-01; Repeat first, beside the actions, as the one used
	     more). The key types its token; at a group or a wait it shows that one,
	     which − and + step, and elsewhere − and + set what the key will type. -->
	<div class="nk-group nk-group--steppers">
		<div class="nk-stepper">
			{#if shown(canRepeatLess)}
				<button
					class="btn btn--sm rp-dock-key nk-step"
					type="button"
					disabled={!canRepeatLess}
					aria-label={m.planner_key_fewer_repeats()}
					title={m.planner_key_fewer_repeats()}
					{...repeatStep(-1)}><Mark name="minus" /></button
				>
			{/if}
			{#if ctx.group}
				<button
					class="btn btn--sm rp-dock-key nk-two nk-mid"
					type="button"
					title={m.planner_key_done_title()}
					{...press((d, f) => leaveGroup(d, f))}
				>
					{@render fixedFace(
						m.planner_key_done(),
						`×${ctx.group.count}`,
						m.planner_key_repeat(),
						`×${REPEAT_MAX}`
					)}
				</button>
			{:else}
				<button
					class="btn btn--sm rp-dock-key nk-two nk-mid"
					type="button"
					disabled={!inTurn}
					title={m.planner_key_repeat_title()}
					{...press((d, f, t) => pressRepeat(d, f, t, repeatDraft))}
				>
					{@render fixedFace(
						m.planner_key_repeat(),
						`×${afterGroup?.count ?? repeatDraft}`,
						m.planner_key_done(),
						`×${REPEAT_MAX}`
					)}
				</button>
			{/if}
			{#if shown(canRepeatMore)}
				<button
					class="btn btn--sm rp-dock-key nk-step"
					type="button"
					disabled={!canRepeatMore}
					aria-label={m.planner_key_more_repeats()}
					title={m.planner_key_more_repeats()}
					{...repeatStep(1)}><Mark name="plus" /></button
				>
			{/if}
		</div>
		<div class="nk-stepper">
			{#if shown(canWaitLess)}
				<button
					class="btn btn--sm rp-dock-key nk-step"
					type="button"
					disabled={!canWaitLess}
					aria-label={m.planner_key_shorter_wait()}
					title={m.planner_key_shorter_wait()}
					{...waitStep(-1)}><Mark name="minus" /></button
				>
			{/if}
			<button
				class="btn btn--sm rp-dock-key nk-two nk-mid"
				type="button"
				disabled={!inTurn}
				{...press((d, f) => typeAction(d, f, waitToken(waitDraft)))}
			>
				{@render fixedFace(
					m.planner_key_wait(),
					ctx.wait
						? ctx.wait.seconds
							? waitToken(ctx.wait.seconds)
							: '~?s'
						: waitToken(waitDraft),
					'',
					waitToken(WAIT_MAX - WAIT_STEP)
				)}
			</button>
			{#if shown(canWaitMore)}
				<button
					class="btn btn--sm rp-dock-key nk-step"
					type="button"
					disabled={!canWaitMore}
					aria-label={m.planner_key_longer_wait()}
					title={m.planner_key_longer_wait()}
					{...waitStep(1)}><Mark name="plus" /></button
				>
			{/if}
		</div>
	</div>
{/snippet}

<!-- The phone's switch between the pad and the system keyboard: the pad
     offers the keyboard, the strip over the keyboard offers the pad. -->
{#snippet inputSwitch()}
	{#if onSwitchInput}
		{@const label = layout === 'pad' ? m.planner_key_show_keyboard() : m.planner_key_show_pad()}
		<button
			class="btn btn--sm rp-dock-key nk-step nk-switch"
			type="button"
			aria-label={label}
			title={label}
			{...tap(() => onSwitchInput?.())}
			><Mark name={layout === 'pad' ? 'keyboard' : 'keypad'} /></button
		>
	{/if}
{/snippet}

{#snippet editGroup()}
	<div class="nk-group nk-group--edit">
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
			{...press((d, f, t) => backspace(d, f, t))}><Mark name="backspace" /></button
		>
	</div>
{/snippet}

<div class="nk-wrap" class:nk-wrap--compact={compact} bind:this={wrapEl}>
	<div
		class="rp-dock-keys nk"
		class:nk--compact={compact}
		class:nk--pad={layout === 'pad'}
		class:nk--strip={layout === 'strip'}
		class:nk--faces={layout === 'desk' && faces}
		class:nk--split={layout === 'desk' && fit !== 'one'}
		data-fit={layout === 'desk' ? `${fit}${faces ? '-faces' : ''}` : undefined}
		role="toolbar"
		aria-label={m.planner_notation_keys()}
		bind:this={rowEl}
	>
		{#if layout === 'pad'}
			<!-- ── THE PAD (⚓ Nate 2026-12-01): the phone's keys in the
			     keyboard's place, a row per kind, every key on screen. -->
			{@render seatGroup()}
			{@render attackGroup()}
			{@render castGroup()}
			<!-- ⚓ Nate 2026-12-01 (on trial): Repeat and Wait share a row with
			     ◀ ▶ ⌫, and ⌨ leads the seats, a row shorter. -->
			<div class="nk-padrow">
				{@render stepperGroup()}
				{@render editGroup()}
			</div>
		{:else if layout === 'desk' && fit !== 'one'}
			<!-- ── THE DESK'S TWO LINES (⚓ Nate 2026-12-01): when the row cannot
			     fit, it breaks on purpose: the seats and ◀ ▶ ⌫ over the actions,
			     never a ragged wrap. When the actions still overrun, Repeat and
			     Wait move up between them (`lift`, 2026-12-02). -->
			<div class="nk-line">
				{@render seatGroup()}
				{#if fit === 'lift'}{@render stepperGroup()}{/if}
				{@render editGroup()}
			</div>
			<div class="nk-line">
				{@render attackGroup()}
				{@render castGroup()}
				{#if fit === 'split'}{@render stepperGroup()}{/if}
			</div>
		{:else}
			{#if layout === 'strip'}{@render inputSwitch()}{/if}
			{@render seatGroup()}
			{#if shown(inTurn)}
				{@render attackGroup()}
				{@render castGroup()}
				{@render stepperGroup()}
			{/if}
			{@render editGroup()}
		{/if}
	</div>
	{#if pickFor !== null}
		<!-- An object over the chart, opening UP from the row (the row sits at
		     the screen's foot). -->
		<div class="nk-picker">
			<CharacterPicker
				{seats}
				onPick={pick}
				onClose={() => (pickFor = null)}
				focusSearch={!compact}
				keep=".nk-add"
			/>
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
	/* A group's keys, a row of their own inside it, so the skill and burst
	   can stand over the bench's other kits (`.nk-stack`). */
	.nk-layer {
		display: flex;
		align-items: center;
		gap: inherit;
	}
	.nk--pad .nk-group--casts > .nk-layer {
		flex: 1 1 0;
		min-width: 0;
	}
	.nk--pad .nk-layer > .rp-dock-key {
		flex: 1 1 0;
		min-width: 0;
	}
	.nk-stack {
		display: grid;
		justify-items: start;
	}
	.nk-stack > .nk-layer {
		grid-area: 1 / 1;
	}
	/* Laid out to hold room, never seen or pointed at. */
	.nk-unseen {
		visibility: hidden;
		pointer-events: none;
	}
	.nk-fix {
		display: inline-grid;
		justify-items: center;
	}
	.nk-fix > * {
		grid-area: 1 / 1;
	}
	/* ◀ ▶ ⌫ follow the other keys (⚓ Nate 2026-12-01): at the row's far end
	   they read as stranded, and a centred run would slide sideways as the
	   kit's keys come and go. */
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
	/* 🎛️ --nk-seat-end: the room after a seat's name. ⚠ It is the NAME's
	   padding, not the key's, so a name hidden for the faces form still
	   carries it and the fit's sums agree in every form (see the script). */
	.nk-seat {
		--nk-seat-end: 0.5rem;
		gap: 6px;
		padding-left: 3px;
		padding-right: 3px;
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
	.nk-seat-name.nk-add-mark {
		display: inline-flex;
		padding-right: calc(var(--nk-seat-end) - 1px);
	}
	.nk-seat-name {
		box-sizing: content-box;
		padding-right: calc(var(--nk-seat-end) - 3px);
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

	/* ── The desk's fit (`fit`, measured in the script). Faces: a seat keeps
	   its portrait and drops its name, which stays laid out, unseen, so the
	   row can still measure what the names would need. */
	.nk--faces .nk-seat:not(.nk-add) {
		position: relative;
	}
	.nk--faces .nk-seat:not(.nk-add) .nk-seat-name {
		position: absolute;
		left: 0;
		top: 0;
		visibility: hidden;
		pointer-events: none;
	}
	/* Split: two lines, each the row's own flex line. */
	.nk--split {
		flex-direction: column;
		align-items: stretch;
	}
	.nk-line {
		display: flex;
		align-items: center;
		flex-wrap: wrap;
		gap: 6px var(--nk-group-gap);
	}

	/* ── THE STRIP over the system keyboard: the seats as faces only
	   (⚓ Nate 2026-12-01), so the attacks reach the screen; a face still
	   names itself in its label. */
	.nk--strip .nk-seat:not(.nk-add) {
		padding-right: 3px;
	}
	.nk--strip .nk-seat:not(.nk-add) .nk-seat-name {
		display: none;
	}

	/* ── THE PAD (⚓ Nate 2026-12-01): the phone's dock in the system
	   keyboard's place. A row per kind, each key sharing its row's width, so
	   every key is on screen and none moves under the thumb.
	   🎛️ --nk-pad-gap: between keys and between rows; --nk-seat-h: the seat
	   row's height, a face over its name. */
	.nk--pad {
		--nk-pad-gap: 6px;
		--nk-seat-h: 62px;
		flex-direction: column;
		align-items: stretch;
		flex-wrap: nowrap;
		gap: var(--nk-pad-gap);
		overflow: visible;
		/* Room for the faces' hair over the first row. */
		padding-top: 14px;
	}
	.nk--pad .nk-group {
		gap: var(--nk-pad-gap);
	}
	.nk--pad .nk-group > .rp-dock-key,
	.nk--pad .nk-stepper {
		flex: 1 1 0;
		min-width: 0;
	}
	.nk--pad .nk-stepper > .nk-mid {
		flex: 1 1 0;
		min-width: 0;
	}
	/* The seats: ⌨, then four even columns, the portrait over its name, so a
	   long name has the column's width rather than what a face leaves it. */
	.nk--pad .nk-group--seats {
		display: grid;
		grid-template-columns: var(--nk-key-h) repeat(4, minmax(0, 1fr));
	}
	.nk--pad .nk-group--seats > .nk-switch {
		height: var(--nk-seat-h);
	}
	/* Repeat and Wait take what ◀ ▶ ⌫ leave. 🎛️ --nk-pad-edit-w: the
	   width of each of ◀ ▶ ⌫ here. */
	.nk-padrow {
		--nk-pad-edit-w: 40px;
		display: flex;
		gap: var(--nk-pad-gap);
	}
	.nk-padrow > .nk-group--steppers {
		flex: 1 1 0;
		min-width: 0;
	}
	.nk-padrow > .nk-group--edit {
		flex: none;
	}
	.nk--pad .nk-padrow > .nk-group--edit > .rp-dock-key {
		flex: 0 0 var(--nk-pad-edit-w);
		min-width: var(--nk-pad-edit-w);
	}
	.nk--pad .nk-stepper > .nk-step {
		flex: none;
	}
	.nk--pad .nk-seat {
		flex-direction: column;
		justify-content: flex-end;
		gap: 2px;
		height: var(--nk-seat-h);
		padding: 0 4px 5px;
		font-size: var(--fs-sm);
	}
	.nk--pad .nk-seat-name {
		padding-right: 0;
		max-width: 100%;
	}
	.nk--pad .nk-seat-name.nk-add-mark {
		padding-right: 0;
	}

	/* The picker opens UP from the row. */
	.nk-picker {
		position: absolute;
		bottom: calc(100% + 8px);
		left: 0;
		z-index: 2;
		width: min(30rem, 100%);
	}
	.nk-wrap--compact .nk-picker {
		width: 100%;
	}
</style>
