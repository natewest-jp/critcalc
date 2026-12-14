<!-- The Tracker's side column: the same box in every view, so the frame
	 never changes shape, and the one place the eye goes for an answer
	 (⚓ Nate 2026-12-14: the readout moved in, and the box given weight).
	 From the top: the feed, newest first, which is the readout (⚓ Nate
	 2026-12-14): every 4★ and 5★ in the Timeline, every chase in the Chases,
	 the chosen one enlarged and held at one height so nothing jumps; in Odds,
	 its chance in the same room. Then where the history stands now, the
	 50/50 record, and the highlighted character's copies. A row is a button
	 that takes the charts to it. The Planner bench's material: `ctx-dark` on
	 its `--surface`. -->
<script lang="ts">
	import { m } from '$lib/paraglide/messages';
	import type { MessagePart } from '$lib/paraglide/runtime';
	import { formatDay } from '$lib/i18n/dates';
	import { htmlLang } from '$lib/i18n/locale';
	import Mark from '$lib/components/Mark.svelte';
	import Msg from '$lib/components/Msg.svelte';
	import { bannerAt, versionLabel } from './banners';
	import type { CharacterHistory } from './history';
	import type { StepKind } from './wishHistory';
	import {
		chaseColumns,
		columnOf,
		copiesOf,
		cursorAt,
		cursorStops,
		defaultColumn,
		fiftyFiftyRecord
	} from './readouts';

	let {
		history,
		view,
		focus,
		pick,
		oddsHead,
		follow = $bindable(false),
		canFollow = false,
		onFocus
	}: {
		history: CharacterHistory;
		view: 'odds' | 'chases' | 'timeline';
		/** The wish the charts are on; -1 for their default. */
		focus: number;
		pick: string | null;
		/** Odds' headline, which it hands here rather than drawing it. */
		oddsHead?: MessagePart[];
		/** Odds' From history, shown in Odds only. */
		follow?: boolean;
		canFollow?: boolean;
		onFocus: (i: number) => void;
	} = $props();

	const W = $derived(history.wishes);
	// A day without its time (no answer here turns on the minute), and
	// without its year when it's this year's.
	const thisYear = String(new Date().getFullYear());
	const day = (t: string) =>
		formatDay(t.slice(0, 10), {
			year: t.startsWith(thisYear) ? undefined : 'numeric',
			month: 'short',
			day: 'numeric'
		});
	const month = (t: string) => formatDay(t.slice(0, 10), { year: 'numeric', month: 'short' });
	const count = (n: number) => n.toLocaleString(htmlLang());
	const andList = (names: string[]) =>
		new Intl.ListFormat(htmlLang(), { type: 'conjunction' }).format(names);
	const kindWord: Record<StepKind, () => string> = {
		lost: () => m.tr_kind_lost(),
		guarantee: () => m.tr_kind_guarantee(),
		won: () => m.tr_kind_won(),
		radiance: () => m.tr_kind_radiance()
	};
	const kindOf = (i: number) => history.fives.find((f) => f.i === i)?.kind;

	// ── The feed ────────────────────────────────────────────────────────
	/** One row: a wish (Timeline) or a chase (Chases), newest first. */
	type Row = {
		key: number;
		/** The wish a click takes the charts to. */
		to: number;
		name: string;
		n: number;
		tone: 'five' | 'four' | 'weapon' | 'open';
		/** How a 5★ went, beside the number while the row is small. */
		tag?: string;
		/** The day heading its group (Timeline). */
		day?: string;
		/** The enlarged row's lines under the name. */
		lines: string[];
	};
	const cols = $derived(chaseColumns(history));
	const stops = $derived(cursorStops(history));
	/** The chosen chase: the one the wish falls in, else the newest finished. */
	const colAt = $derived.by(() => {
		const k = focus >= 0 ? columnOf(cols, focus) : -1;
		return k >= 0 ? k : defaultColumn(cols);
	});
	/** The cursor's wish, or in the Chases with none chosen, the chosen chase's 5★. */
	const cur = $derived(
		cursorAt(
			stops,
			focus >= 0 && focus < W.length
				? focus
				: view === 'chases'
					? (cols[defaultColumn(cols)]?.to ?? -1)
					: -1
		)
	);

	const banners = (t: string) => {
		const ph = bannerAt('character', t);
		return ph
			? m.tr_on_banners({
					count: ph.five.length,
					names: andList(ph.five),
					version: versionLabel(ph.version)
				})
			: '';
	};
	const wishRows = $derived.by((): Row[] =>
		stops
			.slice()
			.reverse()
			.map((i) => {
				const w = W[i];
				const k = w.star === 5 ? kindOf(i) : undefined;
				return {
					key: i,
					to: i,
					name: w.name,
					n: w.pity,
					tone: w.star === 5 ? 'five' : w.character ? 'four' : 'weapon',
					tag: k ? kindWord[k]() : undefined,
					day: w.time.slice(0, 10),
					lines: [k ? `${day(w.time)} · ${kindWord[k]()}` : day(w.time), banners(w.time)]
				};
			})
	);
	const chaseRows = $derived.by((): Row[] =>
		cols
			.map((c, k): Row => {
				if (c.open)
					return {
						key: k,
						to: c.to,
						name: m.tr_row_open(),
						n: c.total,
						tone: 'open',
						lines: [
							c.lost
								? m.tr_row_open_lost({ lost: c.lost.name, pity: c.lost.pity })
								: m.tr_hd_open({ count: c.total }),
							''
						]
					};
				const top = c.top!;
				const b = bannerAt('character', top.time);
				return {
					key: k,
					to: c.to,
					name: top.name,
					n: c.total,
					tone: 'five',
					tag: kindWord[top.kind](),
					lines: [
						b
							? m.tr_chase_when({ day: day(top.time), version: versionLabel(b.version) })
							: day(top.time),
						c.lost
							? m.tr_chase_lost({ lost: c.lost.name, lostPity: c.lost.pity, pity: top.pity })
							: top.kind === 'radiance'
								? m.tr_chase_radiance({ pity: top.pity })
								: top.kind === 'won'
									? m.tr_chase_won({ pity: top.pity })
									: m.tr_chase_guarantee({ pity: top.pity })
					]
				};
			})
			.reverse()
	);
	const rows = $derived(view === 'chases' ? chaseRows : view === 'timeline' ? wishRows : []);
	const atKey = $derived(view === 'chases' ? colAt : cur);
	const atRow = $derived(rows.find((r) => r.key === atKey));
	/** What a screen reader hears as the chosen row changes. */
	const spoken = $derived(
		atRow ? [`${atRow.name} ${atRow.n}`, ...atRow.lines].filter(Boolean).join('. ') : ''
	);

	// ── Now, and the record ─────────────────────────────────────────────
	const record = $derived(fiftyFiftyRecord(history));
	const span = $derived(
		W.length
			? m.tr_summary({
					count: W.length,
					n: count(W.length),
					first: month(W[0].time),
					last: month(W[W.length - 1].time)
				})
			: ''
	);

	// ── The highlight ───────────────────────────────────────────────────
	const copies = $derived(pick ? copiesOf(history, pick) : []);

	let list = $state<HTMLOListElement>();
	/** The list's height, for a tail that lets the oldest row rise to the pin. */
	let listH = $state(0);
	// Hold the chosen row at the pin (the list's top padding) whenever the
	// choice moves. Scrolling by hand is free until it moves again.
	$effect(() => {
		const el = list;
		const key = atKey;
		void rows;
		if (!el) return;
		const row = el.querySelector<HTMLElement>(`[data-k="${key}"]`);
		if (!row) return;
		el.scrollTop = row.offsetTop - parseFloat(getComputedStyle(el).paddingTop);
	});
</script>

<aside class="ta ctx-dark" aria-label={m.tr_details()}>
	{#if view === 'odds'}
		<header class="ta-read ta-top" aria-live="polite">
			{#if oddsHead}<p class="ta-fig"><Msg parts={oddsHead} tags={{ sentence }} /></p>{/if}
			{#snippet sentence(text: string)}<span class="ta-sentence">{text}</span>{/snippet}
		</header>
	{:else}
		<section class="ta-feed ta-top">
			<h2 class="ta-h">
				{view === 'chases' ? m.tr_view_chases() : m.tr_record_title()}<span
					class="ta-h-n"
					aria-hidden="true">{view === 'chases' ? m.tr_col_wishes() : m.vz_wish_pity()}</span
				>
			</h2>
			<p class="ta-spoken" aria-live="polite">{spoken}</p>
			<ol
				class="ta-list ta-rows"
				bind:this={list}
				bind:clientHeight={listH}
				style:padding-bottom="{listH}px"
			>
				{#each rows as r, k (r.key)}
					<!-- A day heads its rows, except right over the enlarged row, which says it. -->
					{#if r.day && r.day !== rows[k - 1]?.day && r.key !== atKey}
						<li class="ta-session" aria-hidden="true">{day(r.day)}</li>
					{/if}
					<li data-k={r.key}>
						<button
							class="ta-row is-{r.tone}"
							class:is-at={r.key === atKey}
							class:is-chase={view === 'chases'}
							aria-current={r.key === atKey ? 'true' : undefined}
							onclick={() => onFocus(r.to)}
						>
							<span class="ta-top-line">
								{#if pick !== null && r.name === pick}<span class="ta-dot"></span>{/if}
								<span class="ta-name">{r.name}</span>
								{#if r.tag && r.key !== atKey}<span class="ta-how">{r.tag}</span>{/if}
								<span class="ta-n">{r.n}</span>
							</span>
							{#if r.key === atKey}
								{#each r.lines as l, j (j)}<span class="ta-sub" class:ta-sub--how={j === 1}
										>{l}</span
									>{/each}
							{/if}
						</button>
					</li>
				{/each}
			</ol>
		</section>
	{/if}

	<section class="ta-sec">
		<h2 class="ta-h">{m.tr_now()}</h2>
		<dl class="ta-tiles">
			<div class="ta-tile">
				<dd>{history.pity}</dd>
				<dt>{m.vz_wish_pity()}</dt>
			</div>
			<div class="ta-tile">
				<dd class:is-held={history.guaranteed}>
					{history.guaranteed ? m.tr_next_guaranteed() : m.tr_next_fifty()}
				</dd>
				<dt>{m.tr_next_five()}</dt>
			</div>
			{#if history.counter !== null}
				<div class="ta-tile">
					<dd>
						{history.counter}
						<svg class="ta-strips" width="12" height="14" aria-hidden="true">
							{#each [1, 2, 3] as j (j)}
								<rect
									class="ta-strip"
									class:is-on={history.counter >= j}
									x="0"
									y={14 - j * 4 - (j - 1)}
									width="12"
									height="3"
									rx="1"
								/>
							{/each}
						</svg>
					</dd>
					<dt>{m.vz_wish_radiance_counter()}</dt>
				</div>
			{/if}
		</dl>
		{#if view === 'odds' && canFollow}
			<button
				class="btn btn--sm btn--glass ta-follow"
				class:is-active={follow}
				aria-pressed={follow}
				onclick={() => (follow = !follow)}
			>
				<Mark name="log" size={12} />
				{m.tr_odds_follow()}
			</button>
		{/if}
	</section>

	<section class="ta-sec">
		<h2 class="ta-h">{m.tr_record()}</h2>
		<dl class="ta-tiles">
			<div class="ta-tile">
				<dd>{record.won}</dd>
				<dt><span class="ta-sw is-won"></span>{m.tr_record_won()}</dt>
			</div>
			<div class="ta-tile">
				<dd>{record.lost}</dd>
				<dt><span class="ta-sw is-lost"></span>{m.tr_record_lost()}</dt>
			</div>
			<div class="ta-tile">
				<dd>{record.radiance}</dd>
				<dt><span class="ta-sw is-radiance"></span>{m.tr_legend_radiance()}</dt>
			</div>
		</dl>
		{#if record.chases}
			<p class="ta-avg">
				<strong>{Math.round(record.average)}</strong>
				{m.tr_record_average()}
			</p>
		{/if}
		<p class="ta-fine">{span}</p>
	</section>

	{#if view !== 'odds' && pick}
		<section class="ta-sec">
			<h2 class="ta-h ta-h--pick">
				<span class="ta-dot"></span>{pick}
				<span class="ta-count"
					>{copies.length > 7
						? m.tr_copy_count_past_c6({ count: copies.length })
						: m.tr_copy_count({ count: copies.length })}</span
				>
			</h2>
			<ol class="ta-list ta-copies">
				{#each copies as c, k (c.i)}
					<li>
						<button class="ta-row" class:is-at={c.i === cur} onclick={() => onFocus(c.i)}>
							<span class="ta-ord">{k + 1}</span>
							<span class="ta-name">{day(c.time)}</span>
							<span class="ta-how"
								>{c.kind === 'lost'
									? m.tr_copy_lost({ pity: c.pity })
									: c.kind
										? m.tr_copy_five({ kind: kindWord[c.kind](), pity: c.pity })
										: m.tr_copy_four({ pity: c.pity })}</span
							>
						</button>
					</li>
				{/each}
			</ol>
		</section>
	{/if}
</aside>

<style>
	/* 🎛️ The readout's figure, and the room between and around sections.
	   The feed's height (Odds' readout takes the same, so the sections under
	   it sit still between views) and the pin: how far down the chosen row
	   is held, which is the room the newer rows above it fade through. */
	.ta {
		--ta-fig: 2.75rem;
		--ta-feed-h: 20rem;
		--ta-pin: 3.6rem;
		--ta-gap: 1rem;
		--ta-pad: 1rem;
		display: flex;
		flex-direction: column;
		gap: var(--ta-gap);
		min-width: 0;
		padding: var(--ta-pad);
		box-sizing: border-box;
		border-radius: var(--r-sm);
		/* The Planner bench's slate (⚓ Nate 2026-12-14). */
		background: var(--surface);
		font-size: var(--fs-lg);
		line-height: var(--lh-snug);
		color: var(--text);
	}

	/* ── The readout ── */
	.ta-read {
		display: flex;
		flex-direction: column;
		gap: 0.2rem;
	}
	.ta-fig {
		margin: 0 0 0.3rem;
		font-size: var(--ta-fig);
		font-weight: var(--fw-bold);
		line-height: var(--lh-tight);
		font-variant-numeric: tabular-nums;
	}
	.ta-sentence {
		display: block;
		margin-top: 0.2rem;
		font-size: var(--fs-2xl);
		font-weight: var(--fw-semibold);
		line-height: var(--lh-snug);
		color: var(--text);
		font-variant-numeric: normal;
	}
	.ta-top {
		flex: none;
		height: var(--ta-feed-h);
	}

	/* ── The feed ── */
	.ta-feed {
		display: flex;
		flex-direction: column;
		gap: 0.4rem;
		min-height: 0;
		overflow: hidden;
	}
	.ta-spoken {
		position: absolute;
		width: 1px;
		height: 1px;
		margin: -1px;
		overflow: hidden;
		clip-path: inset(50%);
		white-space: nowrap;
	}
	/* Newest first. The top padding is the pin; the bottom lets the oldest
	   row rise to it. Rows above the pin fade out toward the heading.
	   Compound, or `.ta-list`'s reset wins on source order. */
	.ta-list.ta-rows {
		position: relative;
		flex: 1;
		min-height: 0;
		overflow-y: auto;
		overscroll-behavior: contain;
		scrollbar-width: none;
		padding-top: var(--ta-pin);
		padding-inline: 0;
		/* The bottom padding is the list's own height, set inline. */
		mask-image: linear-gradient(
			to bottom,
			transparent 0,
			#000 var(--ta-pin),
			#000 calc(100% - 1.5rem),
			transparent 100%
		);
	}
	.ta-rows .ta-row {
		flex-direction: column;
		align-items: stretch;
		gap: 0.1rem;
	}
	.ta-top-line {
		display: flex;
		align-items: baseline;
		gap: 0.5rem;
		min-width: 0;
	}
	/* The chosen row, enlarged: the name and number large, then its lines.
	   A Timeline row is always two lines under its name; a chase's second
	   line keeps room for two, so the row's height never changes. */
	.ta-row.is-at {
		padding-block: 0.4rem 0.5rem;
	}
	.ta-row.is-at .ta-top-line {
		font-size: var(--fs-2xl);
		font-weight: var(--fw-semibold);
	}
	.ta-sub {
		overflow: hidden;
		font-size: var(--fs-sm);
		font-weight: normal;
		color: var(--muted);
		text-overflow: ellipsis;
		white-space: nowrap;
	}
	.ta-row.is-at .ta-sub:first-of-type {
		color: var(--text);
	}
	.ta-row.is-chase .ta-sub--how {
		display: -webkit-box;
		min-height: calc(2em * var(--lh-snug));
		-webkit-box-orient: vertical;
		-webkit-line-clamp: 2;
		line-clamp: 2;
		white-space: normal;
	}
	.ta-row.is-open {
		color: var(--muted);
	}

	/* ── Sections ── */
	.ta-sec {
		display: flex;
		flex-direction: column;
		gap: 0.55rem;
		min-width: 0;
		padding-top: var(--ta-gap);
		border-top: 1px solid var(--frame-line);
	}
	.ta-h {
		display: flex;
		align-items: baseline;
		gap: 0.45rem;
		margin: 0;
		font-size: var(--fs-md);
		font-weight: var(--fw-semibold);
		color: var(--muted);
	}
	.ta-h--pick {
		align-items: center;
		font-size: var(--fs-xl);
		color: var(--text);
	}
	/* The list's number column named over it, at the rows' inset. */
	.ta-h-n {
		margin-left: auto;
		padding-right: 0.45rem;
		font-size: var(--fs-sm);
		font-weight: normal;
		color: var(--muted);
	}
	.ta-count {
		font-size: var(--fs-md);
		font-weight: normal;
		color: var(--muted);
		font-variant-numeric: tabular-nums;
	}

	/* Figures as tiles: the number first and large, its name under it. */
	.ta-tiles {
		display: grid;
		grid-template-columns: repeat(3, minmax(0, 1fr));
		gap: 0.5rem;
		margin: 0;
	}
	.ta-tile {
		display: flex;
		flex-direction: column;
		gap: 0.15rem;
		min-width: 0;
	}
	.ta-tile dd {
		display: flex;
		align-items: center;
		gap: 0.35rem;
		margin: 0;
		font-size: var(--fs-4xl);
		font-weight: var(--fw-bold);
		line-height: var(--lh-tight);
		font-variant-numeric: tabular-nums;
	}
	.ta-tile dd.is-held {
		color: var(--accent);
	}
	.ta-tile dt {
		display: flex;
		align-items: center;
		gap: 0.35rem;
		font-size: var(--fs-sm);
		color: var(--muted);
	}
	.ta-strip {
		fill: color-mix(in srgb, var(--wish-guarantee) 22%, transparent);
	}
	.ta-strip.is-on {
		fill: var(--wish-guarantee);
	}
	/* The record's swatches are the Chases' bar colors. */
	.ta-sw {
		flex: none;
		width: 8px;
		height: 8px;
		border-radius: 2px;
	}
	.ta-sw.is-won {
		background: var(--wish-won);
	}
	.ta-sw.is-lost {
		background: var(--wish-lost);
	}
	.ta-sw.is-radiance {
		background: linear-gradient(
			135deg,
			var(--wish-radiance-from),
			var(--wish-radiance-mid),
			var(--wish-radiance-to)
		);
	}
	.ta-avg {
		margin: 0;
		color: var(--muted);
	}
	.ta-avg strong {
		color: var(--text);
		font-size: var(--fs-2xl);
		font-variant-numeric: tabular-nums;
	}
	.ta-follow {
		align-self: flex-start;
	}
	.ta-fine {
		margin: 0;
		font-size: var(--fs-sm);
		color: var(--muted);
	}

	/* ── Lists ── */
	.ta-list {
		display: flex;
		flex-direction: column;
		margin: 0;
		padding: 0;
		list-style: none;
	}
	.ta-row {
		display: flex;
		align-items: baseline;
		gap: 0.5rem;
		width: 100%;
		padding: 0.2rem 0.45rem;
		box-sizing: border-box;
		border: none;
		border-radius: var(--r-sm);
		background: transparent;
		color: var(--text);
		font: inherit;
		text-align: left;
		cursor: pointer;
		transition: background-color var(--t-snap);
	}
	.ta-row:hover {
		background: color-mix(in srgb, var(--text) 7%, transparent);
	}
	.ta-row.is-at {
		background: var(--sel-fill);
		box-shadow: inset 2px 0 0 var(--accent);
	}
	.ta-row.is-four .ta-top-line {
		color: var(--wish-four);
	}
	.ta-row.is-weapon .ta-top-line {
		color: color-mix(in srgb, var(--wish-four) 60%, var(--muted));
	}
	.ta-row.is-five .ta-top-line {
		color: var(--wish-won);
		font-weight: var(--fw-semibold);
	}
	.ta-name {
		flex: 1;
		min-width: 0;
		overflow: hidden;
		text-overflow: ellipsis;
		white-space: nowrap;
	}
	.ta-ord,
	.ta-n {
		font-variant-numeric: tabular-nums;
	}
	.ta-ord {
		min-width: 1.3em;
		color: var(--muted);
	}
	.ta-how {
		font-size: var(--fs-sm);
		font-weight: normal;
		color: var(--muted);
		white-space: nowrap;
	}
	.ta-session {
		padding: 0.55rem 0.45rem 0.15rem;
		font-size: var(--fs-sm);
		color: var(--muted);
	}
	.ta-session:first-child {
		padding-top: 0;
	}
	.ta-dot {
		flex: none;
		align-self: center;
		width: 6px;
		height: 6px;
		border-radius: var(--r-round);
		background: var(--accent);
	}
	/* A long road (Xingqiu's twelve) scrolls on its own, so the record keeps its room. */
	.ta-copies {
		position: relative;
		max-height: 9.5rem;
		overflow-y: auto;
		overscroll-behavior: contain;
		flex: none;
	}

	/* Fitted beside the chart (the Tracker's 1024px), the box is the row's
	   height and the record takes what's left, scrolling inside. */
	@media (min-width: 1024px) {
		.ta {
			height: 100%;
			overflow-y: auto;
		}
		/* The feed takes the box's spare height, so Now and the record sit
		   at its foot in every view. */
		.ta-top {
			flex: 1 1 0;
			height: auto;
			min-height: var(--ta-feed-h);
		}
	}
</style>
