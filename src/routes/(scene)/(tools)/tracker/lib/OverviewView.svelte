<!-- The Overview (docs/design/wish-history-plan.md §6, ⚓ Nate 2026-12-15):
	 the Tracker's first view, a dashboard. Glass tiles answer what a player
	 asks first, in order: where the history stands now, how lucky it has
	 been (pity and the 50/50s, apart, each beside the model's expectation),
	 and what it pulled. Under them, one small chart per full view, each
	 answering one question by itself and opening its view. The numbers come
	 from `readouts.ts`, so the share card can read the same ones. -->
<script lang="ts">
	import { m } from '$lib/paraglide/messages';
	import { htmlLang } from '$lib/i18n/locale';
	import { siteSettings } from '$lib/stores';
	import { getAvatar, hasAvatar } from '$lib/utils/getAvatar';
	import FateGradient from './FateGradient.svelte';
	import { characterIdOf } from './portraits';
	import type { CharacterHistory } from './history';
	import { BANNERS, dropPmf } from './wish';
	import {
		chaseColumns,
		fiftyFiftyRecord,
		luck,
		nextFive,
		pulledCharacters,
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
	const fives = $derived(pulledCharacters(history).filter((p) => p.star === 5));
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
	<div class="ov-tiles">
		<section class="panel ov-tile ov-now" aria-labelledby="{uid}-now">
			<h2 class="kicker" id="{uid}-now">{m.tr_now()}</h2>
			<p class="readout-head ov-fig">
				{history.pity}<span class="readout-sentence">{m.tr_ov_pity()}</span>
			</p>
			<p class="ov-vs">{m.tr_ov_to_hard({ count: HARD - history.pity })}</p>
			<dl class="ov-pairs">
				<div>
					<dt>{m.tr_next_five()}</dt>
					<dd class:is-held={next !== 'fifty'}>
						{next === 'guaranteed'
							? m.tr_next_guaranteed()
							: next === 'radiance'
								? m.tr_next_radiance()
								: m.tr_next_fifty()}
					</dd>
				</div>
			</dl>
			{#if counterWords}
				<p class="ov-counter">
					<svg class="ov-strips" width="12" height="14" aria-hidden="true">
						{#each [1, 2, 3] as j (j)}
							<rect
								class="ov-strip"
								class:is-on={(history.counter ?? 0) >= j}
								x="0"
								y={14 - j * 4 - (j - 1)}
								width="12"
								height="3"
								rx="1"
							/>
						{/each}
					</svg>
					{counterWords}
				</p>
			{/if}
		</section>

		<section class="panel ov-tile ov-luck" aria-labelledby="{uid}-luck">
			<h2 class="kicker" id="{uid}-luck">{m.tr_ov_luck()}</h2>
			<div class="ov-luck-pair">
				<div>
					<p class="readout-head ov-fig">
						{l.pity.fives ? one(l.pity.average) : '–'}<span class="readout-sentence"
							>{m.tr_ov_avg_pity()}</span
						>
					</p>
					<p class="ov-vs">
						{m.tr_ov_avg_pity_vs({ expected: one(l.pity.expected), count: l.pity.fives })}
					</p>
				</div>
				<div>
					<p class="readout-head ov-fig">
						{m.tr_ov_lost_of({ lost: l.fifty.lost, rolled: l.fifty.rolled })}<span
							class="readout-sentence">{m.tr_ov_lost()}</span
						>
					</p>
					<p class="ov-vs">{m.tr_ov_lost_vs({ expected: one(l.fifty.expected) })}</p>
					<ul class="ov-chips">
						<li><span class="ov-sw is-won"></span>{m.tr_record_won()} {record.won}</li>
						<li><span class="ov-sw is-lost"></span>{m.tr_record_lost()} {record.lost}</li>
						<li>
							<span class="ov-sw is-radiance"></span>{m.tr_legend_radiance()}
							{record.radiance}
						</li>
					</ul>
				</div>
			</div>
		</section>

		<section class="panel ov-tile ov-haul" aria-labelledby="{uid}-haul">
			<h2 class="kicker" id="{uid}-haul">{m.tr_ov_haul()}</h2>
			<p class="readout-head ov-fig">
				{history.fives.length}<span class="readout-sentence"
					>{m.tr_ov_fives({ count: history.fives.length })}</span
				>
			</p>
			<ul class="ov-faces">
				{#each fives as f (f.name)}
					{@const src = avatar(f.name)}
					<li title={f.name}>
						{#if src}<img {src} alt={f.name} width="40" height="40" />{:else}<span class="ov-blank"
								>{f.name.slice(0, 1)}</span
							>{/if}
						<span class="ov-c">C{Math.min(6, f.copies - 1)}</span>
					</li>
				{/each}
			</ul>
			<p class="ov-vs">{span}</p>
		</section>
	</div>

	<div class="ov-charts">
		<button
			class="panel ov-card"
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
			class="panel ov-card"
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
			class="panel ov-card"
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
	/* 🎛️ The tiles' least width before they wrap, and the room between. */
	.ov {
		--ov-tile-min: 15rem;
		--ov-gap: 1rem;
		display: flex;
		flex-direction: column;
		gap: var(--ov-gap);
		min-width: 0;
		container-type: inline-size;
	}
	.ov-tiles,
	.ov-charts {
		display: grid;
		align-items: start;
		gap: var(--ov-gap);
		grid-template-columns: 1fr;
	}
	/* Now, Luck (two figures, twice as wide), and Pulled; then three charts. */
	@container (min-width: 40rem) {
		.ov-tiles {
			grid-template-columns: 1fr 1fr;
		}
		.ov-luck {
			grid-column: span 2;
			grid-row: 2;
		}
		.ov-charts {
			grid-template-columns: 1fr 1fr 1fr;
		}
	}
	@container (min-width: 64rem) {
		.ov-tiles {
			grid-template-columns: 1fr 2fr 1.25fr;
		}
		.ov-luck {
			grid-column: auto;
			grid-row: auto;
		}
	}
	.ov-tile {
		align-content: start;
		color: var(--text);
	}
	.ov-fig {
		display: flex;
		flex-wrap: wrap;
		align-items: baseline;
		column-gap: 0.6rem;
	}
	.ov-fig .readout-sentence {
		color: var(--text);
	}
	.ov-vs {
		margin: 0;
		font-size: var(--fs-md);
		color: var(--muted);
	}
	.ov-luck-pair {
		display: grid;
		grid-template-columns: repeat(auto-fit, minmax(13rem, 1fr));
		gap: 0.75rem 1.5rem;
	}
	.ov-luck-pair > div {
		display: grid;
		gap: 0.3rem;
		align-content: start;
	}
	.ov-pairs {
		margin: 0.2rem 0 0;
		display: flex;
		gap: 1.5rem;
	}
	.ov-pairs dt {
		font-size: var(--fs-sm);
		color: var(--muted);
	}
	.ov-pairs dd {
		margin: 0;
		font-size: var(--fs-2xl);
		font-weight: var(--fw-semibold);
	}
	.ov-pairs dd.is-held {
		color: var(--accent);
	}
	.ov-counter {
		display: flex;
		align-items: center;
		gap: 0.5rem;
		margin: 0;
		font-size: var(--fs-md);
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
	.ov-chips {
		display: flex;
		flex-wrap: wrap;
		gap: 0.25rem 1rem;
		margin: 0.2rem 0 0;
		padding: 0;
		list-style: none;
		font-size: var(--fs-sm);
		font-variant-numeric: tabular-nums;
	}
	.ov-chips li {
		display: inline-flex;
		align-items: center;
		gap: 0.35rem;
	}
	.ov-sw {
		width: 9px;
		height: 9px;
		border-radius: 2px;
	}
	.ov-sw.is-won {
		background: var(--wish-won);
	}
	.ov-sw.is-lost {
		background: var(--wish-lost);
	}
	.ov-sw.is-radiance {
		background: linear-gradient(
			135deg,
			var(--wish-radiance-from),
			var(--wish-radiance-mid),
			var(--wish-radiance-to)
		);
	}
	.ov-faces {
		display: flex;
		flex-wrap: wrap;
		gap: 0.5rem;
		margin: 0.2rem 0 0;
		padding: 0;
		list-style: none;
	}
	.ov-faces li {
		display: grid;
		justify-items: center;
		gap: 0.1rem;
	}
	.ov-faces img,
	.ov-blank {
		width: 40px;
		height: 40px;
		border-radius: var(--r-round);
	}
	.ov-blank {
		display: grid;
		place-items: center;
		background: var(--wish-lost);
		font-weight: var(--fw-semibold);
	}
	.ov-c {
		font-size: var(--fs-sm);
		font-variant-numeric: tabular-nums;
	}

	/* ── The small charts: each a door to its view ── */
	.ov-card {
		display: flex;
		flex-direction: column;
		align-items: stretch;
		gap: 0.2rem;
		min-width: 0;
		border: 0;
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
			background: var(--glass-hover);
			box-shadow: inset 0 0 0 1px var(--glass-ring);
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
		color: var(--muted);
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
