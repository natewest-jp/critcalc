<!-- The Overview (docs/design/wish-history-plan.md §6, ⚓ Nate 2026-12-15):
	 the Tracker's first view, a dashboard. One stat to a small square of
	 sheer glass, grouped under kickers on night, in the order a player asks:
	 where the history stands now, how lucky it has been (each figure beside
	 the model's expectation), and its records. Under them, on night, one
	 small chart per full view, each answering one question by itself and
	 opening its view. Nothing else is boxed (⚓ Nate 2026-12-15: render on
	 night, and keep glass faint). The numbers come from `readouts.ts`, so the
	 share card can read the same ones. -->
<script lang="ts">
	import { m } from '$lib/paraglide/messages';
	import { htmlLang } from '$lib/i18n/locale';
	import { siteSettings } from '$lib/stores';
	import { getAvatar, hasAvatar } from '$lib/utils/getAvatar';
	import FateGradient from './FateGradient.svelte';
	import { characterIdOf } from './portraits';
	import type { CharacterHistory } from './history';
	import { BANNERS, dropPmf } from './wish';
	import { formatDay } from '$lib/i18n/dates';
	import { bannerAt, versionLabel } from './banners';
	import type { Chase } from './history';
	import {
		chaseColumns,
		chaseExtremes,
		fiftyFiftyRecord,
		luck,
		MODEL_CHASE,
		nextFeatured,
		nextFive,
		type Col
	} from './readouts';
	import { RING_COLOR } from './marks';

	type FullView = 'odds' | 'chases' | 'timeline';
	let {
		history,
		span,
		onOpen
	}: {
		history: CharacterHistory;
		/** The history's size and span, as one line. */
		span: string;
		onOpen: (v: FullView) => void;
	} = $props();

	const uid = $props.id();
	const gradient = `${uid}-fate`;

	// 🎛️ The small charts: how many chases and wishes they show, and their height.
	const MINI = { chases: 10, wishes: 200, height: 132 };

	const lang = $derived(htmlLang());
	const one = (n: number) => n.toLocaleString(lang, { maximumFractionDigits: 1 });
	const HARD = BANNERS.character.hard;

	// ── The tiles ─────────────────────────────────────────────────────────
	const next = $derived(nextFive(history));
	const l = $derived(luck(history));
	const record = $derived(fiftyFiftyRecord(history));
	const counterWords = $derived(
		history.counter === null
			? ''
			: history.counter === 3
				? m.tr_ov_counter_full()
				: m.tr_ov_counter_to_full({ counter: history.counter, count: 3 - history.counter })
	);
	const extremes = $derived(chaseExtremes(history));
	const thisYear = String(new Date().getFullYear());
	/** Who a record chase was for, and when it ended. */
	const chaseWhen = (c: Chase) => {
		const t = c.top.time;
		const day = formatDay(t.slice(0, 10), {
			year: t.startsWith(thisYear) ? undefined : 'numeric',
			month: 'short',
			day: 'numeric'
		});
		const b = bannerAt('character', t);
		return b ? m.tr_chase_when({ day, version: versionLabel(b.version) }) : day;
	};
	const avatar = (name: string, size: 'circle' | 'full' = 'circle') => {
		const id = characterIdOf(name);
		return id && hasAvatar(id) ? getAvatar(id, $siteSettings.useNewOutfits, size) : null;
	};

	// ── The small charts ──────────────────────────────────────────────────
	let oddsW = $state(0);
	let chasesW = $state(0);
	let timeW = $state(0);
	const H = MINI.height;
	/** Room under a chart for its labels. */
	const FOOT = 18;

	/**
	 * Odds: where the next 5★ lands, by pity. The pulls already made are
	 * behind the mark; ahead of it, the chance of each pity being the one.
	 */
	const odds = $derived.by(() => {
		const w = Math.max(0, oddsW);
		if (!w) return null;
		const pmf = dropPmf(BANNERS.character, history.pity);
		const peak = Math.max(...pmf);
		const x = (p: number) => (p / HARD) * w;
		const y = (v: number) => H - FOOT - (v / peak) * (H - FOOT - 8);
		let d = `M${x(history.pity)},${y(0)}`;
		for (let k = 1; k < pmf.length; k++) {
			const p = history.pity + k;
			d += `L${x(p - 1)},${y(pmf[k])}L${x(p)},${y(pmf[k])}`;
		}
		d += `L${x(HARD)},${y(0)}Z`;
		return { d, mark: x(history.pity), base: y(0), w };
	});

	/** Chases: the newest columns, bust on bar, as the full view draws them. */
	const chaseCols = $derived(chaseColumns(history).slice(-MINI.chases));
	const BUST = 26;
	const chases = $derived.by(() => {
		const w = Math.max(0, chasesW);
		if (!w) return null;
		const max = Math.max(90, ...chaseCols.map((c) => c.total));
		const top = BUST + 4;
		const cw = w / MINI.chases;
		const bw = Math.min(BUST - 2, cw - 6);
		const y = (v: number) => H - FOOT - (v / max) * (H - FOOT - top);
		return { cw, bw, y, line90: y(90), base: y(0), x0: w - chaseCols.length * cw };
	});
	const barTop = (c: Col) => (c.open ? undefined : c.top!.kind);

	/** Timeline: the last wishes' pity, each 5★ a dot in how it went. */
	const recent = $derived(history.wishes.slice(-MINI.wishes));
	const timeline = $derived.by(() => {
		const w = Math.max(0, timeW);
		if (!w || !recent.length) return null;
		const n = recent.length;
		const x = (k: number) => 4 + (k / Math.max(1, n - 1)) * (w - 8);
		const y = (p: number) => H - FOOT - (p / HARD) * (H - FOOT - 8);
		let d = '';
		recent.forEach((wi, k) => {
			d += `${k ? 'L' : 'M'}${x(k)},${y(wi.pity)}`;
			if (wi.star === 5) d += `M${x(k)},${y(0)}`;
		});
		const kinds = new Map(history.fives.map((f) => [f.i, f.kind]));
		const dots = recent
			.map((wi, k) => ({ x: x(k), y: y(wi.pity), kind: kinds.get(wi.i) }))
			.filter((p) => p.kind);
		return { d, dots, base: y(0), line90: y(HARD) };
	});
</script>

<div class="ov">
	<div class="ov-groups">
		<section class="ov-group" style:--ov-n={history.counter === null ? 2 : 3}>
			<h2 class="kicker">{m.tr_now()}</h2>
			<div class="ov-sq ctx-glass">
				<p class="ov-fig">{history.pity}</p>
				<p class="ov-label">{m.tr_ov_pity()}</p>
				<p class="ov-vs">{m.tr_ov_to_hard({ count: HARD - history.pity })}</p>
			</div>
			<div class="ov-sq ctx-glass">
				<p class="ov-fig ov-fig--word" class:is-held={next !== 'fifty'}>
					{next === 'guaranteed'
						? m.tr_next_guaranteed()
						: next === 'radiance'
							? m.tr_next_radiance()
							: m.tr_next_fifty()}
				</p>
				<p class="ov-label">{m.tr_next_five()}</p>
				<p class="ov-vs">
					{m.tr_ov_featured_chance({ chance: Math.round(nextFeatured(history) * 100) })}
				</p>
			</div>
			{#if history.counter !== null}
				<div class="ov-sq ctx-glass">
					<p class="ov-fig">
						{history.counter}<svg class="ov-strips" width="14" height="22" aria-hidden="true">
							{#each [1, 2, 3] as j (j)}
								<rect
									class="ov-strip"
									class:is-on={history.counter >= j}
									x="0"
									y={22 - j * 6 - (j - 1) * 2}
									width="14"
									height="5"
									rx="1"
								/>
							{/each}
						</svg>
					</p>
					<p class="ov-label">{m.vz_wish_radiance_counter()}</p>
					<p class="ov-vs">{counterWords}</p>
				</div>
			{/if}
		</section>

		<section class="ov-group" style:--ov-n="3">
			<h2 class="kicker">{m.tr_ov_luck()}</h2>
			<div class="ov-sq ctx-glass">
				<p class="ov-fig">{l.pity.fives ? one(l.pity.average) : '–'}</p>
				<p class="ov-label">{m.tr_ov_avg_pity()}</p>
				<p class="ov-vs">
					{m.tr_ov_avg_pity_vs({ expected: one(l.pity.expected), count: l.pity.fives })}
				</p>
			</div>
			<div class="ov-sq ctx-glass">
				<p class="ov-fig">{record.chases ? one(record.average) : '–'}</p>
				<p class="ov-label">{m.tr_record_average()}</p>
				<p class="ov-vs">{m.tr_ov_lost_vs({ expected: one(MODEL_CHASE) })}</p>
			</div>
			<div class="ov-sq ctx-glass">
				<p class="ov-fig">{m.tr_ov_lost_of({ lost: l.fifty.lost, rolled: l.fifty.rolled })}</p>
				<p class="ov-label">{m.tr_ov_lost()}</p>
				<p class="ov-vs">{m.tr_ov_lost_vs({ expected: one(l.fifty.expected) })}</p>
			</div>
		</section>

		<section class="ov-group" style:--ov-n={extremes ? 3 : 1}>
			<h2 class="kicker">{m.tr_ov_history()}</h2>
			<div class="ov-sq ctx-glass">
				<p class="ov-fig">{history.fives.length}</p>
				<p class="ov-label">{m.tr_ov_fives({ count: history.fives.length })}</p>
				<p class="ov-vs">{span}</p>
			</div>
			{#if extremes}
				{#each [{ c: extremes.quickest, label: m.tr_ov_quickest() }, { c: extremes.longest, label: m.tr_ov_longest() }] as r (r.label)}
					{@const src = avatar(r.c.top.name)}
					<div class="ov-sq ctx-glass">
						<p class="ov-fig">{r.c.total}</p>
						<p class="ov-label">{r.label}</p>
						<p class="ov-vs ov-who">
							{#if src}<img {src} alt="" width="24" height="24" />{/if}
							<span><strong>{r.c.top.name}</strong><br />{chaseWhen(r.c)}</span>
						</p>
					</div>
				{/each}
			{/if}
		</section>
	</div>

	<div class="ov-charts">
		<button
			class="ov-card"
			onclick={() => onOpen('odds')}
			aria-label={m.tr_ov_open({ view: m.tr_view_odds() })}
		>
			<span class="ov-card-h">{m.tr_view_odds()}</span>
			<span class="ov-q">{m.tr_ov_odds_q()}</span>
			<span class="ov-plot" bind:clientWidth={oddsW}>
				{#if odds}
					<svg width={odds.w} height={H} aria-hidden="true">
						<path class="ov-pmf" d={odds.d} />
						<line class="ov-base" x1="0" x2={odds.w} y1={odds.base} y2={odds.base} />
						<line class="ov-mark" x1={odds.mark} x2={odds.mark} y1="4" y2={odds.base} />
						{#if odds.mark > 24}<text class="ov-ax" x="0" y={H - 4}>0</text>{/if}
						<text class="ov-ax" x={odds.w} y={H - 4} text-anchor="end">{HARD}</text>
						<text
							class="ov-ax is-mark"
							x={odds.mark}
							y={H - 4}
							text-anchor={odds.mark < 20 ? 'start' : odds.mark > odds.w - 20 ? 'end' : 'middle'}
							>{history.pity}</text
						>
					</svg>
				{/if}
			</span>
		</button>

		<button
			class="ov-card"
			onclick={() => onOpen('chases')}
			aria-label={m.tr_ov_open({ view: m.tr_view_chases() })}
		>
			<span class="ov-card-h">{m.tr_view_chases()}</span>
			<span class="ov-q">{m.tr_ov_chases_q({ count: chaseCols.length })}</span>
			<span class="ov-plot" bind:clientWidth={chasesW}>
				{#if chases}
					{@const c = chases}
					<svg width={chasesW} height={H} aria-hidden="true">
						<defs><FateGradient id={gradient} /></defs>
						<line class="ov-grid" x1="0" x2={chasesW} y1={c.line90} y2={c.line90} />
						<line class="ov-base" x1="0" x2={chasesW} y1={c.base} y2={c.base} />
						{#each chaseCols as col, k (col.from)}
							{@const cx = c.x0 + c.cw * (k + 0.5)}
							{@const lostTop = col.lost ? c.y(col.lost.pity) : c.base}
							{#if col.lost}
								<rect
									class="ov-lost"
									x={cx - c.bw / 2}
									y={lostTop}
									width={c.bw}
									height={c.base - lostTop}
								/>
							{/if}
							{#if col.open}
								<rect
									class="ov-open"
									x={cx - c.bw / 2 + 0.5}
									y={Math.min(c.y(col.total), lostTop - 4)}
									width={c.bw - 1}
									height={Math.max(4, lostTop - c.y(col.total) - (col.lost ? 2 : 0))}
								/>
							{:else}
								<rect
									class="ov-top is-{barTop(col)}"
									style:fill={barTop(col) === 'radiance' ? `url(#${gradient})` : undefined}
									x={cx - c.bw / 2}
									y={c.y(col.total)}
									width={c.bw}
									height={Math.max(1, lostTop - c.y(col.total) - (col.lost ? 2 : 0))}
									rx="1.5"
								/>
								{@const bust = avatar(col.top!.name, 'full')}
								{#if bust}
									<image
										href={bust}
										x={cx - BUST / 2}
										y={c.y(col.total) - BUST - 2}
										width={BUST}
										height={BUST}
										preserveAspectRatio="xMidYMax meet"
									/>
								{/if}
							{/if}
							<text class="ov-ax" class:is-open={col.open} x={cx} y={H - 4} text-anchor="middle"
								>{col.total}</text
							>
						{/each}
					</svg>
				{/if}
			</span>
		</button>

		<button
			class="ov-card"
			onclick={() => onOpen('timeline')}
			aria-label={m.tr_ov_open({ view: m.tr_view_timeline() })}
		>
			<span class="ov-card-h">{m.tr_view_timeline()}</span>
			<span class="ov-q">{m.tr_ov_timeline_q({ count: recent.length })}</span>
			<span class="ov-plot" bind:clientWidth={timeW}>
				{#if timeline}
					{@const t = timeline}
					<svg width={timeW} height={H} aria-hidden="true">
						<defs><FateGradient id="{gradient}-t" /></defs>
						<line class="ov-grid" x1="0" x2={timeW} y1={t.line90} y2={t.line90} />
						<line class="ov-base" x1="0" x2={timeW} y1={t.base} y2={t.base} />
						<path class="ov-line" d={t.d} />
						{#each t.dots as p, k (k)}
							<circle
								cx={p.x}
								cy={p.y}
								r="4"
								fill={p.kind === 'radiance'
									? `url(#${gradient}-t)`
									: RING_COLOR[p.kind as Exclude<typeof p.kind, 'radiance' | undefined>]}
							/>
						{/each}
						<text class="ov-ax" x="0" y={t.line90 + 12}>{HARD}</text>
					</svg>
				{/if}
			</span>
		</button>
	</div>
</div>

<style>
	/* 🎛️ A stat's square, the glass it stands on, and the room between. */
	.ov {
		--ov-sq: 10.5rem;
		--ov-glass: var(--glass-sheer);
		--ov-gap: 0.75rem;
		--ov-group-gap: 2.25rem;
		display: flex;
		flex-direction: column;
		gap: 2rem;
		min-width: 0;
		container-type: inline-size;
	}
	.ov-groups {
		display: flex;
		flex-wrap: wrap;
		gap: 1.75rem var(--ov-group-gap);
	}
	/* A group is its kicker over its squares, as many columns as squares. */
	.ov-group {
		display: grid;
		grid-template-columns: repeat(var(--ov-n), var(--ov-sq));
		gap: var(--ov-gap);
		align-content: start;
	}
	.ov-group .kicker {
		grid-column: 1 / -1;
		font-size: var(--fs-md);
	}
	/* A phone: two squares to a row, sharing the width. */
	@container (max-width: 36rem) {
		.ov-groups {
			flex-direction: column;
		}
		.ov-group {
			grid-template-columns: repeat(2, minmax(0, 1fr));
		}
		/* A group's odd last square (the kicker is its first child) runs the
		   row, rather than standing alone. */
		.ov-sq:last-child:nth-child(even) {
			grid-column: span 2;
			aspect-ratio: auto;
			min-height: 8rem;
		}
	}
	.ov-sq {
		display: flex;
		flex-direction: column;
		gap: 0.2rem;
		min-width: 0;
		aspect-ratio: 1;
		box-sizing: border-box;
		padding: 0.85rem 0.95rem;
		border-radius: var(--r-sm);
		background: var(--ov-glass);
		color: var(--text);
	}
	.ov-sq p {
		margin: 0;
	}
	.ov-fig {
		display: flex;
		align-items: center;
		gap: 0.5rem;
		font-size: var(--fs-4xl);
		font-weight: var(--fw-bold);
		line-height: var(--lh-tight);
		font-variant-numeric: tabular-nums;
	}
	.ov-fig--word {
		font-size: var(--fs-2xl);
		font-weight: var(--fw-semibold);
		line-height: var(--lh-snug);
	}
	.ov-fig.is-held {
		color: var(--accent);
	}
	.ov-label {
		font-size: var(--fs-md);
		font-weight: var(--fw-semibold);
		line-height: var(--lh-snug);
	}
	/* The comparison sits at the square's foot. */
	.ov-sq .ov-vs {
		margin-top: auto;
		padding-top: 0.4rem;
		font-size: var(--fs-sm);
		line-height: var(--lh-snug);
		color: var(--muted);
	}
	.ov-who {
		display: flex;
		align-items: center;
		gap: 0.45rem;
	}
	.ov-who img {
		flex: none;
		border-radius: var(--r-round);
	}
	.ov-who strong {
		color: var(--text);
		font-weight: var(--fw-semibold);
	}
	.ov-strips {
		flex: none;
	}
	.ov-strip {
		fill: color-mix(in srgb, var(--wish-guarantee) 22%, transparent);
	}
	.ov-strip.is-on {
		fill: var(--wish-guarantee);
	}
	.ov-charts {
		display: grid;
		gap: var(--ov-group-gap);
		grid-template-columns: 1fr;
	}
	@container (min-width: 48rem) {
		.ov-charts {
			grid-template-columns: repeat(3, minmax(0, 1fr));
		}
	}

	/* ── The small charts: each a door to its view ── */
	/* On night at rest; the glass comes up under the pointer. */
	.ov-card {
		display: flex;
		flex-direction: column;
		align-items: stretch;
		gap: 0.2rem;
		min-width: 0;
		margin: -0.75rem;
		padding: 0.75rem;
		border: 0;
		border-radius: var(--r-sm);
		background: transparent;
		font: inherit;
		color: var(--text);
		text-align: start;
		cursor: pointer;
		transition:
			background-color var(--t-snap),
			box-shadow var(--t-snap);
	}
	@media (hover: hover) {
		.ov-card:hover {
			background: var(--ov-glass);
		}
	}
	.ov-card:focus-visible {
		outline: 1.5px solid var(--accent);
		outline-offset: 2px;
	}
	.ov-card-h {
		font-size: var(--fs-lg);
		font-weight: var(--fw-semibold);
	}
	.ov-q {
		font-size: var(--fs-sm);
		color: var(--chart-ink);
	}
	.ov-plot {
		display: block;
		margin-top: 0.5rem;
		min-width: 0;
	}
	.ov-plot svg {
		display: block;
	}
	.ov-pmf {
		fill: color-mix(in srgb, var(--wish-guarantee) 55%, transparent);
	}
	.ov-mark {
		stroke: var(--accent);
		stroke-width: 2;
	}
	.ov-base {
		stroke: var(--chart-rule);
	}
	.ov-grid {
		stroke: var(--chart-grid);
		stroke-dasharray: 1 5;
	}
	.ov-ax {
		fill: var(--chart-dim);
		font-size: 11px;
		font-variant-numeric: tabular-nums;
	}
	.ov-ax.is-mark {
		fill: var(--accent);
		font-weight: var(--fw-semibold);
	}
	.ov-ax.is-open {
		opacity: 0.6;
	}
	.ov-lost {
		fill: var(--wish-lost);
	}
	.ov-top {
		fill: var(--wish-guarantee);
	}
	.ov-top.is-won {
		fill: var(--wish-won);
	}
	.ov-open {
		fill: color-mix(in srgb, var(--wish-guarantee) 16%, transparent);
		stroke: var(--chart-ink);
		stroke-dasharray: 3 3;
	}
	.ov-line {
		fill: none;
		stroke: var(--wish-guarantee);
		stroke-width: 1.25;
		stroke-linejoin: round;
	}
</style>
