<!-- The Overview (docs/design/wish-history-plan.md §6, ⚓ Nate 2026-12-15):
	 the Tracker's first view, a dashboard. A bento of tiles that fills the
	 tool's height on a desk and reflows to six columns, then two, below it,
	 so no size leaves a field of empty night. Each tile is a size container,
	 so its figure grows with it, and each chart draws to its tile: the
	 Chases show as many chases as fit, the Timeline as many wishes.

	 Now is the hero, with Odds' curve under it (the same question: where the
	 next 5★ lands), and is Odds' door. Beside it, the pity each other
	 banner holds, a row to a banner. Then the wishes made, the two luck
	 figures on tracks with the model's tick (one idiom, one legend line),
	 wishes per featured 5★ with the shortest and longest chases on its
	 track, and the Chases and the Timeline, on night until pointed at.
	 Stats sit on sheer glass; nothing is grouped under a kicker, which
	 stays off night (⚓ Nate 2026-12-15). The numbers come from
	 `readouts.ts`, so the share card reads the same ones. -->
<script lang="ts">
	import { m } from '$lib/paraglide/messages';
	import { htmlLang } from '$lib/i18n/locale';
	import { formatDay } from '$lib/i18n/dates';
	import { siteSettings } from '$lib/stores';
	import { getAvatar, hasAvatar } from '$lib/utils/getAvatar';
	import type { WishLog } from '$lib/storage/wishLog';
	import FateGradient from './FateGradient.svelte';
	import LuckTrack from './LuckTrack.svelte';
	import { characterIdOf } from './portraits';
	import type { CharacterHistory } from './history';
	import { BANNERS, dropPmf } from './wish';
	import { RING_COLOR } from './marks';
	import {
		chaseColumns,
		chaseExtremes,
		fiftyFiftyRecord,
		logTotals,
		luck,
		MODEL_CHASE,
		nextFeatured,
		nextFive,
		otherBanners,
		type BannerNow,
		type Col
	} from './readouts';

	type FullView = 'odds' | 'chases' | 'timeline';
	let {
		history,
		log,
		onOpen
	}: {
		history: CharacterHistory;
		log: WishLog | null;
		onOpen: (v: FullView) => void;
	} = $props();

	const uid = $props.id();
	const gradient = `${uid}-fate`;

	/**
	 * 🎛️ The charts' density: the least width a chase's column takes (so a
	 * wider tile shows more chases), the most it takes when a short history
	 * has fewer chases than fit, and the width each wish takes in the
	 * Timeline (so a wider tile shows more wishes).
	 */
	const DENSITY = { chaseCol: 44, chaseColMax: 88, wishPx: 3 };

	const lang = $derived(htmlLang());
	const one = (n: number) => n.toLocaleString(lang, { maximumFractionDigits: 1 });
	const count = (n: number) => n.toLocaleString(lang);
	const month = (t: string) => formatDay(t.slice(0, 10), { year: 'numeric', month: 'short' });
	const HARD = BANNERS.character.hard;

	// ── The figures ───────────────────────────────────────────────────────
	const next = $derived(nextFive(history));
	const l = $derived(luck(history));
	const record = $derived(fiftyFiftyRecord(history));
	const totals = $derived(logTotals(log));
	const wishes = $derived(totals?.wishes ?? history.wishes.length);
	const extremes = $derived(chaseExtremes(history));
	/** The other banners the player has wished on; with none, the tile is gone. */
	const others = $derived(otherBanners(log));
	const bannerName = (b: BannerNow['banner']) =>
		b === 'weapon'
			? m.tr_ov_weapon()
			: b === 'standard'
				? m.tr_ov_standard()
				: m.tr_ov_chronicled();
	const counterWords = $derived(
		history.counter === null
			? ''
			: history.counter === 3
				? m.tr_ov_counter_full()
				: m.tr_ov_counter_to_full({ count: 3 - history.counter })
	);
	const avatar = (name: string, size: 'circle' | 'full' = 'circle') => {
		const id = characterIdOf(name);
		return id && hasAvatar(id) ? getAvatar(id, $siteSettings.useNewOutfits, size) : null;
	};
	/** The faces on the wishes-per-featured track: one, with a single chase. */
	const ends = $derived.by(() => {
		const x = extremes;
		if (!x) return [];
		const end = (c: typeof x.quickest, label: string) => ({
			at: c.total,
			n: c.total,
			name: c.top.name,
			src: avatar(c.top.name),
			label
		});
		return x.quickest === x.longest
			? [end(x.longest, m.tr_ov_longest())]
			: [end(x.quickest, m.tr_ov_shortest()), end(x.longest, m.tr_ov_longest())];
	});

	// ── The charts, each drawn to its measured box ────────────────────────
	let oddsW = $state(0);
	let oddsH = $state(0);
	let chasesW = $state(0);
	let chasesH = $state(0);
	let timeW = $state(0);
	let timeH = $state(0);
	/** Room under a chart for its numbers. */
	const FOOT = 18;

	/**
	 * Odds: where the next 5★ lands, by pity. The pulls already made are
	 * behind the mark; ahead of it, the chance of each pity being the one.
	 */
	const odds = $derived.by(() => {
		const w = oddsW;
		const h = oddsH;
		if (!w || !h) return null;
		const pmf = dropPmf(BANNERS.character, history.pity);
		const peak = Math.max(...pmf);
		const x = (p: number) => (p / HARD) * w;
		const y = (v: number) => h - FOOT - (v / peak) * (h - FOOT - 6);
		let d = `M${x(history.pity)},${y(0)}`;
		for (let k = 1; k < pmf.length; k++) {
			const p = history.pity + k;
			d += `L${x(p - 1)},${y(pmf[k])}L${x(p)},${y(pmf[k])}`;
		}
		d += `L${x(HARD)},${y(0)}Z`;
		return { d, mark: x(history.pity), base: y(0) };
	});

	/** Chases: as many of the newest as the tile's width holds, bust on bar. */
	const allCols = $derived(chaseColumns(history));
	const fitCols = $derived(Math.max(4, Math.floor(chasesW / DENSITY.chaseCol) || 10));
	const chaseCols = $derived(allCols.slice(-fitCols));
	const chases = $derived.by(() => {
		const w = chasesW;
		const h = chasesH;
		if (!w || !h) return null;
		const max = Math.max(90, ...chaseCols.map((c) => c.total));
		const cw = Math.min(DENSITY.chaseColMax, w / Math.max(1, chaseCols.length));
		const bust = Math.min(cw * 0.86, 56);
		const bw = Math.min(bust - 4, cw - 6);
		const top = bust + 4;
		const y = (v: number) => h - FOOT - (v / max) * (h - FOOT - top);
		return { cw, bw, bust, y, line90: y(90), base: y(0), x0: w - chaseCols.length * cw };
	});
	const barTop = (c: Col) => (c.open ? undefined : c.top!.kind);

	/** Timeline: as many of the last wishes as the tile's width holds. */
	const recent = $derived(
		history.wishes.slice(-Math.max(60, Math.floor(timeW / DENSITY.wishPx) || 200))
	);
	const timeline = $derived.by(() => {
		const w = timeW;
		const h = timeH;
		if (!w || !h || !recent.length) return null;
		const n = recent.length;
		const x = (k: number) => 5 + (k / Math.max(1, n - 1)) * (w - 10);
		const y = (p: number) => h - FOOT - (p / HARD) * (h - FOOT - 8);
		let d = '';
		recent.forEach((wi, k) => {
			d += `${k ? 'L' : 'M'}${x(k)},${y(wi.pity)}`;
			if (wi.star === 5) d += `M${x(k)},${y(0)}`;
		});
		const kinds = new Map(history.fives.map((f) => [f.i, f.kind]));
		const dots = recent
			.map((wi, k) => ({ x: x(k), y: y(wi.pity), kind: kinds.get(wi.i) }))
			.filter((p) => p.kind);
		const fours = recent
			.map((wi, k) => ({ x: x(k), y: y(wi.pity), four: wi.star === 4 }))
			.filter((p) => p.four);
		return { d, dots, fours, base: y(0), line90: y(HARD) };
	});
	const dotFill = (kind: string | undefined) =>
		kind === 'radiance'
			? `url(#${gradient}-t)`
			: RING_COLOR[kind as Exclude<keyof typeof RING_COLOR, 'four'>];
</script>

<div class="ov">
	<div class="ov-grid" class:has-others={others.length > 0}>
		<!-- Now, with Odds' curve under it: the door to Odds. -->
		<button
			class="ov-tile ov-now ctx-glass is-door"
			onclick={() => onOpen('odds')}
			aria-label={m.tr_ov_open({ view: m.tr_view_odds() })}
		>
			<span class="ov-head">
				<span class="ov-fig ov-fig--hero">{history.pity}</span>
				<span class="ov-label">{m.tr_ov_pity()}</span>
				<span class="ov-sub">{m.tr_ov_to_hard({ count: HARD - history.pity })}</span>
			</span>
			<span class="ov-facts">
				<span class="ov-fact">
					<span class="ov-fact-k">{m.tr_next_five()}</span>
					<span class="ov-fact-v" class:is-held={next !== 'fifty'}
						>{next === 'guaranteed'
							? m.tr_next_guaranteed()
							: next === 'radiance'
								? m.tr_next_radiance()
								: m.tr_next_fifty()}</span
					>
					<span class="ov-sub"
						>{m.tr_ov_featured_chance({ chance: Math.round(nextFeatured(history) * 100) })}</span
					>
				</span>
				{#if history.counter !== null}
					<span class="ov-fact">
						<span class="ov-fact-k">{m.vz_wish_radiance_counter()}</span>
						<span class="ov-fact-v"
							>{history.counter}<svg class="ov-strips" width="14" height="22" aria-hidden="true">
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
							</svg></span
						>
						<span class="ov-sub">{counterWords}</span>
					</span>
				{/if}
			</span>
			<span class="ov-cap"><strong>{m.tr_view_odds()}</strong> {m.tr_ov_odds_q()}</span>
			<span class="ov-plot ov-plot--odds" bind:clientWidth={oddsW} bind:clientHeight={oddsH}>
				{#if odds}
					<svg width={oddsW} height={oddsH} aria-hidden="true">
						<path class="ov-pmf" d={odds.d} />
						<line class="ov-base" x1="0" x2={oddsW} y1={odds.base} y2={odds.base} />
						<line class="ov-mark" x1={odds.mark} x2={odds.mark} y1="2" y2={odds.base} />
						{#if odds.mark > 24}<text class="ov-ax" x="0" y={oddsH - 4}>0</text>{/if}
						<text class="ov-ax" x={oddsW} y={oddsH - 4} text-anchor="end">{HARD}</text>
						<text
							class="ov-ax is-mark"
							x={odds.mark}
							y={oddsH - 4}
							text-anchor={odds.mark < 20 ? 'start' : odds.mark > oddsW - 20 ? 'end' : 'middle'}
							>{history.pity}</text
						>
					</svg>
				{/if}
			</span>
		</button>

		<!-- The other banners' Now: pity on a track that ends at hard pity. -->
		{#if others.length}
			<section class="ov-tile ov-others ctx-glass">
				<p class="ov-label">{m.tr_ov_others()}</p>
				<ul class="ov-rows">
					{#each others as b (b.banner)}
						<li class="ov-row">
							<span class="ov-fig ov-fig--row">{b.pity}</span>
							<span class="ov-row-name">{bannerName(b.banner)}</span>
							<span class="ov-sub">{m.tr_ov_to_hard({ count: b.left })}</span>
							<span class="ov-bar" aria-hidden="true"
								><span style:width="{Math.min(1, b.pity / b.hard) * 100}%"></span></span
							>
						</li>
					{/each}
				</ul>
			</section>
		{/if}

		<!-- Every wish made, on every banner (⚓ Nate's tile). -->
		<section class="ov-tile ov-wish ctx-glass">
			<p class="ov-fig ov-fig--big">{count(wishes)}</p>
			<p class="ov-label">{m.tr_ov_wishes({ count: wishes })}</p>
			{#if totals}
				<p class="ov-sub">
					{m.tr_ov_span({ first: month(totals.first), last: month(totals.last) })}
				</p>
			{/if}
			<p class="ov-also">
				<span class="ov-fig ov-fig--small">{history.fives.length}</span>
				<span class="ov-label">{m.tr_ov_fives({ count: history.fives.length })}</span>
			</p>
		</section>

		<section class="ov-tile ov-pity ctx-glass">
			<p class="ov-fig">{l.pity.fives ? one(l.pity.average) : '–'}</p>
			<p class="ov-label">{m.tr_ov_avg_pity()}</p>
			{#if l.pity.fives}
				<div class="ov-track">
					<LuckTrack
						max={HARD}
						fill={[{ to: l.pity.average, paint: 'you' }]}
						tick={l.pity.expected}
						tickLabel={one(l.pity.expected)}
					/>
				</div>
			{/if}
		</section>

		<section class="ov-tile ov-won ctx-glass">
			<p class="ov-fig">{m.tr_ov_of({ n: l.fifty.won, total: l.fifty.rolled })}</p>
			<p class="ov-label">{m.tr_ov_won()}</p>
			{#if l.fifty.rolled}
				<div class="ov-track">
					<LuckTrack
						max={l.fifty.rolled}
						fill={[
							{ to: l.fifty.radiance, paint: 'radiance' },
							{ to: l.fifty.won, paint: 'won' }
						]}
						tick={l.fifty.rolled - l.fifty.expected}
						tickLabel={one(l.fifty.rolled - l.fifty.expected)}
					/>
				</div>
				<ul class="ov-key">
					<li><span class="ov-sw is-won"></span>{m.tr_legend_won()} {record.won}</li>
					{#if record.radiance}
						<li>
							<span class="ov-sw is-radiance"></span>{m.tr_legend_radiance()}
							{record.radiance}
						</li>
					{/if}
				</ul>
			{/if}
		</section>

		<section class="ov-tile ov-feat ctx-glass">
			<div class="ov-feat-head">
				<p class="ov-fig">{record.chases ? one(record.average) : '–'}</p>
				<p class="ov-label">{m.tr_record_average()}</p>
			</div>
			{#if extremes}
				<div class="ov-track ov-track--feat">
					<LuckTrack
						max={Math.max(180, extremes.longest.total)}
						fill={[{ to: record.average, paint: 'you' }]}
						tick={MODEL_CHASE}
						tickLabel={one(MODEL_CHASE)}
						{ends}
					/>
				</div>
			{/if}
			<p class="ov-sub ov-legend">{m.tr_ov_tick()}</p>
		</section>

		<button
			class="ov-tile ov-chases is-door is-night"
			onclick={() => onOpen('chases')}
			aria-label={m.tr_ov_open({ view: m.tr_view_chases() })}
		>
			<span class="ov-cap"
				><strong>{m.tr_view_chases()}</strong>
				{m.tr_ov_chases_q({ count: chaseCols.length })}</span
			>
			<span class="ov-plot" bind:clientWidth={chasesW} bind:clientHeight={chasesH}>
				{#if chases}
					{@const c = chases}
					<svg width={chasesW} height={chasesH} aria-hidden="true">
						<defs><FateGradient id={gradient} /></defs>
						<line class="ov-grid-line" x1="0" x2={chasesW} y1={c.line90} y2={c.line90} />
						<line class="ov-base" x1="0" x2={chasesW} y1={c.base} y2={c.base} />
						{#each chaseCols as col, k (col.from)}
							{@const cx = c.x0 + c.cw * (k + 0.5)}
							{@const lostTop = col.lost ? c.y(col.lost.pity) : c.base}
							{@const gap = col.lost ? 2 : 0}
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
									y={Math.min(c.y(col.total), lostTop - gap - 4)}
									width={c.bw - 1}
									height={Math.max(4, lostTop - gap - c.y(col.total))}
								/>
							{:else}
								{@const bust = avatar(col.top!.name, 'full')}
								<rect
									class="ov-top is-{barTop(col)}"
									style:fill={barTop(col) === 'radiance' ? `url(#${gradient})` : undefined}
									x={cx - c.bw / 2}
									y={c.y(col.total)}
									width={c.bw}
									height={Math.max(1, lostTop - gap - c.y(col.total))}
									rx="1.5"
								/>
								{#if bust}
									<image
										href={bust}
										x={cx - c.bust / 2}
										y={c.y(col.total) - c.bust - 2}
										width={c.bust}
										height={c.bust}
										preserveAspectRatio="xMidYMax meet"
									/>
								{/if}
							{/if}
							<text
								class="ov-ax"
								class:is-open={col.open}
								x={cx}
								y={chasesH - 4}
								text-anchor="middle">{col.total}</text
							>
						{/each}
					</svg>
				{/if}
			</span>
		</button>

		<button
			class="ov-tile ov-time is-door is-night"
			onclick={() => onOpen('timeline')}
			aria-label={m.tr_ov_open({ view: m.tr_view_timeline() })}
		>
			<span class="ov-cap"
				><strong>{m.tr_view_timeline()}</strong>
				{m.tr_ov_timeline_q({ count: recent.length })}</span
			>
			<span class="ov-plot" bind:clientWidth={timeW} bind:clientHeight={timeH}>
				{#if timeline}
					{@const t = timeline}
					<svg width={timeW} height={timeH} aria-hidden="true">
						<defs><FateGradient id="{gradient}-t" /></defs>
						<line class="ov-grid-line" x1="0" x2={timeW} y1={t.line90} y2={t.line90} />
						<line class="ov-base" x1="0" x2={timeW} y1={t.base} y2={t.base} />
						<path class="ov-line" d={t.d} />
						{#each t.fours as p, k (k)}
							<circle class="ov-four" cx={p.x} cy={p.y} r="2" />
						{/each}
						{#each t.dots as p, k (k)}
							<circle cx={p.x} cy={p.y} r="4" fill={dotFill(p.kind)} />
						{/each}
						<text class="ov-ax" x="0" y={t.line90 + 12}>{HARD}</text>
					</svg>
				{/if}
			</span>
		</button>
	</div>
</div>

<style>
	/* 🎛️ The room between tiles, a stat tile's glass, the other banners' track,
	   and the rows' least heights on a desk (they grow to fill the tool's
	   height). */
	.ov {
		--ov-gap: 0.85rem;
		--ov-glass: var(--glass-sheer);
		--ov-bar: 6px;
		--ov-row-stats: 12rem;
		--ov-row-feat: 9.5rem;
		--ov-row-charts: 13rem;
		display: flex;
		flex-direction: column;
		min-width: 0;
		min-height: 100%;
		container-type: inline-size;
	}

	/* ── The bento ── Two columns on a phone, six below the desk, twelve on
	   it, where the rows also stretch to the tool's height. */
	.ov-grid {
		flex: 1;
		display: grid;
		gap: var(--ov-gap);
		grid-template-columns: repeat(2, minmax(0, 1fr));
		grid-template-areas:
			'now now'
			'wish wish'
			'pity won'
			'feat feat'
			'chases chases'
			'time time';
	}
	.ov-grid.has-others {
		grid-template-areas:
			'now now'
			'others others'
			'wish wish'
			'pity won'
			'feat feat'
			'chases chases'
			'time time';
	}
	@container (min-width: 36rem) {
		.ov-grid {
			grid-template-columns: repeat(6, minmax(0, 1fr));
			grid-template-areas:
				'now now now wish wish wish'
				'now now now won won won'
				'pity pity feat feat feat feat'
				'chases chases chases chases chases chases'
				'time time time time time time';
		}
		.ov-grid.has-others {
			grid-template-areas:
				'now now now wish wish wish'
				'now now now others others others'
				'pity pity pity won won won'
				'feat feat feat feat feat feat'
				'chases chases chases chases chases chases'
				'time time time time time time';
		}
	}
	@container (min-width: 60rem) {
		.ov-grid {
			grid-template-columns: repeat(12, minmax(0, 1fr));
			grid-template-rows:
				minmax(var(--ov-row-stats), 1fr) minmax(var(--ov-row-feat), 0.8fr)
				minmax(var(--ov-row-charts), 1.25fr);
			grid-template-areas:
				'now now now now wish wish wish pity pity won won won'
				'now now now now feat feat feat feat feat feat feat feat'
				'chases chases chases chases chases chases chases time time time time time';
		}
		.ov-grid.has-others {
			grid-template-areas:
				'now now now now wish wish wish pity pity won won won'
				'now now now now others others others feat feat feat feat feat'
				'chases chases chases chases chases chases chases time time time time time';
		}
	}
	.ov-now {
		grid-area: now;
	}
	.ov-others {
		grid-area: others;
	}
	.ov-wish {
		grid-area: wish;
	}
	.ov-pity {
		grid-area: pity;
	}
	.ov-won {
		grid-area: won;
	}
	.ov-feat {
		grid-area: feat;
	}
	.ov-chases {
		grid-area: chases;
		min-height: var(--ov-row-charts);
	}
	.ov-time {
		grid-area: time;
		min-height: var(--ov-row-charts);
	}

	/* ── A tile ── Its own container, so its figure scales with it. */
	.ov-tile {
		display: flex;
		flex-direction: column;
		gap: 0.25rem;
		min-width: 0;
		min-height: 0;
		box-sizing: border-box;
		margin: 0;
		padding: 1rem 1.15rem;
		border: 0;
		border-radius: var(--r-sm);
		background: var(--ov-glass);
		color: var(--text);
		font: inherit;
		text-align: start;
		container-type: inline-size;
	}
	.ov-tile p {
		margin: 0;
	}
	/* The charts stand on night; their glass comes up under the pointer. */
	.ov-tile.is-night {
		background: transparent;
	}
	.is-door {
		cursor: pointer;
		transition: background-color var(--t-snap);
	}
	@media (hover: hover) {
		.is-door:hover {
			background: var(--glass-panel);
		}
		.ov-tile.is-door.is-night:hover {
			background: var(--ov-glass);
		}
	}
	.is-door:focus-visible {
		outline: 1.5px solid var(--accent);
		outline-offset: 2px;
	}

	/* ── Figures ── 🎛️ Each figure's size follows its tile's width, held
	   between a floor and a ceiling. */
	.ov-fig {
		display: flex;
		align-items: center;
		gap: 0.5rem;
		font-size: clamp(2.5rem, 19cqi, 5.5rem);
		font-weight: var(--fw-bold);
		line-height: 1;
		letter-spacing: var(--ls-tight);
		font-variant-numeric: tabular-nums;
	}
	.ov-fig--hero {
		font-size: clamp(4rem, 30cqi, 10rem);
	}
	.ov-fig--big {
		font-size: clamp(3rem, 22cqi, 7rem);
	}
	.ov-fig--small {
		font-size: var(--fs-3xl);
	}
	.ov-label {
		font-size: var(--fs-lg);
		font-weight: var(--fw-semibold);
		line-height: var(--lh-snug);
	}
	.ov-sub {
		font-size: var(--fs-sm);
		line-height: var(--lh-snug);
		color: var(--muted);
	}
	.ov-head {
		display: flex;
		flex-direction: column;
		gap: 0.3rem;
	}
	/* What's below a figure sits at the tile's foot. */
	.ov-tile .ov-track,
	.ov-tile .ov-also {
		margin-top: auto;
		padding-top: 0.75rem;
	}
	.ov-also {
		display: flex;
		align-items: baseline;
		gap: 0.5rem;
	}
	.ov-feat {
		display: grid;
		grid-template-columns: minmax(0, auto) minmax(0, 1fr);
		grid-template-rows: 1fr auto;
		column-gap: 2.5rem;
		align-items: end;
	}
	.ov-feat-head {
		display: flex;
		flex-direction: column;
		gap: 0.25rem;
		max-width: var(--ov-feat-head, 15rem);
	}
	.ov-tile .ov-track--feat {
		padding-top: 0;
	}
	.ov-tile .ov-legend {
		grid-column: 1 / -1;
		margin-top: 0.6rem;
	}
	/* Narrow, the track goes under the figure. */
	@container (max-width: 34rem) {
		.ov-feat {
			grid-template-columns: minmax(0, 1fr);
		}
		.ov-tile .ov-track--feat {
			padding-top: 0.75rem;
		}
	}

	/* Beside the other banners on a smaller desk, the figure's half gives way,
	   so the shortest and longest chases' captions keep clear of each other.
	   Set on the tile and handed down: what's inside it would answer this
	   query with the tile's own width. */
	@container (min-width: 60rem) and (max-width: 90rem) {
		.has-others .ov-feat {
			--ov-feat-head: 9rem;
			--ov-feat-fig: clamp(2.5rem, 13cqi, 5.5rem);
			column-gap: 1.5rem;
		}
	}
	.ov-feat .ov-fig {
		font-size: var(--ov-feat-fig, clamp(2.5rem, 19cqi, 5.5rem));
	}

	/* ── Now ── */
	.ov-facts {
		display: flex;
		flex-wrap: wrap;
		gap: 0.75rem 2rem;
		margin-top: 0.85rem;
	}
	.ov-fact {
		display: flex;
		flex-direction: column;
		gap: 0.15rem;
		min-width: 9rem;
		max-width: 16rem;
	}
	.ov-fact-k {
		font-size: var(--fs-sm);
		color: var(--muted);
	}
	.ov-fact-v {
		display: flex;
		align-items: center;
		gap: 0.4rem;
		font-size: var(--fs-2xl);
		font-weight: var(--fw-semibold);
		line-height: var(--lh-tight);
		font-variant-numeric: tabular-nums;
	}
	.ov-fact-v.is-held {
		color: var(--accent);
	}
	.ov-strip {
		fill: color-mix(in srgb, var(--wish-guarantee) 22%, transparent);
	}
	.ov-strip.is-on {
		fill: var(--wish-guarantee);
	}

	/* ── The other banners ── A row to a banner, spread over the tile's height:
	   the figure, the banner and the pulls left, then the track under them. */
	.ov-rows {
		flex: 1;
		display: flex;
		flex-direction: column;
		justify-content: space-evenly;
		gap: 0.6rem;
		margin: 0.4rem 0 0;
		padding: 0;
		list-style: none;
	}
	.ov-row {
		display: grid;
		grid-template-columns: 2.6ch minmax(0, 1fr) auto;
		align-items: baseline;
		column-gap: 0.6rem;
		font-size: var(--fs-3xl);
	}
	.ov-tile .ov-fig--row {
		font-size: 1em;
	}
	.ov-row-name {
		font-size: var(--fs-lg);
		font-weight: var(--fw-semibold);
	}
	.ov-bar {
		grid-column: 1 / -1;
		height: var(--ov-bar);
		margin-top: 0.3rem;
		overflow: hidden;
		border-radius: var(--r-round);
		background: color-mix(in srgb, var(--wish-guarantee) 16%, transparent);
	}
	.ov-bar > span {
		display: block;
		height: 100%;
		border-radius: inherit;
		background: var(--wish-guarantee);
	}

	/* ── The 50/50s' key ── */
	.ov-key {
		display: flex;
		flex-wrap: wrap;
		gap: 0.2rem 1rem;
		margin: 0.35rem 0 0;
		padding: 0;
		list-style: none;
		font-size: var(--fs-sm);
		color: var(--muted);
		font-variant-numeric: tabular-nums;
	}
	.ov-key li {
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
	.ov-sw.is-radiance {
		background: linear-gradient(
			135deg,
			var(--wish-radiance-from),
			var(--wish-radiance-mid),
			var(--wish-radiance-to)
		);
	}

	/* ── The charts ── */
	.ov-cap {
		font-size: var(--fs-sm);
		color: var(--chart-ink);
	}
	.ctx-glass .ov-cap {
		margin-top: 1rem;
		color: var(--muted);
	}
	.ov-cap strong {
		margin-right: 0.4rem;
		font-size: var(--fs-lg);
		font-weight: var(--fw-semibold);
		color: var(--text);
	}
	/* Measured, then drawn to fit: `contain: size` with a floor, so a redraw
	   never ratchets the tile taller (.claude/rules/visualizers.md). */
	.ov-plot {
		display: block;
		flex: 1;
		min-width: 0;
		min-height: 7rem;
		margin-top: 0.5rem;
		contain: size;
	}
	.ov-plot--odds {
		min-height: 6rem;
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
	.ov-grid-line {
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
	.ov-four {
		fill: var(--wish-four);
	}
	.ov-line {
		fill: none;
		stroke: var(--wish-guarantee);
		stroke-width: 1.25;
		stroke-linejoin: round;
	}
</style>
