<!-- The Overview (docs/design/wish-history-plan.md §6, ⚓ Nate 2026-12-15):
	 the Tracker's first view, a dashboard that answers in the order a player
	 asks: when the next featured 5★ is likely, how lucky they have been, then
	 the history.

	 One sheet of glass holds the first question, and is Odds' door: pity, the
	 chance the next 5★ is the featured character, and the curve, with each
	 spike's pulls and chance written beside it. Everything else stands on
	 night, kept tidy by alignment rather than boxes: every row splits at one
	 column, the luck tracks share a left edge, and each tile has one inset.

	 Two figure sizes, `--ov-t1` and `--ov-t2`, for the two ranks Nate gave
	 the figures; both follow the view's width, so equals always match. The
	 numbers come from `readouts.ts`, so the share card reads the same ones. -->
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
	import { BANNERS } from './wish';
	import { liftClear } from './lift';
	import { AVATAR_R, RING } from './marks';
	import RingAvatar from './RingAvatar.svelte';
	import {
		chaseColumns,
		chaseExtremes,
		fiftyFiftyRecord,
		landings,
		logTotals,
		luck,
		MODEL_CHASE,
		nextFeatured,
		nextFeaturedPmf,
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
		/** Open a full view, on a banner of its own where the door names one. */
		onOpen: (v: FullView, banner?: BannerNow['banner']) => void;
	} = $props();

	const uid = $props.id();
	const gradient = `${uid}-fate`;

	/**
	 * 🎛️ The charts' density: the least width a chase's column takes (so a
	 * wider tile shows more chases), the most it takes when a short history
	 * has fewer chases than fit, and the width each wish takes in the
	 * Timeline (so a wider tile shows more wishes).
	 */
	const DENSITY = { chaseCol: 44, chaseColMax: 88, wishPx: 2 };

	const lang = $derived(htmlLang());
	/**
	 * A luck figure, to the nearest wish (⚓ Nate 2026-12-15); its fill and its
	 * tick stand at the exact values, so a near tie still shows.
	 */
	const whole = (n: number) => Math.round(n).toLocaleString(lang);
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
	const chance = $derived(nextFeatured(history));
	const spikes = $derived(landings(history));
	const range = (a: number, b: number) => (a === b ? count(a) : `${count(a)}–${count(b)}`);
	/** A chance in whole percent: 100 only when it is certain. */
	const percent = (p: number) => (p > 1 - 1e-9 ? 100 : Math.min(99, Math.round(p * 100)));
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
	 * Odds: the chance each pull from now brings the next featured 5★. Each
	 * spike is painted as the Chases would paint that outcome: the 50/50 won,
	 * a likely Radiance, or the guarantee.
	 */
	const odds = $derived.by(() => {
		const w = oddsW;
		const h = oddsH;
		if (!w || !h) return null;
		const pmf = nextFeaturedPmf(history);
		const max = pmf.length - 1;
		const peak = Math.max(...pmf);
		const x = (n: number) => (n / max) * w;
		const y = (v: number) => h - FOOT - (v / peak) * (h - FOOT - 4);
		const area = (from: number, to: number) => {
			let d = `M${x(from - 1)},${y(0)}`;
			for (let k = from; k <= to; k++) d += `L${x(k - 1)},${y(pmf[k])}L${x(k)},${y(pmf[k])}`;
			return `${d}L${x(to)},${y(0)}Z`;
		};
		return {
			d: area(1, max),
			spikes: spikes.map((s, k) => ({
				d: area(s.from, s.to),
				x1: x(s.from - 1),
				x2: x(s.to),
				paint:
					k === 1 || next === 'guaranteed' ? 'guarantee' : next === 'radiance' ? 'radiance' : 'won'
			})),
			max,
			base: y(0)
		};
	});

	/** Each spike's label, measured, and the room kept between it and a spike. */
	const labelW = $state([0, 0]);
	const LABEL_GAP = 14;
	/**
	 * Where each label stands on the curve: in the flat run before its spike,
	 * or after it with no room there. Null when one fits neither way (a phone),
	 * and then the labels stand in a row above the curve.
	 */
	const labelX = $derived.by(() => {
		if (!odds) return null;
		const out: number[] = [];
		let free = 0;
		for (const [k, s] of odds.spikes.entries()) {
			const w = labelW[k];
			const before = s.x1 - LABEL_GAP - w;
			const after = s.x2 + LABEL_GAP;
			const end = odds.spikes[k + 1]?.x1 ?? oddsW;
			if (before >= free) {
				out.push(before);
				free = after;
			} else if (after + w <= end) {
				out.push(after);
				free = after + w + LABEL_GAP;
			} else return null;
		}
		return out;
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
		// Room for a whole avatar at either end, and over the 90 line.
		const reach = AVATAR_R.overview + RING.gap + RING.width;
		const x = (k: number) => reach + (k / Math.max(1, n - 1)) * (w - reach * 2);
		const y = (p: number) => h - FOOT - (p / HARD) * (h - FOOT - reach - 1);
		let d = '';
		// The same climbs, closed at the base, for the fill under the line.
		let area = `M${x(0)},${y(0)}`;
		recent.forEach((wi, k) => {
			d += `${k ? 'L' : 'M'}${x(k)},${y(wi.pity)}`;
			area += `L${x(k)},${y(wi.pity)}`;
			if (wi.star === 5) {
				d += `M${x(k)},${y(0)}`;
				area += `L${x(k)},${y(0)}`;
			}
		});
		const first = recent[0].i;
		const pulled = history.fives
			.filter((f) => f.i >= first)
			.map((f) => ({ x: x(f.i - first), y: y(f.pity), kind: f.kind, name: f.name }));
		const lifted = liftClear(pulled, reach * 2 + 1);
		const fives = pulled.map((f, k) => ({ ...f, at: f.y, y: lifted[k] }));
		const fours = recent
			.map((wi, k) => ({ x: x(k), y: y(wi.pity), four: wi.star === 4 }))
			.filter((p) => p.four);
		area += `L${x(n - 1)},${y(0)}Z`;
		return { d, area, fives, fours, base: y(0), line90: y(HARD) };
	});
</script>

<div class="ov">
	<div class="ov-grid" class:has-others={others.length > 0}>
		<!-- When the next featured 5★ is likely: the door to Odds. -->
		<button
			class="ov-tile ov-now ctx-glass is-door"
			onclick={() => onOpen('odds')}
			aria-label={m.tr_ov_open({ view: m.tr_view_odds() })}
		>
			<span class="ov-thirds">
				<span class="ov-stat">
					<span class="ov-fig">{history.pity}</span>
					<span class="ov-label">{m.tr_ov_pity()}</span>
					<span class="ov-sub">{m.tr_ov_to_hard({ count: HARD - history.pity })}</span>
				</span>
				<span class="ov-stat ov-stat--next">
					<span class="ov-fig">{m.tr_ov_percent({ chance: percent(chance) })}</span>
					<span class="ov-label">{m.tr_ov_next_featured()}</span>
					<span class="ov-state">
						<strong class:is-held={next !== 'fifty'}
							>{next === 'guaranteed'
								? m.tr_next_guaranteed()
								: next === 'radiance'
									? m.tr_next_radiance()
									: m.tr_next_fifty()}</strong
						>
						{#if history.counter !== null}
							<span class="ov-counter">
								<svg class="ov-strips" width="12" height="13" aria-hidden="true">
									{#each [1, 2, 3] as j (j)}
										<rect
											class="ov-strip"
											class:is-on={history.counter >= j}
											x="0"
											y={13 - j * 3 - (j - 1) * 2}
											width="12"
											height="3"
											rx="1"
										/>
									{/each}
								</svg>
								{m.vz_wish_radiance_counter_counter({ counter: history.counter })}
							</span>
						{/if}
					</span>
				</span>
			</span>
			<span class="ov-cap"><strong>{m.tr_view_odds()}</strong> {m.tr_ov_odds_q()}</span>
			<span class="ov-curve">
				<span class="ov-whens" class:is-placed={labelX}>
					{#each spikes as s, k (k)}
						<span class="ov-when" bind:offsetWidth={labelW[k]} style:left="{labelX?.[k] ?? 0}px">
							<span class="ov-fig ov-fig--2"
								>{m.tr_ov_landing({ count: s.to, range: range(s.from, s.to) })}</span
							>
							<span class="ov-sub">{m.tr_ov_by_then({ chance: percent(s.chance) })}</span>
						</span>
					{/each}
				</span>
				<span class="ov-plot ov-plot--odds" bind:clientWidth={oddsW} bind:clientHeight={oddsH}>
					{#if odds}
						<svg width={oddsW} height={oddsH} aria-hidden="true">
							<defs><FateGradient id="{gradient}-o" /></defs>
							<path class="ov-pmf" d={odds.d} />
							{#each odds.spikes as s, k (k)}
								<path
									class="ov-spike is-{s.paint}"
									style:fill={s.paint === 'radiance' ? `url(#${gradient}-o)` : undefined}
									d={s.d}
								/>
							{/each}
							<line class="ov-base" x1="0" x2={oddsW} y1={odds.base} y2={odds.base} />
							<text class="ov-ax" x="0" y={oddsH - 4}>{m.tr_ov_now()}</text>
							<text class="ov-ax" x={oddsW} y={oddsH - 4} text-anchor="end">{odds.max}</text>
						</svg>
					{/if}
				</span>
			</span>
		</button>

		<!-- The other banners' pity, on tracks that end at hard pity. Each opens
		     its own banner's Timeline (⚓ Nate 2026-12-15). -->
		{#if others.length}
			<section class="ov-tile ov-others ov-thirds">
				{#each others as b (b.banner)}
					{@const toHard = m.tr_ov_to_hard({ count: b.left })}
					<button
						class="ov-bank is-door"
						onclick={() => onOpen('timeline', b.banner)}
						aria-label="{b.pity} {bannerName(b.banner)}, {toHard}. {m.tr_ov_open({
							view: m.tr_view_timeline()
						})}"
					>
						<span class="ov-fig ov-fig--2">{b.pity}</span>
						<span class="ov-label">{bannerName(b.banner)}</span>
						<span class="ov-bar" aria-hidden="true"
							><span style:width="{Math.min(1, b.pity / b.hard) * 100}%"></span></span
						>
						<span class="ov-sub">{toHard}</span>
					</button>
				{/each}
			</section>
		{/if}

		<!-- Luck: three figures of one rank, their tracks on one left edge. -->
		<section class="ov-tile ov-luck">
			<p class="ov-fig">{l.pity.fives ? whole(l.pity.average) : '–'}</p>
			<div class="ov-measure">
				<p class="ov-label">{m.tr_ov_avg_pity()}</p>
				{#if l.pity.fives}
					<LuckTrack
						max={HARD}
						fill={[{ to: l.pity.average, paint: 'you' }]}
						tick={l.pity.expected}
						tickLabel={whole(l.pity.expected)}
					/>
				{/if}
			</div>

			<p class="ov-fig">{l.fifty.rolled ? l.fifty.won : '–'}</p>
			<div class="ov-measure">
				<div class="ov-label-row">
					<p class="ov-label">{m.tr_ov_won_of({ total: l.fifty.rolled })}</p>
					{#if record.radiance}
						<ul class="ov-key">
							<li>
								<span class="ov-sw is-radiance"></span>{m.tr_legend_radiance()}
								{record.radiance}
							</li>
							<li><span class="ov-sw is-won"></span>{m.tr_legend_won()} {record.won}</li>
						</ul>
					{/if}
				</div>
				{#if l.fifty.rolled}
					<LuckTrack
						max={l.fifty.rolled}
						fill={[
							{ to: l.fifty.radiance, paint: 'radiance' },
							{ to: l.fifty.won, paint: 'won' }
						]}
						tick={l.fifty.rolled - l.fifty.expected}
						tickLabel={whole(l.fifty.rolled - l.fifty.expected)}
					/>
				{/if}
			</div>

			<p class="ov-fig">{record.chases ? whole(record.average) : '–'}</p>
			<div class="ov-measure">
				<p class="ov-label">{m.tr_record_average()}</p>
				{#if extremes}
					<LuckTrack
						max={Math.max(180, extremes.longest.total)}
						fill={[{ to: record.average, paint: 'you' }]}
						tick={MODEL_CHASE}
						tickLabel={whole(MODEL_CHASE)}
						{ends}
					/>
				{/if}
			</div>
		</section>

		<!-- Every wish made, on every banner (⚓ Nate's tile). -->
		<section class="ov-tile ov-wish">
			<p class="ov-fig ov-fig--2">{count(wishes)}</p>
			<p class="ov-label">{m.tr_ov_wishes({ count: wishes })}</p>
			{#if totals}
				<p class="ov-sub">
					{month(totals.first) === month(totals.last)
						? month(totals.last)
						: m.tr_ov_span({ first: month(totals.first), last: month(totals.last) })}
				</p>
			{/if}
			<p class="ov-sub">{history.fives.length} {m.tr_ov_fives({ count: history.fives.length })}</p>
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
						<path class="ov-climb" d={t.area} />
						<path class="ov-line" d={t.d} />
						{#each t.fours as p, k (k)}
							<circle class="ov-four" cx={p.x} cy={p.y} r="2" />
						{/each}
						{#each t.fives as p, k (k)}
							{#if p.y !== p.at}
								<line class="ov-lead" x1={p.x} x2={p.x} y1={p.y} y2={p.at} />
							{/if}
						{/each}
						{#each t.fives as p, k (k)}
							<RingAvatar
								x={p.x}
								y={p.y}
								r={AVATAR_R.overview}
								kind={p.kind}
								src={avatar(p.name)}
								name={p.name}
								gradient="{gradient}-t"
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
	/* 🎛️ The two figure sizes (every figure is one or the other), a label's
	   and a detail's, all following the view's width; then the room between
	   rows and between the two columns, a tile's inset, the glass, the other
	   banners' track, and the rows' least heights on a desk (they grow to fill
	   the tool's height). */
	.ov {
		--ov-t1: clamp(3rem, 4.8cqi, 6.5rem);
		--ov-t2: clamp(1.5rem, 2.1cqi, 2.75rem);
		--ov-t3: clamp(var(--fs-lg), 0.95cqi, var(--fs-2xl));
		--ov-t4: clamp(var(--fs-sm), 0.76cqi, var(--fs-lg));
		--ov-row-gap: 1.25rem;
		--ov-col-gap: 1rem;
		--ov-inset: 1.25rem;
		--ov-glass: var(--glass-sheer);
		--ov-bar: 6px;
		--ov-row-now: 20rem;
		--ov-row-charts: 13rem;
		display: flex;
		flex-direction: column;
		min-width: 0;
		min-height: 100%;
		container-type: inline-size;
	}

	/* ── The layout ── One column, and on a desk two that every row shares. */
	.ov-grid {
		flex: 1;
		display: grid;
		gap: var(--ov-row-gap) var(--ov-col-gap);
		grid-template-columns: minmax(0, 1fr);
		grid-template-areas: 'now' 'luck' 'wish' 'chases' 'time';
	}
	.ov-grid.has-others {
		grid-template-areas: 'now' 'others' 'luck' 'wish' 'chases' 'time';
	}
	@container (min-width: 60rem) {
		.ov-grid,
		.ov-grid.has-others {
			grid-template-columns: minmax(0, 7fr) minmax(0, 5fr);
			grid-template-rows:
				minmax(var(--ov-row-now), 1.15fr) auto
				minmax(var(--ov-row-charts), 1fr);
			grid-template-areas: 'now luck' 'others wish' 'chases time';
		}
		.ov-grid:not(.has-others) {
			grid-template-areas: 'now luck' 'wish wish' 'chases time';
		}
	}
	.ov-now {
		grid-area: now;
	}
	.ov-luck {
		grid-area: luck;
	}
	.ov-others {
		grid-area: others;
	}
	.ov-wish {
		grid-area: wish;
	}
	.ov-chases {
		grid-area: chases;
		min-height: var(--ov-row-charts);
	}
	.ov-time {
		grid-area: time;
		min-height: var(--ov-row-charts);
	}

	/* ── A tile ── On night, with the one inset, so text lines up down the
	   page; only Now wears glass, and a chart's comes up under the pointer. */
	.ov-tile {
		display: flex;
		flex-direction: column;
		min-width: 0;
		min-height: 0;
		box-sizing: border-box;
		margin: 0;
		padding: 0 var(--ov-inset);
		border: 0;
		border-radius: var(--r-sm);
		background: transparent;
		color: var(--text);
		font: inherit;
		text-align: start;
	}
	.ov-tile p {
		margin: 0;
	}
	.ov-tile.ov-now {
		padding-block: var(--ov-inset);
		background: var(--ov-glass);
	}
	.ov-tile.is-night {
		padding-block: 0.75rem;
	}
	.is-door {
		cursor: pointer;
		transition: background-color var(--t-snap);
	}
	@media (hover: hover) {
		.ov-tile.ov-now:hover {
			background: var(--glass-panel);
		}
		.ov-tile.is-door.is-night:hover,
		.ov-bank:hover {
			background: var(--ov-glass);
		}
	}
	.is-door:focus-visible {
		outline: 1.5px solid var(--accent);
		outline-offset: 2px;
	}

	/* ── Type ── Two figures, a label, and a line of detail. */
	.ov-fig {
		font-size: var(--ov-t1);
		font-weight: var(--fw-bold);
		line-height: 1;
		font-variant-numeric: tabular-nums;
		white-space: nowrap;
	}
	.ov-fig--2 {
		font-size: var(--ov-t2);
	}
	.ov-label {
		font-size: var(--ov-t3);
		font-weight: var(--fw-semibold);
		line-height: var(--lh-snug);
	}
	.ov-sub {
		font-size: var(--ov-t4);
		line-height: var(--lh-snug);
		color: var(--chart-ink);
	}

	/* ── Now ── Its figures stand on the same thirds as the other banners
	   under it. */
	.ov-thirds {
		display: grid;
		grid-template-columns: repeat(3, minmax(0, 1fr));
		column-gap: 1.75rem;
	}
	.ov-stat {
		display: flex;
		flex-direction: column;
		gap: 0.2rem;
	}
	.ov-stat .ov-label {
		margin-top: 0.25rem;
	}
	.ov-stat--next {
		grid-column: span 2;
	}
	.ov-state {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 0.1rem 1rem;
		font-size: var(--ov-t4);
		line-height: var(--lh-snug);
		color: var(--chart-ink);
	}
	.ov-state strong {
		font-weight: var(--fw-semibold);
		color: var(--text);
	}
	.ov-state strong.is-held {
		color: var(--accent);
	}
	.ov-counter {
		display: inline-flex;
		align-items: center;
		gap: 0.4rem;
	}
	.ov-strip {
		fill: color-mix(in srgb, var(--wish-guarantee) 22%, transparent);
	}
	.ov-strip.is-on {
		fill: var(--wish-guarantee);
	}

	/* ── The curve ── Each spike's numbers beside it, or above on a phone. */
	.ov-curve {
		flex: 1;
		position: relative;
		display: flex;
		flex-direction: column;
		min-height: 9rem;
		margin-top: 0.5rem;
	}
	.ov-whens {
		display: flex;
		flex-wrap: wrap;
		gap: 0.5rem 1.75rem;
	}
	.ov-whens:not(.is-placed) {
		margin-block: 0.25rem 0.5rem;
	}
	.ov-when {
		display: flex;
		flex-direction: column;
		gap: 0.15rem;
	}
	.ov-whens.is-placed .ov-when {
		position: absolute;
		bottom: calc(18px + 1.25rem);
	}

	/* ── Luck ── One grid, so the figures share a column and the tracks an
	   edge, whatever the figures' widths. */
	.ov-tile.ov-luck {
		display: grid;
		grid-template-columns: auto minmax(0, 1fr);
		align-content: space-between;
		align-items: center;
		gap: 0.75rem 1.5rem;
		padding-block: var(--ov-inset) 0;
	}
	.ov-measure {
		display: flex;
		flex-direction: column;
		gap: 0.3rem;
		min-width: 0;
	}
	.ov-label-row {
		display: flex;
		flex-wrap: wrap;
		align-items: baseline;
		justify-content: space-between;
		gap: 0 1rem;
	}
	.ov-key {
		display: flex;
		flex-wrap: wrap;
		gap: 0 0.9rem;
		margin: 0;
		padding: 0;
		list-style: none;
		font-size: var(--ov-t4);
		color: var(--chart-ink);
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

	/* ── The second rank ── The other banners and the wishes: a figure with its
	   label on its baseline, and the detail under them. */
	.ov-tile.ov-others {
		display: grid;
	}
	.ov-bank,
	.ov-tile.ov-wish {
		display: grid;
		grid-template-columns: auto minmax(0, 1fr);
		align-content: start;
		align-items: baseline;
		gap: 0.25rem 0.6rem;
	}
	/* Each other banner is a door: its glass reaches past the figures, so they
	   keep their place on the thirds. 🎛️ How far it reaches. */
	.ov-bank {
		--ov-bank-y: 0.5rem;
		--ov-bank-x: 0.75rem;
		box-sizing: border-box;
		min-width: 0;
		margin: calc(var(--ov-bank-y) * -1) calc(var(--ov-bank-x) * -1);
		padding: var(--ov-bank-y) var(--ov-bank-x);
		border: 0;
		border-radius: var(--r-sm);
		background: transparent;
		color: var(--text);
		font: inherit;
		text-align: start;
	}
	/* In one column the other banners' pity stands snug under Now's (⚓ Nate
	   2026-12-15: the pity on every banner close together); on a desk it and
	   the wishes are one row. 🎛️ The pull up toward Now. */
	.ov-tile.ov-others {
		margin-top: -0.25rem;
		padding-bottom: 0.75rem;
	}
	@container (min-width: 60rem) {
		.ov-tile.ov-others,
		.ov-tile.ov-wish {
			margin-top: 0;
			padding-block: 0.6rem 0;
		}
	}
	.ov-bar,
	.ov-bank .ov-sub,
	.ov-wish .ov-sub {
		grid-column: 1 / -1;
	}
	.ov-bar {
		height: var(--ov-bar);
		margin-block: 0.15rem;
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
	/* On a phone the other banners stack, the detail at the line's end. */
	@container (max-width: 36rem) {
		.ov-tile.ov-others {
			grid-template-columns: minmax(0, 1fr);
			row-gap: 0.75rem;
		}
		.ov-bank {
			/* Half the row gap, so one door ends where the next begins. */
			--ov-bank-y: 0.375rem;
			grid-template-columns: auto minmax(0, 1fr) auto;
		}
		.ov-bank .ov-sub {
			grid-area: 1 / 3;
		}
		.ov-bar {
			grid-row: 2;
		}
		.ov-tile.ov-luck {
			column-gap: 1rem;
		}
	}

	/* ── The charts ── */
	.ov-cap {
		font-size: var(--ov-t4);
		color: var(--chart-ink);
	}
	.ov-now .ov-cap {
		margin-top: 1.1rem;
	}
	.ov-cap strong {
		margin-right: 0.4rem;
		font-size: var(--ov-t3);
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
		min-height: 5rem;
		margin-top: 0;
	}
	.ov-plot svg {
		display: block;
	}
	.ov-pmf {
		fill: color-mix(in srgb, var(--wish-guarantee) 35%, transparent);
	}
	.ov-spike {
		fill: var(--wish-guarantee);
	}
	.ov-spike.is-won {
		fill: var(--wish-won);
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
	.ov-lead {
		stroke: var(--wish-guarantee);
	}
	.ov-climb {
		fill: color-mix(in srgb, var(--wish-guarantee) 16%, transparent);
	}
	.ov-line {
		fill: none;
		stroke: var(--wish-guarantee);
		stroke-width: 1.25;
		stroke-linejoin: round;
	}
</style>
