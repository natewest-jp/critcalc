<!-- The Radiance counter's sidebar, beside Odds' chart and always open
	 (docs/design/wish-history-plan.md §6; ⚓ Nate 2026-12-31). Its two tabs say
	 whose numbers the chart uses, and each shows its own counter, so the two
	 compare at a glance. The player's: the values, what one means, and a way to
	 find it. The history's: the same line as the wish history tells it, or how
	 to import one. It is built as the history panel beside the Chases is
	 (`TrackerAside.svelte`): sheer glass, newest first, faces in the charts' rings.

	 A player with no export lists who they got (⚓ Nate's idea: count back along
	 a line, with the banners' own characters to choose from). Nobody says how a
	 5★ came: `radianceLine.ts` works that out from the one before it, and the
	 line shows it. Pointing at an answer shows it on the line first.

	 The picker is docked under the line, so an answer never moves under the
	 pointer while the line grows. -->
<script lang="ts">
	import { m } from '$lib/paraglide/messages';
	import { scrollFade } from '$lib/actions/scrollFade';
	import { siteSettings } from '$lib/stores';
	import { tick } from 'svelte';
	import Mark from '$lib/components/Mark.svelte';
	import Msg from '$lib/components/Msg.svelte';
	import { bannerAt, versionLabel } from './banners';
	import { counterNote, counterText, percentOf } from './counterText';
	import FateGradient from './FateGradient.svelte';
	import type { CharacterHistory } from './history';
	import { LOG_FACE, RING } from './marks';
	import { faceOf, shownName } from './portraits';
	import {
		counterOf,
		emptyLine,
		historyRows,
		isSettled,
		phasesUpTo,
		place,
		readLine,
		slotRules,
		type Line,
		type LineFive,
		type LineRow,
		type LineSlot,
		type LineStart
	} from './radianceLine';
	import RingAvatar from './RingAvatar.svelte';
	import type { Standing } from './readouts';
	import { COUNTERS, isSure, likeliest, type RadianceCounter } from './wish';

	let {
		view,
		standing,
		line,
		history = null,
		own,
		imported = null,
		importing = false,
		onView,
		onCounter,
		onLine,
		onImport
	}: {
		view: 'counter' | 'history';
		/** Where Odds stands: the counter, its spread, and the guarantee. */
		standing: Standing;
		line: Line;
		/** The wish history, or null with none. */
		history?: CharacterHistory | null;
		importing?: boolean;
		/** The counter the player set, on the chart or not. */
		own: Pick<Standing, 'counter' | 'spread'>;
		/** The wish history's, or null with no history. */
		imported?: Pick<Standing, 'counter' | 'spread'> | null;
		onView: (view: 'counter' | 'history') => void;
		onCounter: (k: RadianceCounter | null) => void;
		/** The line changed, or its reading is wanted again: Odds takes it. */
		onLine: (line: Line) => void;
		onImport: () => void;
	} = $props();

	const uid = $props.id();
	const gradient = `${uid}-fate`;

	// ── The counter ────────────────────────────────────────────────────────
	/** The least a value of an open counter holds for its chip to be marked. 🎛️ */
	const MAYBE = 0.1;
	const CHOICES: (RadianceCounter | null)[] = [null, ...COUNTERS];
	const ownText = $derived(
		own.counter === null ? m.vz_wish_don_t_know() : counterText(own.counter, own.spread)
	);
	/** Nothing where the history says nothing: with none, or none since 5.0. */
	const importedText = $derived(
		!imported || imported.counter === null ? '' : counterText(imported.counter, imported.spread)
	);

	// ── The line ───────────────────────────────────────────────────────────
	const reading = $derived(readLine(line));
	const settled = $derived(isSettled(reading));
	const sure = $derived(!!reading.spread && isSure(reading.spread));
	/** Where the picker's answer goes. */
	let slot = $state<LineSlot>('older');
	/** The answer under the pointer, drawn on the line before it is given. */
	let preview = $state<LineFive | 'start' | null>(null);
	const shown = $derived(
		!preview
			? reading
			: readLine(preview === 'start' ? { ...line, start: 'unsure' } : place(line, slot, preview))
	);
	/** The rows as they stand, or as the answer under the pointer would leave them. */
	const rowAt = (i: number): LineRow =>
		shown.rows[i + (preview && slot === 'newer' ? 1 : 0)] ?? reading.rows[i];
	/** The open end's own row, while an answer is under the pointer. */
	const ghost = $derived(
		!preview || preview === 'start' || typeof slot === 'number'
			? null
			: shown.rows[slot === 'newer' ? 0 : line.fives.length]
	);
	const past = $derived(
		history
			? historyRows(history, (t) => bannerAt('character', t)?.version ?? null)
			: ([] as LineRow[])
	);
	/** Is the picker up? It stays away once nothing older could tell more. */
	const asking = $derived(slot !== 'older' || !settled);
	const unanswered = $derived(
		reading.rows.some((r, i) => {
			const f = line.fives[i];
			return r.asks && !r.past && f.kind === 'featured' && f.radiance === null;
		})
	);

	/** Odds holds what the line says, give or take a saved spread's rounding. */
	const inStep = $derived.by(() => {
		if (!reading.spread) return true;
		const want = counterOf(reading.spread);
		const flat = (s: Pick<Standing, 'counter' | 'spread'>) =>
			s.spread ?? COUNTERS.map((k) => (k === s.counter ? 1 : 0));
		const [a, b] = [flat(want), flat(standing)];
		return (
			standing.guaranteed === reading.guaranteed && a.every((w, k) => Math.abs(w - b[k]) < 1e-6)
		);
	});

	const nameOf = (r: LineRow) =>
		r.kind === 'lost'
			? r.name
				? shownName(r.name)
				: m.vz_wish_a_standard_5()
			: r.name
				? shownName(r.name)
				: m.vz_wish_line_a_featured_5();
	const kindOf = (r: LineRow) =>
		r.kind === 'open'
			? ''
			: r.kind === 'lost'
				? m.tr_kind_lost()
				: r.kind === 'guarantee'
					? m.tr_kind_guarantee()
					: r.kind === 'won'
						? m.tr_kind_won()
						: r.seen
							? m.vz_wish_line_radiance()
							: m.tr_kind_radiance();

	// ── The answers ────────────────────────────────────────────────────────
	let list = $state<HTMLOListElement>();
	let question = $state<HTMLElement>();
	/** The line changes; the list follows the end that did, and a keyboard's
	 *  focus goes on to the next question. */
	async function change(next: Line, e?: MouseEvent) {
		const at = slot;
		preview = null;
		slot = 'older';
		clicked = e ? { x: e.clientX, y: e.clientY } : null;
		onLine(next);
		await tick();
		if (list && at !== 'older') list.scrollTop = typeof at === 'number' ? list.scrollTop : 0;
		else if (list) list.scrollTop = settled ? 0 : list.scrollHeight;
		if (e?.detail === 0) question?.focus();
	}
	function answer(five: LineFive, e: MouseEvent) {
		query = '';
		// Who it was changes; what was said of the animation stays.
		const old = typeof slot === 'number' ? line.fives[slot] : undefined;
		if (five.kind === 'featured' && old?.kind === 'featured')
			five = { ...five, radiance: old.radiance };
		void change(place(line, slot, five), e);
	}
	const setRadiance = (i: number, radiance: boolean | null) => {
		const f = line.fives[i];
		if (f.kind === 'featured') void change(place(line, i, { ...f, radiance }));
	};
	const setStart = (start: LineStart | null, e?: MouseEvent) => void change({ ...line, start }, e);
	function remove(e: MouseEvent) {
		if (typeof slot !== 'number') return;
		const i = slot;
		void change({ ...line, fives: line.fives.filter((_, k) => k !== i) }, e);
	}
	function goTo(s: LineSlot) {
		preview = null;
		query = '';
		slot = slot === s ? 'older' : s;
	}

	// ── The picker ─────────────────────────────────────────────────────────
	let query = $state('');
	const phases = phasesUpTo(Date.now());
	const rules = $derived(slotRules(line, slot));
	const STANDARD: LineFive = { kind: 'standard' };
	const FORGOTTEN: LineFive = { kind: 'featured', name: null, phase: null, radiance: null };
	const picks = $derived.by(() => {
		const q = query.trim().toLowerCase();
		return phases
			.filter(
				(b) => (!rules.until || b.start <= rules.until) && (!rules.since || b.start >= rules.since)
			)
			.map((b) => ({
				start: b.start,
				version: b.version,
				names: b.five.filter(
					(n) => !q || n.toLowerCase().includes(q) || shownName(n).toLowerCase().includes(q)
				)
			}))
			.filter((b) => b.names.length > 0);
	});
	const questionText = $derived.by(() => {
		if (slot === 'newer') return m.vz_wish_line_who_next();
		if (typeof slot === 'number') return m.vz_wish_line_who_was_it();
		const last = line.fives.at(-1);
		if (!last) return m.vz_wish_line_who_newest();
		return last.kind === 'featured' && last.name
			? m.vz_wish_line_who_before({ name: shownName(last.name) })
			: m.vz_wish_line_who_before_that();
	});
	/** Where the last answer was clicked: what lands under a pointer that hasn't
	 *  moved since isn't being pointed at. */
	let clicked: { x: number; y: number } | null = null;
	/** Pointing at an answer, or reaching it by keyboard, shows it on the line. */
	const previews = (five: LineFive | 'start') => ({
		onpointermove: (e: PointerEvent) => {
			if (e.pointerType !== 'mouse') return;
			if (clicked && clicked.x === e.clientX && clicked.y === e.clientY) return;
			clicked = null;
			preview = five;
		},
		onpointerleave: () => (preview = null),
		onfocus: (e: FocusEvent) => {
			if ((e.currentTarget as Element).matches(':focus-visible')) preview = five;
		},
		onblur: () => (preview = null)
	});
	const YES_NO: { value: boolean | null; label: () => string }[] = [
		{ value: true, label: () => m.vz_wish_line_yes() },
		{ value: false, label: () => m.vz_wish_line_no() },
		{ value: null, label: () => m.vz_wish_line_not_sure() }
	];
	const STARTS: { value: LineStart; label: () => string }[] = [
		{ value: 'held', label: () => m.vz_wish_line_yes() },
		{ value: 'none', label: () => m.vz_wish_line_no() },
		{ value: 'unsure', label: () => m.vz_wish_line_not_sure() }
	];
</script>

{#snippet face(r: LineRow | null, size: number)}
	{@const c = size / 2}
	{@const radius = c - RING.gap - RING.width}
	<svg class="rl-face" width={size} height={size} aria-hidden="true">
		{#if r}
			<RingAvatar
				x={c}
				y={c}
				r={radius}
				kind={r.kind === 'open' ? null : r.kind}
				src={r.name ? (faceOf(r.name, $siteSettings.useNewOutfits)?.src ?? null) : null}
				name={r.name ? nameOf(r) : r.kind === 'lost' ? '★' : '?'}
				{gradient}
			/>
		{:else}
			<circle class="rl-hole" cx={c} cy={c} r={radius} />
		{/if}
	</svg>
{/snippet}

{#snippet words(r: LineRow)}
	<span class="rl-words">
		<span class="rl-name">{nameOf(r)}</span>
		{#if kindOf(r)}<span class="rl-sub">{kindOf(r)}</span>{/if}
	</span>
{/snippet}

<!-- The version, once for the rows that share it. -->
{#snippet when(r: LineRow | null | undefined, over: LineRow | undefined)}
	<span class="rl-when">
		{#if r?.version && r.version !== over?.version}{versionLabel(r.version, true)}{/if}
	</span>
{/snippet}

<!-- The end the picker is filling: a hole, or the answer under the pointer. -->
{#snippet hole(over: LineRow | undefined, under: LineRow | undefined)}
	<li
		class="rl-item is-hole"
		class:is-pair-top={ghost?.kind === 'guarantee' && under?.kind === 'lost'}
		class:is-pair-end={ghost?.kind === 'lost' && over?.kind === 'guarantee'}
		aria-hidden="true"
	>
		{@render when(ghost, over)}
		<span class="rl-row">
			{@render face(ghost, LOG_FACE.five)}
			{#if ghost}{@render words(ghost)}{/if}
		</span>
	</li>
{/snippet}

<!-- Up for a while after the counter's scale changed; docs/todo.md says when it
     comes down (this snippet, its two renders, `.rl-notice`, and the message). -->
{#snippet newScale()}
	<p class="rl-hint rl-notice">
		<Mark name="about" size={16} />
		<span><Msg parts={m.vz_wish_counter_new_scale.parts()} tags={{ video }} /></span>
	</p>
{/snippet}
{#snippet video(t: string)}<a
		class="link"
		href="https://www.youtube.com/watch?v=hIFkBA7XHYw"
		target="_blank"
		rel="noopener noreferrer">{t}</a
	>{/snippet}

<aside class="rs ctx-glass" aria-label={m.vz_wish_radiance_counter()}>
	<svg class="rl-defs" width="0" height="0" aria-hidden="true"
		><defs><FateGradient id={gradient} /></defs></svg
	>
	<div class="setup-bar rs-tabs" role="radiogroup" aria-label={m.vz_wish_radiance_counter()}>
		<button
			class="btn"
			class:is-active={view === 'counter'}
			role="radio"
			aria-checked={view === 'counter'}
			onclick={() => onView('counter')}
		>
			<span class="setup-key">{m.vz_wish_radiance_counter()}</span>
			<span class="setup-val">{ownText}</span>
		</button>
		<button
			class="btn"
			class:is-active={view === 'history'}
			role="radio"
			aria-checked={view === 'history'}
			title={imported ? m.tr_odds_following() : undefined}
			onclick={() => onView('history')}
		>
			<span class="setup-key">{m.tr_odds_follow()}</span>
			{#if importedText}<span class="setup-val">{importedText}</span>{/if}
		</button>
	</div>
	<div class="rl" class:is-history={view === 'history'}>
		{#if view === 'history'}
			{#if history}
				<section class="rl-block">
					<p class="rl-hint">
						{counterNote(standing.spread ?? standing.counter, standing.guaranteed)}
					</p>
					{@render newScale()}
				</section>
				<ol
					class="rl-list scroll-fade"
					use:scrollFade
					tabindex="-1"
					aria-label={m.vz_wish_line_from_history()}
				>
					{@render now(false)}
					{#each past as r, i (i)}
						<li
							class="rl-item"
							class:is-pair-top={r.kind === 'guarantee' && past[i + 1]?.kind === 'lost'}
							class:is-pair-end={r.kind === 'lost' && i > 0}
						>
							{@render when(r, past[i - 1])}
							<span class="rl-row">{@render face(r, LOG_FACE.five)}{@render words(r)}</span>
						</li>
					{/each}
				</ol>
			{:else}
				<section class="rl-block">
					<button class="btn rl-wide" disabled={importing} onclick={onImport}>
						<Mark name="addFile" size={13} />
						{m.vz_wish_read_a_paimon_moe_export()}
					</button>
					<p class="rl-hint">{m.vz_wish_the_file_stays_on_your_device()}</p>
				</section>
			{/if}
		{:else}
			<section class="rl-block">
				<div class="rl-chips" role="group" aria-label={m.vz_wish_radiance_counter()}>
					{#each CHOICES as k (k ?? 'unknown')}
						<button
							class="chip chip--control"
							class:active={standing.counter === k && !standing.spread}
							class:is-maybe={k !== null && !!standing.spread && standing.spread[k] >= MAYBE}
							aria-pressed={standing.counter === k && !standing.spread}
							onclick={() => onCounter(k)}
						>
							{k === null ? m.vz_wish_don_t_know() : k}
						</button>
					{/each}
				</div>
				<p class="rl-hint">
					{counterNote(standing.spread ?? standing.counter, standing.guaranteed)}
				</p>
				{@render newScale()}
			</section>
			<section class="rl-block rl-find">
				<div class="rl-ask">
					<h3 class="rl-h3">{m.vz_wish_find_mine()}</h3>
					{#if line.fives.length || line.start}
						<button class="btn btn--sm" onclick={(e) => void change(emptyLine(), e)}>
							<Mark name="reset" size={11} />
							{m.vz_wish_start_over()}
						</button>
					{/if}
				</div>
				{#if line.fives.length === 0 && !line.start}
					<p class="rl-hint">{m.vz_wish_line_intro()}</p>
				{:else}
					<div aria-live="polite">
						{#if !reading.spread}
							<p class="rl-hint rl-error">{m.vz_wish_line_impossible()}</p>
						{:else if sure}
							{@const counter = likeliest(reading.spread)}
							<p class="rl-hint rl-done">
								{reading.guaranteed
									? m.vz_wish_that_s_enough_your_counter_is_x_and_you({ counter })
									: m.vz_wish_that_s_enough_your_counter_is_x({ counter })}
							</p>
						{:else}
							<p class="rl-hint">
								{m.vz_wish_line_so_far({
									counter: likeliest(reading.spread),
									sure: percentOf(Math.max(...reading.spread))
								})}
							</p>
						{/if}
					</div>
					{#if !settled || unanswered}<p class="rl-hint rl-skips">
							{m.vz_wish_survey_animation()}
						</p>{/if}
					{#if !inStep}
						<button class="btn btn--sm rl-take" onclick={() => onLine(line)}
							>{m.vz_wish_survey_use_estimate()}</button
						>
					{/if}
				{/if}
			</section>

			<ol
				class="rl-list scroll-fade"
				use:scrollFade
				bind:this={list}
				aria-label={m.vz_wish_line_label()}
			>
				{@render now(line.fives.length > 0)}
				{#if slot === 'newer'}{@render hole(undefined, rowAt(0))}{/if}
				{#each line.fives as f, i (i)}
					{@const r = rowAt(i)}
					{@const next = i + 1 < line.fives.length ? rowAt(i + 1) : slot === 'older' ? ghost : null}
					{@const over = i > 0 ? rowAt(i - 1) : slot === 'newer' ? ghost : null}
					<li
						class="rl-item"
						class:is-past={r.past}
						class:is-pair-top={r.kind === 'guarantee' && next?.kind === 'lost'}
						class:is-pair-end={r.kind === 'lost' && over?.kind === 'guarantee'}
					>
						{@render when(r, i > 0 ? rowAt(i - 1) : undefined)}
						<button
							class="rl-row"
							class:is-at={slot === i}
							aria-label="{m.vz_wish_line_change({ name: nameOf(r) })}{kindOf(r) &&
								`, ${kindOf(r)}`}"
							aria-pressed={slot === i}
							onclick={() => goTo(i)}
						>
							{@render face(r, LOG_FACE.five)}
							{@render words(r)}
						</button>
						<!-- Drawn from the line as it stands, so pointing at an answer
					     never changes a row's height. -->
						{#if reading.rows[i].asks && !reading.rows[i].past && f.kind === 'featured'}
							<div
								class="rl-asks"
								role="radiogroup"
								aria-label={m.vz_wish_line_radiance()}
								title={m.vz_wish_survey_animation()}
							>
								<span class="rl-sub">{m.vz_wish_line_radiance_q()}</span>
								<div class="segment">
									{#each YES_NO as o (o.value)}
										<button
											class="btn btn--sm"
											class:is-active={f.radiance === o.value}
											role="radio"
											aria-checked={f.radiance === o.value}
											onclick={() => setRadiance(i, o.value)}>{o.label()}</button
										>
									{/each}
								</div>
							</div>
						{/if}
					</li>
				{/each}
				{#if slot === 'older' && !settled}
					{@render hole(line.fives.length ? rowAt(line.fives.length - 1) : undefined, undefined)}
				{/if}
				{#if line.start}
					<li class="rl-item is-end">
						<span class="rl-when"></span>
						<button
							class="rl-row"
							aria-label={m.vz_wish_line_change({ name: m.vz_wish_none_since_5_0() })}
							onclick={(e) => setStart(null, e)}
						>
							<span class="rl-dot"></span>
							<span class="rl-words"><span class="rl-sub">{m.vz_wish_none_since_5_0()}</span></span>
							<Mark name="close" size={12} />
						</button>
						{#if line.fives.at(-1)?.kind === 'featured'}
							<div
								class="rl-asks is-long"
								role="radiogroup"
								aria-label={m.vz_wish_line_before_5_0_q()}
							>
								<span class="rl-sub">{m.vz_wish_line_before_5_0_q()}</span>
								<div class="segment">
									{#each STARTS as o (o.value)}
										<button
											class="btn btn--sm"
											class:is-active={line.start === o.value}
											role="radio"
											aria-checked={line.start === o.value}
											onclick={() => setStart(o.value)}>{o.label()}</button
										>
									{/each}
								</div>
							</div>
						{/if}
					</li>
				{/if}
			</ol>

			{#if asking}
				<section class="rl-dock" aria-labelledby="{uid}-q">
					<div class="rl-ask">
						<h3 id="{uid}-q" class="rl-question" tabindex="-1" bind:this={question}>
							{questionText}
						</h3>
						{#if typeof slot === 'number'}
							<button class="btn btn--sm" onclick={remove}>{m.vz_wish_line_remove()}</button>
						{/if}
						{#if slot !== 'older'}
							<button class="btn btn--sm" onclick={() => goTo('older')}
								>{m.vz_wish_line_cancel()}</button
							>
						{/if}
					</div>
					<div class="rl-quick">
						{#if rules.standard}
							<button
								class="btn btn--sm"
								onclick={(e) => answer(STANDARD, e)}
								{...previews(STANDARD)}>{m.vz_wish_a_standard_5()}</button
							>
						{/if}
						{#if slot === 'older'}
							<button
								class="btn btn--sm"
								onclick={(e) => setStart('unsure', e)}
								{...previews('start')}>{m.vz_wish_none_since_5_0()}</button
							>
						{/if}
						<button
							class="btn btn--sm"
							onclick={(e) => answer(FORGOTTEN, e)}
							{...previews(FORGOTTEN)}>{m.vz_wish_line_featured_forgot()}</button
						>
					</div>
					<input
						class="field rl-search"
						type="search"
						placeholder={m.vz_wish_line_search()}
						aria-label={m.vz_wish_line_search()}
						bind:value={query}
					/>
					<!-- Every banner since 5.0, newest first, from where the line has got to. -->
					<div class="rl-picks scroll-fade" use:scrollFade>
						{#each picks as b, i (b.start)}
							<div class="rl-phase">
								<span class="rl-when"
									>{#if b.version !== picks[i - 1]?.version}{versionLabel(
											b.version,
											true
										)}{/if}</span
								>
								<div class="rl-tiles">
									{#each b.names as name (name)}
										{@const five = {
											kind: 'featured' as const,
											name,
											phase: b.start,
											radiance: null
										}}
										<button class="rl-tile" onclick={(e) => answer(five, e)} {...previews(five)}>
											<img
												src={faceOf(name, $siteSettings.useNewOutfits)?.src}
												alt=""
												width="28"
												height="28"
												loading="lazy"
											/>
											<span class="rl-tile-name">{shownName(name)}</span>
										</button>
									{/each}
								</div>
							</div>
						{:else}
							<p class="rl-hint">{m.vz_wish_line_no_match()}</p>
						{/each}
					</div>
				</section>
			{/if}
		{/if}
	</div>
</aside>

{#snippet now(adds: boolean)}
	<li class="rl-item is-now">
		<span class="rl-when"></span>
		<span class="rl-row">
			<span class="rl-dot"></span>
			<span class="rl-words"><span class="rl-sub">{m.vz_wish_line_now()}</span></span>
			{#if adds}
				<button
					class="btn btn--sm rl-add"
					class:is-active={slot === 'newer'}
					aria-pressed={slot === 'newer'}
					onclick={() => goTo('newer')}
				>
					<Mark name="plus" size={11} />
					{m.vz_wish_line_add_newer()}
				</button>
			{/if}
		</span>
	</li>
{/snippet}

<style>
	.rs {
		position: relative;
		display: flex;
		flex-direction: column;
		min-width: 0;
		overflow: hidden;
		border-radius: var(--r-sm);
	}
	/* The tabs share the sidebar's width, and head it: one piece of glass. */
	.rs-tabs {
		display: flex;
		flex: none;
		flex-wrap: nowrap;
		border-radius: 0;
	}
	.rs-tabs > .btn {
		flex: 1 1 auto;
		justify-content: center;
		gap: 0.4rem;
		white-space: nowrap;
	}
	.rs-tabs > .is-active .setup-key {
		color: var(--text);
	}

	/* 🎛️ The glass and the inset are the history panel's (`TrackerAside.svelte`).
	   --rl-when-w is the version column, --rl-spine the line's ink, --rl-picks-h
	   how much of the banners shows before it scrolls. */
	.rl {
		--rl-pad: 1rem;
		--rl-when-w: 3.25rem;
		--rl-spine: color-mix(in srgb, var(--text) 38%, transparent);
		--rl-picks-h: clamp(7.5rem, 20svh, 17rem);
		/* The spine runs through the faces' centre: the row's inset, half a face. */
		--rl-mid-x: calc(var(--rl-when-w) + 0.5rem + 18px);
		position: relative;
		display: flex;
		flex-direction: column;
		min-width: 0;
		overflow-y: auto;
		scrollbar-width: none;
		box-sizing: border-box;
		padding-top: 0.75rem;
		flex: 1;
		min-height: 0;
		background: var(--glass-sheer);
		font-size: var(--fs-lg);
		line-height: var(--lh-snug);
		color: var(--text);
	}
	.rl > * {
		flex: none;
	}
	.rl-defs {
		position: absolute;
	}
	.rl-h3,
	.rl-question {
		margin: 0;
		font-family: var(--font-body);
		font-size: var(--fs-xl);
		font-weight: var(--fw-semibold);
		line-height: var(--lh-snug);
		color: var(--text);
	}
	.rl-h3,
	.rl-question {
		font-size: var(--fs-lg);
	}
	.rl-question:focus {
		outline: none;
	}
	.rl-hint {
		margin: 0;
		font-size: var(--fs-md);
		color: var(--chart-ink);
		text-wrap: pretty;
	}
	.rl-done {
		color: var(--text);
	}
	/* 🎛️ A notice among the hints: the info blue on its mark, and full ink. */
	.rl-notice {
		display: flex;
		align-items: flex-start;
		gap: 0.5rem;
		color: var(--text);
	}
	.rl-notice > :global(svg) {
		flex: none;
		/* Centred on the first line. */
		margin-top: calc((1lh - 16px) / 2);
		color: var(--ui-info);
	}
	.rl-error {
		color: var(--ui-warning);
	}
	.rl-block {
		display: grid;
		gap: var(--inst-gap-in);
		padding: 0 var(--rl-pad);
	}
	.rl-find {
		padding-top: 0.6rem;
	}
	.rl-wide {
		justify-content: flex-start;
		gap: 0.45rem;
		width: 100%;
	}
	.rl-take {
		justify-self: start;
	}

	/* ── The counter ── Don't know, then ten even places. */
	.rl-chips {
		display: grid;
		grid-template-columns: auto repeat(10, minmax(0, 1fr));
		gap: 0.2rem;
	}
	.rl-chips .chip {
		justify-content: center;
		padding-inline: 0;
		font-family: var(--font-condensed);
		letter-spacing: var(--ls-mid);
		text-align: center;
	}
	.rl-chips .chip:first-child {
		padding-inline: 0.35rem;
	}
	/* An open counter: each value it may be, lit half as strongly as a chosen one. */
	.rl-chips .chip.is-maybe {
		background: color-mix(in srgb, var(--accent) 22%, transparent);
		color: var(--text);
	}

	/* ── The line ── The history panel's rows, on a spine. */
	.rl-list {
		--scroll-fade: 32px;
		position: relative;
		flex: 1 1 auto;
		/* Below the fitted layout it keeps one height, so the answers under it
		   hold still as the line grows. */
		height: 17rem;
		min-height: 9rem;
		margin: 0.4rem 0 0;
		padding: 0 calc(var(--rl-pad) - 0.5rem) 0.5rem 0.4rem;
		overflow-y: auto;
		overscroll-behavior: contain;
		scrollbar-width: none;
		list-style: none;
	}
	.is-history > .rl-list {
		height: 24rem;
	}
	.rl-item {
		position: relative;
		display: grid;
		grid-template-columns: var(--rl-when-w) minmax(0, 1fr);
		align-items: center;
	}
	/* In pieces, from one face to the next: a portrait is see-through. The face
	   is 36px in a row of 48, so it stands from 6 to 42. */
	.rl-item::before {
		content: '';
		position: absolute;
		inset-block: 0;
		left: calc(var(--rl-mid-x) - 0.5px);
		width: 1px;
		background: linear-gradient(var(--rl-spine) 6px, transparent 6px 42px, var(--rl-spine) 42px);
	}
	.rl-item.is-now::before {
		top: 20px;
		background: var(--rl-spine);
	}
	.rl-item:last-child::before {
		bottom: auto;
		height: 6px;
	}
	.rl-item.is-end::before {
		height: 12px;
		background: var(--rl-spine);
	}
	.is-hole .rl-face,
	.is-hole .rl-words {
		opacity: 0.6;
	}
	.rl-item.is-past {
		opacity: 0.45;
	}
	.rl-when {
		font-size: var(--fs-sm);
		line-height: 1;
		text-align: center;
		white-space: nowrap;
		color: var(--chart-ink);
		font-variant-numeric: tabular-nums;
	}
	.rl-row {
		position: relative;
		display: flex;
		align-items: center;
		gap: 0.6rem;
		width: 100%;
		min-width: 0;
		min-height: 48px;
		padding: 4px 1rem 4px 0.5rem;
		border: none;
		border-radius: var(--r-sm);
		background: transparent;
		color: var(--text);
		font: inherit;
		text-align: left;
	}
	.is-now .rl-row,
	.is-end .rl-row {
		min-height: 32px;
		padding-block: 0;
		padding-right: 0.5rem;
	}
	button.rl-row {
		cursor: pointer;
	}
	@media (hover: hover) {
		button.rl-row:hover {
			background: color-mix(in srgb, var(--text) 6%, transparent);
		}
	}
	button.rl-row.is-at {
		background: color-mix(in srgb, var(--text) 9%, transparent);
	}
	button.rl-row:focus-visible,
	.rl-tile:focus-visible {
		outline: 1.5px solid var(--accent);
		outline-offset: -1.5px;
	}
	.rl-face {
		display: block;
		flex: none;
	}
	.rl-hole {
		fill: color-mix(in srgb, var(--wish-guarantee) 16%, transparent);
		stroke: var(--chart-ink);
		stroke-dasharray: 3 3;
	}
	.rl-dot {
		flex: none;
		width: 8px;
		height: 8px;
		margin-inline: 14px;
		border-radius: var(--r-round);
		background: var(--chart-ink);
	}
	.rl-words {
		display: flex;
		flex: 1;
		flex-direction: column;
		min-width: 0;
	}
	.rl-name {
		overflow: hidden;
		font-weight: var(--fw-semibold);
		text-overflow: ellipsis;
		white-space: nowrap;
	}
	.rl-sub {
		font-size: var(--fs-sm);
		color: var(--chart-ink);
	}
	.rl-add {
		gap: 0.3rem;
	}

	/* A loss and the guarantee it gave: one 50/50, bracketed at the right. */
	.is-pair-top::after,
	.is-pair-end::after {
		content: '';
		position: absolute;
		right: 0.35rem;
		width: 7px;
		border-right: 1px solid var(--rl-spine);
		pointer-events: none;
	}
	.is-pair-top::after {
		top: 24px;
		bottom: 0;
		border-top: 1px solid var(--rl-spine);
		border-top-right-radius: 5px;
	}
	.is-pair-end::after {
		top: 0;
		height: 24px;
		border-bottom: 1px solid var(--rl-spine);
		border-bottom-right-radius: 5px;
	}

	.rl-asks {
		grid-column: 2;
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 0.25rem 0.5rem;
		/* Under the name: the row's inset, the face, and its gap. */
		padding: 0 0 0.5rem calc(0.5rem + 36px + 0.6rem);
	}

	/* ── The picker ── */
	.rl-dock {
		display: grid;
		gap: 0.5rem;
		padding: 0.6rem var(--rl-pad) 0;
		border-top: 1px solid color-mix(in srgb, var(--text) 12%, transparent);
	}
	.rl-ask {
		display: flex;
		align-items: center;
		gap: 0.35rem;
		min-height: 1.75rem;
	}
	.rl-ask > h3 {
		flex: 1;
		min-width: 0;
	}
	.rl-ask .btn {
		flex: none;
		gap: 0.3rem;
	}
	.rl-quick {
		display: flex;
		flex-wrap: wrap;
		gap: 0.25rem;
	}
	/* Close enough that the three share a line. */
	.rl-quick .btn {
		padding-inline: 0.4rem;
	}
	.rl-search {
		font-size: var(--fs-lg);
	}
	.rl-picks {
		--scroll-fade: 24px;
		height: var(--rl-picks-h);
		margin-inline: calc(var(--rl-pad) * -1 + 0.4rem) -0.5rem;
		padding-bottom: 0.75rem;
		overflow-y: auto;
		overscroll-behavior: contain;
		scrollbar-width: none;
	}
	.rl-picks > .rl-hint {
		padding-left: 0.85rem;
	}
	.rl-phase {
		display: grid;
		grid-template-columns: var(--rl-when-w) minmax(0, 1fr);
		align-items: center;
	}
	.rl-tiles {
		display: grid;
		grid-template-columns: repeat(2, minmax(0, 1fr));
	}
	.rl-tile {
		display: flex;
		align-items: center;
		gap: 0.45rem;
		min-width: 0;
		min-height: 38px;
		padding: 2px 0.35rem;
		border: none;
		border-radius: var(--r-sm);
		background: transparent;
		color: var(--text);
		font: inherit;
		font-size: var(--fs-md);
		text-align: left;
		cursor: pointer;
	}
	@media (hover: hover) {
		.rl-tile:hover {
			background: color-mix(in srgb, var(--text) 9%, transparent);
		}
	}
	.rl-tile img {
		flex: none;
		border-radius: var(--r-round);
	}
	.rl-tile-name {
		overflow: hidden;
		text-overflow: ellipsis;
		white-space: nowrap;
	}

	/* A short window: the line keeps its room, and the rest gives way. */
	@container odds-side (max-height: 36rem) {
		.rl {
			--rl-picks-h: 6rem;
			padding-top: 0.5rem;
		}
		.rl-find {
			padding-top: 0.3rem;
		}
		.rl-list {
			min-height: 7rem;
		}
		.rl-dock {
			padding-top: 0.4rem;
		}
		.rl-skips {
			display: none;
		}
	}

	/* A field under 16px makes iOS zoom the page to it. */
	@media (pointer: coarse) {
		/* Under a finger, Don't know takes a row of its own and the ten widen. */
		.rl-chips {
			grid-template-columns: repeat(10, minmax(0, 1fr));
		}
		.rl-chips .chip:first-child {
			grid-column: 1 / -1;
		}
		.rl-search {
			font-size: 16px;
		}
		.rl-tile {
			min-height: 44px;
		}
		.rl-quick .btn,
		.rl-asks .btn {
			min-height: 34px;
		}
	}

	/* Fitted beside the chart (the Tracker's 1024px), it is the chart's height. */
	@media (min-width: 1024px) {
		.rs {
			height: 100%;
		}
		.rl-list,
		.is-history > .rl-list {
			height: auto;
		}
	}
</style>
