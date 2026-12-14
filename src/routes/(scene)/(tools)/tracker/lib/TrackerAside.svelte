<!-- The Tracker's side column: the same box in every view, so the frame
	 never changes shape, and the one place the eye goes for an answer
	 (⚓ Nate 2026-12-14: the readout moved in, and the box given weight).
	 From the top: the view's readout (Odds' chance, the chosen chase, the
	 cursor's wish), where the history stands now, the 50/50 record, the
	 highlighted character's copies, and the record of every 4★ and 5★,
	 which follows the cursor. A wish named here is a button that takes the
	 charts to it. The Planner bench's material: `ctx-dark` on its `--surface`. -->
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
	/** How a 5★ went, as the legends say it, for a line of its own. */
	const kindKey: Record<StepKind, () => string> = {
		lost: () => m.tr_key_lost(),
		guarantee: () => m.tr_key_guarantee(),
		won: () => m.tr_legend_won(),
		radiance: () => m.tr_legend_radiance()
	};
	const kindOf = (i: number) => history.fives.find((f) => f.i === i)?.kind;

	// ── The readout ─────────────────────────────────────────────────────
	type Read = { figure: number; unit?: string; sentence: string; lines: string[] };
	const cols = $derived(chaseColumns(history));
	const chase = $derived.by((): Read | null => {
		const k = focus >= 0 ? columnOf(cols, focus) : -1;
		const c = cols[k >= 0 ? k : defaultColumn(cols)];
		if (!c) return null;
		if (c.open) {
			const n = history.open!.wishes;
			return {
				figure: n,
				sentence: c.lost
					? m.tr_hd_open_held({ count: n, lost: c.lost.name })
					: m.tr_hd_open({ count: n }),
				lines: []
			};
		}
		const top = c.top!;
		const b = bannerAt('character', top.time);
		const how = c.lost
			? m.tr_chase_lost({ lost: c.lost.name, lostPity: c.lost.pity, pity: top.pity })
			: top.kind === 'radiance'
				? m.tr_chase_radiance({ pity: top.pity })
				: top.kind === 'won'
					? m.tr_chase_won({ pity: top.pity })
					: m.tr_chase_guarantee({ pity: top.pity });
		return {
			figure: c.total,
			sentence: m.tr_hd_chase({ count: c.total, name: top.name }),
			lines: [
				how,
				b
					? m.tr_chase_when({ day: day(top.time), version: versionLabel(b.version) })
					: day(top.time)
			]
		};
	});

	const stops = $derived(cursorStops(history));
	/** The record's row: the cursor's wish, or in the Chases with none chosen, the chosen chase's 5★. */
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
	const wish = $derived.by((): Read | null => {
		const w = W[cur];
		if (!w) return null;
		const k = w.star === 5 ? kindOf(w.i) : undefined;
		const ph = bannerAt('character', w.time);
		return {
			figure: w.pity,
			unit: m.tr_pity_unit(),
			sentence: m.tr_hd_wish({ name: w.name, day: day(w.time) }),
			lines: [
				k ? kindKey[k]() : '',
				ph
					? m.tr_on_banners({
							count: ph.five.length,
							names: andList(ph.five),
							version: versionLabel(ph.version)
						})
					: ''
			].filter(Boolean)
		};
	});
	const read = $derived(view === 'chases' ? chase : view === 'timeline' ? wish : null);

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

	// ── Every 4★ and 5★, each session under its own line ────────────────
	type Pull = {
		i: number;
		name: string;
		star: number;
		character: boolean;
		pity: number;
		head?: string;
	};
	const pulls = $derived.by(() => {
		const out: Pull[] = [];
		let last = '';
		for (const i of stops) {
			const w = W[i];
			const d = W[i].time.slice(0, 10);
			out.push({
				i,
				name: w.name,
				star: w.star,
				character: w.character,
				pity: w.pity,
				head: d !== last ? day(d) : undefined
			});
			last = d;
		}
		return out;
	});
	let list = $state<HTMLOListElement>();
	// Keep the cursor's row in view as the charts move.
	$effect(() => {
		const el = list;
		const i = cur;
		if (!el) return;
		requestAnimationFrame(() => {
			const row = el.querySelector<HTMLElement>(`[data-i="${i}"]`);
			if (!row) return;
			const top = row.offsetTop;
			if (top < el.scrollTop + 24 || top + row.offsetHeight > el.scrollTop + el.clientHeight - 24)
				el.scrollTop = top - el.clientHeight / 2;
		});
	});
</script>

<aside class="ta ctx-dark" aria-label={m.tr_details()}>
	<header class="ta-read" aria-live="polite">
		{#if view === 'odds' && oddsHead}
			<p class="ta-fig"><Msg parts={oddsHead} tags={{ sentence }} /></p>
		{:else if read}
			<p class="ta-fig">
				{read.figure}{#if read.unit}<span class="ta-unit">{read.unit}</span>{/if}<span
					class="ta-sentence">{read.sentence}</span
				>
			</p>
			{#each read.lines as l, k (k)}<p class="ta-line" class:ta-lead={k === 0}>{l}</p>{/each}
		{/if}
		{#snippet sentence(text: string)}<span class="ta-sentence">{text}</span>{/snippet}
	</header>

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

	{#if view !== 'odds'}
		<section class="ta-sec ta-sec--record">
			<h2 class="ta-h">
				{m.tr_record_title()}<span class="ta-h-n" aria-hidden="true">{m.vz_wish_pity()}</span>
			</h2>
			<ol class="ta-list ta-pulls" bind:this={list}>
				{#each pulls as p (p.i)}
					{#if p.head}<li class="ta-session" aria-hidden="true">{p.head}</li>{/if}
					<li data-i={p.i}>
						<button
							class="ta-row"
							class:is-five={p.star === 5}
							class:is-four={p.star === 4 && p.character}
							class:is-weapon={p.star === 4 && !p.character}
							class:is-at={p.i === cur}
							onclick={() => onFocus(p.i)}
						>
							{#if pick !== null && p.name === pick}<span class="ta-dot"></span>{/if}
							<span class="ta-name">{p.name}</span>
							{#if p.star === 5}
								{@const k = kindOf(p.i)}
								{#if k}<span class="ta-how">{kindWord[k]()}</span>{/if}
							{/if}
							<span class="ta-n">{p.pity}</span>
						</button>
					</li>
				{/each}
			</ol>
		</section>
	{/if}
</aside>

<style>
	/* 🎛️ The readout's figure, and the room between and around sections. */
	.ta {
		--ta-fig: 2.75rem;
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
	/* The figure's unit ("77 pity"), in the sentence's size on the figure's line. */
	.ta-unit {
		margin-left: 0.3em;
		font-size: var(--fs-2xl);
		font-weight: var(--fw-semibold);
		color: var(--text);
	}
	.ta-line {
		margin: 0;
		color: var(--muted);
	}
	.ta-line.ta-lead {
		color: var(--text);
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
	.ta-row.is-four {
		color: var(--wish-four);
	}
	.ta-row.is-weapon {
		color: color-mix(in srgb, var(--wish-four) 60%, var(--muted));
	}
	.ta-row.is-five {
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
	.ta-pulls {
		position: relative;
		max-height: 22rem;
		overflow-y: auto;
		overscroll-behavior: contain;
	}

	/* Fitted beside the chart (the Tracker's 1024px), the box is the row's
	   height and the record takes what's left, scrolling inside. */
	@media (min-width: 1024px) {
		.ta {
			height: 100%;
			overflow-y: auto;
		}
		.ta-sec--record {
			flex: 1 1 auto;
			min-height: 10rem;
		}
		.ta-pulls {
			flex: 1;
			min-height: 0;
			max-height: none;
		}
	}
</style>
