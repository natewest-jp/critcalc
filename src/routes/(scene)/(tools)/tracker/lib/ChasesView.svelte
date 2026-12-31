<!-- Chases (docs/design/wish-history-plan.md §6): one column for each featured
	 5★ chased. A lost 50/50 and the guarantee it gave are one chase, stacked:
	 the loss a dim block under the guarantee. Neutral bars, color for the
	 moments, and the Intertwined Fate's gradient for a likely Radiance. The
	 featured 5★'s full bust stands on top of its bar; a loss's standard
	 character sits on the seam between the two runs, cut half out of each
	 with a sliver of night around it, and with no wish made since, half out
	 of its block and half on night (⚓ Nate 2026-12-15). No avatar has a ring: the bars say how each run ended
	 (⚓ Nate 2026-12-14). Under
	 each column, its wish count, and under those the Radiance counter as
	 stacked strips, three points to a strip, so its level reads at a glance: level
	 through a column at the counter its 50/50 was rolled on, stepping between
	 columns (⚓ Nate). 4★s show only when a character is
	 highlighted. A highlighted 5★ keeps its own avatars and columns lit and
	 dims the rest. No time axis: that is the Timeline's job. It scrolls
	 sideways and opens at the newest column. The highlight and the chosen
	 chase are the Tracker page's, shared with the Timeline: choosing a
	 column puts the Timeline's cursor on the 5★ that ended it. On the weapon
	 banner a chase ends at either featured weapon, since the export never
	 says which was charted, and there is no Radiance and no counter. -->
<script lang="ts">
	import { m } from '$lib/paraglide/messages';
	import { siteSettings } from '$lib/stores';
	import { scrollFade } from '$lib/actions/scrollFade';
	import RingAvatar from './RingAvatar.svelte';
	import FateGradient from './FateGradient.svelte';
	import { AXIS_GAP, axisWidth, CHASE_AVATAR, HIGHLIGHT } from './marks';
	import { faceOf } from './portraits';
	import type { HistoryBanner, WishHistory } from './history';
	import { BANNERS as MODEL, type RadianceCounter } from './wish';
	import BannerPicker from './BannerPicker.svelte';
	import HighlightPicker from './HighlightPicker.svelte';
	import {
		chaseColumns,
		columnOf,
		defaultColumn,
		pulledItems,
		type Col,
		type HotChase
	} from './readouts';

	let {
		history,
		banners,
		onBanner,
		pick = $bindable(null),
		hot = $bindable(null),
		focus,
		onFocus
	}: {
		history: WishHistory;
		/** The banners to pick from, and the pick. */
		banners: HistoryBanner[];
		onBanner: (b: HistoryBanner) => void;
		pick?: string | null;
		/** The chase under the pointer, here or in the panel. */
		hot?: HotChase;
		/** The wish the Tracker is on (-1: the newest finished chase). */
		focus: number;
		onFocus: (i: number) => void;
	} = $props();

	const uid = $props.id();
	const gradient = `${uid}-fate`;

	// ── Geometry (🎛️ Nate's by eye) ───────────────────────────────────────
	let boxH = $state(0);
	let boxW = $state(0);
	const cols = $derived<Col[]>(chaseColumns(history));
	/** A column's width, and its bar's. */
	// A short history's columns widen to fill the view (⚓ Nate 2026-12-15, to
	// try), mostly in the night between them: the busts grow far less, and
	// not past `fullMax`.
	const CW = $derived(
		Math.max(
			CHASE_AVATAR.column,
			Math.min(CHASE_AVATAR.columnMax, (boxW - 1) / Math.max(1, cols.length))
		)
	);
	/** The gap between a loss and the guarantee above it. */
	const STACK_GAP = 2;
	/** Between a bar's top and the avatar standing on it. 🎛️ */
	const STAND = 3;
	/** Room above the tallest column, for the avatar standing on it. */
	const TOP = CHASE_AVATAR.fullMax + STAND + 8;
	/** The night between an avatar and the bars it's cut out of. 🎛️ */
	const CUT = 2;
	/** How far the bust reaches past each side of its bar. 🎛️ */
	const OVERHANG = 1;
	/** The plot's height: what the view has, held between these. */
	const PLOT_MIN = 200;
	const PLOT_MAX = 1000;
	/** The wish counts' baseline, under the plot's floor. */
	const TOTAL_Y = 20;
	/** The counter's strips: their gap under the counts, each one's height, and the gap between. 🎛️ */
	const METER_GAP = 12;
	const STRIP_H = 6;
	/** The counter's points in one strip: what a lost 50/50 adds. */
	const STRIP_POINTS = 3;
	const STRIP_GAP = 2;
	const METER_H = 3 * STRIP_H + 2 * STRIP_GAP;
	const BOTTOM = 10;

	/** The featured 5★'s bust, and the standard character's circle at the same face size. */
	const FULL = $derived(
		CHASE_AVATAR.full +
			((CHASE_AVATAR.fullMax - CHASE_AVATAR.full) * (CW - CHASE_AVATAR.column)) /
				(CHASE_AVATAR.columnMax - CHASE_AVATAR.column)
	);
	const faceR = $derived((FULL * CHASE_AVATAR.circle) / 2);
	/** The bar sits just inside the bust standing on it (⚓ Nate 2026-12-14). */
	const BW = $derived(FULL - 2 * OVERHANG);
	/** The weapon banner has no Radiance, so nothing stands under its counts. */
	const weapons = $derived(history.banner === 'weapon');
	const below = $derived(TOTAL_Y + (weapons ? 0 : METER_GAP + METER_H) + BOTTOM);
	const HARD = $derived(weapons ? MODEL.weapon.hard : MODEL.character.hard);
	/** The scrollbar's room under the row. */
	const SCROLLBAR = 14;
	/** The chase under way's least height, so a chase of one wish still shows. 🎛️ */
	const OPEN_MIN = 6;
	/** The solid pill behind the chosen column's count: its height, and the room each side of the digits. 🎛️ */
	const PILL = { h: 20, pad: 7, digit: 7.4 };
	const pillW = (n: number) => Math.max(PILL.h + 4, String(n).length * PILL.digit + PILL.pad * 2);
	/** How far a highlighted 5★ dims everyone else. 🎛️ */
	const DIM_OTHERS = 0.3;
	const plotH = $derived(Math.max(PLOT_MIN, Math.min(PLOT_MAX, boxH - TOP - below - SCROLLBAR)));

	const max = $derived(
		Math.max(HARD, Math.ceil(Math.max(0, ...cols.map((c) => c.total)) / 30) * 30)
	);
	const y = (w: number) => TOP + plotH - (w / max) * plotH;
	/** The columns' width, or the view's, so the lines reach its right edge. */
	const width = $derived(Math.max(boxW - 1, cols.length * CW));
	/** The y axis's numbers, and its width (it stays put while the columns scroll). */
	const levels = $derived(Array.from({ length: Math.floor(max / HARD) + 1 }, (_, k) => k * HARD));
	const AXIS_W = $derived(axisWidth(levels));
	const height = $derived(TOP + plotH + below);
	const meterY0 = $derived(TOP + plotH + TOTAL_Y + METER_GAP);
	/** A column's whole box with a hole for the avatar, for its bars' clip. */
	const cutPath = (cx: number, cy: number) => {
		const R = faceR + CUT;
		return (
			`M${cx - CW / 2},0h${CW}v${height}h${-CW}Z` +
			`M${cx - R},${cy}a${R},${R} 0 1,0 ${R * 2},0a${R},${R} 0 1,0 ${-R * 2},0Z`
		);
	};
	/** The foot of strip `j` (0 at the bottom). */
	const stripFoot = (j: number) => meterY0 + METER_H - j * (STRIP_H + STRIP_GAP);
	/**
	 * A standard character's center: on the seam between the loss and what
	 * came after it, or, after a loss too early to leave room, resting on the
	 * floor.
	 */
	const faceY = (top: number, floor: number) => Math.min(top - STACK_GAP / 2, floor - CUT - faceR);
	/**
	 * The top of the featured 5★'s bust, which stands on its bar, or on the
	 * loss's avatar where that stands taller (a guarantee straight after an
	 * early loss).
	 */
	const standY = (c: Col, lossY: number | null) =>
		Math.min(y(c.total), lossY === null ? Infinity : lossY - faceR - CUT) - STAND - FULL;

	/**
	 * The counter through each column: the value its deciding 50/50 was rolled
	 * on (a loss's, where it stacks under a guarantee, since the guarantee
	 * rolls nothing). Null before 5.0, when there was no counter.
	 */
	const counterIn = (c: Col): RadianceCounter | null =>
		c.open && !c.lost ? history.counter : ((c.lost ?? c.top)?.before ?? null);
	/**
	 * The strips: one for each lost 50/50 it takes to fill the counter, three
	 * points apiece, so a loss adds a whole strip and a win takes off two
	 * thirds of one. A strip part full fills from its foot. Each is drawn as
	 * the runs of columns that fill it to the same height.
	 */
	const strips = $derived.by(() => {
		const out: { j: number; a: number; b: number; h: number }[] = [];
		for (let j = 0; j < 3; j++) {
			let a = 0;
			let h = 0;
			for (let ci = 0; ci <= cols.length; ci++) {
				const points = ci < cols.length ? (counterIn(cols[ci]) ?? 0) - j * STRIP_POINTS : 0;
				const next = (Math.max(0, Math.min(STRIP_POINTS, points)) / STRIP_POINTS) * STRIP_H;
				if (next === h) continue;
				if (h > 0) out.push({ j, a, b: ci, h });
				a = ci;
				h = next;
			}
		}
		return out;
	});

	/** The chosen column: the one the Tracker's wish is in, or the newest finished chase. */
	const at = $derived.by(() => {
		const k = focus >= 0 ? columnOf(cols, focus) : -1;
		return k >= 0 ? k : defaultColumn(cols);
	});

	// ── The highlight: a 5★ or a 4★ ───────────────────────────────────────
	const pulled = $derived(pulledItems(history));
	const pickStar = $derived(pulled.find((p) => p.name === pick)?.star ?? null);
	/** A 4★'s copies, each at its column and its place in it. */
	const ticks = $derived.by(() => {
		if (!pick || pickStar !== 4) return [];
		const out: { col: number; at: number }[] = [];
		cols.forEach((c, ci) => {
			for (let i = c.from; i <= c.to; i++) {
				const w = history.wishes[i];
				if (w.star === 4 && w.name === pick) out.push({ col: ci, at: i - c.from + 1 });
			}
		});
		return out;
	});
	/** A column's bars at full strength, or dimmed under a highlight. */
	const barDim = (c: Col) =>
		!pick ? 1 : pickStar === 5 && (c.top?.name === pick || c.lost?.name === pick) ? 1 : 0.5;
	/** An avatar's strength: dimmed when a 5★ is highlighted and it isn't them. */
	const faceDim = (name: string) => (pickStar === 5 && name !== pick ? DIM_OTHERS : 1);

	const picture = (name: string, size: 'circle' | 'full' = 'circle') =>
		faceOf(name, $siteSettings.useNewOutfits, size);

	/**
	 * A highlighted 5★'s gold is on the bars that led to them (⚓ Nate
	 * 2026-12-14): the whole chase for a featured 5★, the loss's block for
	 * one a 50/50 gave.
	 */
	const goldTop = (c: Col) => pickStar === 5 && c.top?.name === pick;
	const goldLoss = (c: Col) => pickStar === 5 && (c.lost?.name === pick || goldTop(c));
	const GW = HIGHLIGHT.bar;

	// ── Keys and scrolling ────────────────────────────────────────────────
	let scroller = $state<HTMLDivElement>();
	let plot = $state<SVGSVGElement>();
	function choose(i: number, focusIt = false) {
		const sel = Math.max(0, Math.min(cols.length - 1, i));
		onFocus(cols[sel].to);
		if (focusIt) plot?.querySelector<SVGGElement>(`[data-col="${sel}"]`)?.focus();
	}
	function onKey(e: KeyboardEvent) {
		const next =
			e.key === 'ArrowRight'
				? at + 1
				: e.key === 'ArrowLeft'
					? at - 1
					: e.key === 'Home'
						? 0
						: e.key === 'End'
							? cols.length - 1
							: null;
		if (next === null) return;
		e.preventDefault();
		choose(next, true);
	}
	// Open at the newest column, and bring the chosen one into view whenever
	// the choice moves: a click here, a row in the panel, or a wish chosen in
	// the Timeline before coming here.
	$effect(() => {
		void cols.length;
		const s = scroller;
		const x = at * CW;
		const newest = focus < 0;
		if (!s) return;
		requestAnimationFrame(() => {
			const view = s.clientWidth;
			if (newest) s.scrollLeft = s.scrollWidth;
			else if (x < s.scrollLeft || x + CW > s.scrollLeft + view)
				s.scrollLeft = x + CW / 2 - view / 2;
		});
	});
</script>

<div class="cv">
	<div class="cv-bar">
		<div class="setup-bar">
			<BannerPicker {banners} banner={history.banner} onPick={onBanner} />
			<HighlightPicker {pulled} bind:pick />
		</div>
	</div>

	<!-- Measured, then drawn to fit: `contain: size` with a floor, so a redraw
	     never ratchets the row taller (.claude/rules/visualizers.md). -->
	<div class="cv-frame">
		<svg class="cv-axis" width={AXIS_W} {height} aria-hidden="true">
			{#each levels as v (v)}
				<text x={AXIS_W - AXIS_GAP} y={y(v) + 4} text-anchor="end">{v}</text>
			{/each}
		</svg>
		<div
			class="cv-scroll scroll-fade-x"
			use:scrollFade={{ axis: 'x' }}
			bind:this={scroller}
			bind:clientHeight={boxH}
			bind:clientWidth={boxW}
		>
			<div class="cv-row">
				<svg
					bind:this={plot}
					class="cv-plot"
					onpointerleave={() => (hot = null)}
					{width}
					{height}
					role="group"
					aria-label={m.tr_chases_aria()}
				>
					<defs>
						<FateGradient id={gradient} />
					</defs>
					{#each levels.slice(1) as v (v)}
						<line class="cv-grid" x1="0" x2={width} y1={y(v)} y2={y(v)} />
					{/each}
					<line class="cv-base" x1="0" x2={width} y1={y(0)} y2={y(0)} />

					{#each strips as st (st.j + ':' + st.a)}
						<rect
							class="cv-strip"
							x={CW * st.a + 2}
							y={stripFoot(st.j) - st.h}
							width={CW * (st.b - st.a) - 4}
							height={st.h}
							rx="1"
						/>
					{/each}

					{#each cols as c, ci (ci)}
						{@const cx = CW * (ci + 0.5)}
						{@const x0 = cx - BW / 2}
						{@const base = c.lost?.pity ?? 0}
						{@const topFloor = y(base) - (c.lost ? STACK_GAP : 0)}
						{@const dim = barDim(c)}
						{@const lossY = c.lost ? faceY(y(c.lost.pity), y(0)) : null}
						{@const lit = ci === at || ci === hot?.col}
						{@const cut = lossY === null ? undefined : `url(#${uid}-cut${ci})`}
						<g
							class="cv-col"
							class:is-sel={ci === at}
							class:is-hot={ci === hot?.col}
							data-col={ci}
							role="button"
							tabindex={ci === at ? 0 : -1}
							aria-label={c.open
								? m.tr_chase_open({ count: history.open!.wishes })
								: `${c.top!.name}, ${c.total}`}
							aria-pressed={ci === at}
							onclick={() => choose(ci)}
							onpointerenter={(e) => {
								if (e.pointerType === 'mouse') hot = { col: ci, from: 'chart' };
							}}
							onkeydown={onKey}
						>
							<rect
								class="cv-hit"
								x={CW * ci}
								y={4}
								width={CW}
								height={TOP - 4 + plotH + TOTAL_Y + 6}
								rx="6"
							/>
							{#if lossY !== null}
								<!-- The loss's avatar is cut out of the bars, with a sliver of
								     night around it. -->
								<!-- A clip, not a mask: the same shape, drawn far faster. -->
								<clipPath id="{uid}-cut{ci}">
									<path clip-rule="evenodd" d={cutPath(cx, lossY)} />
								</clipPath>
							{/if}
							{#if c.lost}
								<rect
									class="cv-lost"
									x={x0}
									y={y(c.lost.pity)}
									width={BW}
									height={y(0) - y(c.lost.pity)}
									fill-opacity={dim}
									clip-path={cut}
								/>
							{/if}
							{#if c.open}
								<!-- Nothing to outline until a wish follows the loss. -->
								{#if c.total > base}<rect
										class="cv-open"
										x={x0 + 0.5}
										y={Math.min(y(c.total), topFloor - OPEN_MIN)}
										width={BW - 1}
										height={Math.max(OPEN_MIN, topFloor - y(c.total))}
										clip-path={cut}
									/>{/if}
							{:else}
								{@const top = c.top!}
								<rect
									class="cv-top"
									class:is-gold={top.kind === 'won'}
									style:fill={top.kind === 'radiance' ? `url(#${gradient})` : undefined}
									x={x0}
									y={y(c.total)}
									width={BW}
									height={Math.max(1, topFloor - y(c.total))}
									rx="2"
									fill-opacity={dim}
									clip-path={cut}
								/>
							{/if}

							<!-- The light on a chosen column's bars, cut where the avatar is;
							     nothing is drawn behind the column. No fade: it repaints the
							     chart every frame, and it hitched. -->
							{#if lit && c.lost}
								<rect
									class="cv-lit"
									x={x0}
									y={y(c.lost.pity)}
									width={BW}
									height={y(0) - y(c.lost.pity)}
									clip-path={cut}
								/>
							{/if}
							{#if lit && !c.open}
								<rect
									class="cv-lit"
									x={x0}
									y={y(c.total)}
									width={BW}
									height={Math.max(1, topFloor - y(c.total))}
									rx="2"
									clip-path={cut}
								/>
							{/if}

							<!-- A highlighted 5★'s gold: the bars that led to them,
							     outlined inside their edge and cut where the avatar is. -->
							{#if c.lost && goldLoss(c)}
								<rect
									class="cv-gold"
									x={x0 + GW / 2}
									y={y(c.lost.pity) + GW / 2}
									width={BW - GW}
									height={Math.max(0, y(0) - y(c.lost.pity) - GW)}
									stroke-width={GW}
									clip-path={cut}
								/>
							{/if}
							{#if !c.open && goldTop(c)}
								<rect
									class="cv-gold"
									x={x0 + GW / 2}
									y={y(c.total) + GW / 2}
									width={BW - GW}
									height={Math.max(0, topFloor - y(c.total) - GW)}
									rx="2"
									stroke-width={GW}
									clip-path={cut}
								/>
							{/if}

							<!-- Who each run ended on, with no rings: the bars say how. A
							     loss's standard character is cut into its block; the
							     featured 5★ stands on the bar. -->
							{#if c.lost && lossY !== null}
								{@const pic = picture(c.lost.name)}
								<g opacity={faceDim(c.lost.name)}>
									<RingAvatar
										x={cx}
										y={lossY}
										r={faceR}
										kind={null}
										src={pic?.src ?? null}
										weapon={pic?.weapon}
										name={c.lost.name}
										{gradient}
									/>
								</g>
							{/if}
							{#if c.top}
								{@const bust = picture(c.top.name, 'full')?.src}
								{@const bustY = standY(c, lossY)}
								{#if bust}
									<image
										href={bust}
										x={cx - FULL / 2}
										y={bustY}
										width={FULL}
										height={FULL}
										opacity={faceDim(c.top.name)}
										preserveAspectRatio="xMidYMax meet"><title>{c.top.name}</title></image
									>
								{:else}
									<RingAvatar
										x={cx}
										y={bustY + FULL / 2}
										r={faceR}
										kind={null}
										src={null}
										name={c.top.name}
										{gradient}
									/>
								{/if}
							{/if}

							{#if ci === at}
								<rect
									class="cv-pill"
									x={cx - pillW(c.total) / 2}
									y={y(0) + TOTAL_Y - 4.5 - PILL.h / 2}
									width={pillW(c.total)}
									height={PILL.h}
									rx={PILL.h / 2}
								/>
							{/if}
							<text
								class="cv-n"
								class:is-open={c.open}
								x={cx}
								y={y(0) + TOTAL_Y}
								text-anchor="middle">{c.total}</text
							>
						</g>
					{/each}

					{#each ticks as t, k (k)}
						<rect
							class="cv-tick"
							x={CW * (t.col + 0.5) - BW / 2 - 3}
							y={y(t.at) - 2}
							width={BW + 6}
							height="4"
							rx="2"
						/>
					{/each}
				</svg>
			</div>
		</div>
	</div>

	<ul class="cv-key">
		<li>
			<svg width="22" height="12" aria-hidden="true"
				><rect class="cv-lost" x="0" y="2" width="9" height="8" /><rect
					class="cv-top"
					x="12"
					y="2"
					width="9"
					height="8"
					rx="1"
				/></svg
			>{m.tr_legend_lost()}
		</li>
		<li>
			<svg width="10" height="12" aria-hidden="true"
				><rect class="cv-top is-gold" x="0" y="2" width="9" height="8" rx="1" /></svg
			>{weapons ? m.tr_legend_featured() : m.tr_legend_won()}
		</li>
		{#if !weapons}<li>
				<svg width="12" height="12" aria-hidden="true"
					><defs><FateGradient id="{gradient}-key" /></defs><rect
						x="0"
						y="2"
						width="9"
						height="8"
						rx="1"
						fill="url(#{gradient}-key)"
					/></svg
				>{m.tr_legend_radiance()}
			</li>
			<li>
				<svg width="22" height="12" aria-hidden="true"
					><rect class="cv-strip" x="0" y="8" width="22" height="3" /><rect
						class="cv-strip"
						x="8"
						y="4"
						width="14"
						height="3"
					/><rect class="cv-strip" x="15" y="0" width="7" height="3" /></svg
				>{m.vz_wish_radiance_counter()}
			</li>{/if}
	</ul>
</div>

<style>
	.cv {
		display: flex;
		flex-direction: column;
		gap: var(--inst-gap-in);
		min-height: 0;
		height: 100%;
	}
	.cv-bar {
		display: flex;
		flex-wrap: wrap;
		gap: 0.5rem;
	}
	.cv-gold {
		fill: none;
		stroke: var(--accent);
	}
	.cv-scroll {
		flex: 1;
		min-width: 0;
		contain: size;
		min-height: var(--cv-floor, 380px);
		overflow-x: auto;
		overflow-y: hidden;
		overscroll-behavior-x: contain;
	}
	.cv-row {
		display: flex;
		width: max-content;
	}
	/* The axis stands beside the scroller, not over it, so nothing paints a
	   slab behind it; the scroller fades at an edge with more past it. */
	.cv-frame {
		display: flex;
		flex: 1;
		min-height: 0;
	}
	.cv-axis {
		flex: none;
	}
	.cv-axis text {
		fill: var(--chart-dim);
		font-size: 11px;
		font-variant-numeric: tabular-nums;
	}
	.cv-plot {
		flex: none;
	}
	.cv-plot:focus {
		outline: none;
	}
	.cv-grid {
		stroke: var(--chart-grid);
		stroke-dasharray: 1 5;
	}
	.cv-base {
		stroke: var(--chart-rule);
	}
	.cv-col {
		cursor: pointer;
	}
	.cv-col:focus {
		outline: none;
	}
	/* The chosen column's bars are lit a little, and less under the pointer.
	   🎛️ Faint on purpose: much more, and a loss turns a guarantee's slate. */
	.cv-lit {
		fill: var(--text);
		fill-opacity: 0.08;
		pointer-events: none;
	}
	.cv-col.is-sel .cv-lit {
		fill-opacity: 0.11;
	}
	.cv-pill {
		fill: var(--text);
	}
	.cv-hit {
		fill: transparent;
	}
	.cv-col:focus-visible .cv-hit {
		stroke: var(--accent);
		stroke-width: 1.5;
	}
	.cv-lost {
		fill: var(--wish-lost);
	}
	.cv-top {
		fill: var(--wish-guarantee);
	}
	.cv-top.is-gold {
		fill: var(--wish-won);
	}
	/* The chase under way: a faint fill under a dashed edge, so even one
	   wish shows, and nothing reads it as a finished bar. */
	.cv-open {
		fill: color-mix(in srgb, var(--wish-guarantee) 16%, transparent);
		stroke: var(--chart-ink);
		stroke-dasharray: 3 3;
	}
	.cv-n {
		fill: var(--chart-ink);
		font-size: 12px;
		font-variant-numeric: tabular-nums;
	}
	.cv-n.is-open {
		fill: var(--chart-dim);
	}
	.cv-col.is-hot .cv-n {
		fill: var(--text);
	}
	.cv-col.is-sel .cv-n {
		fill: var(--frame-bg);
		font-weight: var(--fw-bold);
	}
	.cv-strip {
		fill: var(--wish-guarantee);
	}
	.cv-tick {
		fill: var(--wish-four);
		pointer-events: none;
	}
	.cv-key {
		display: flex;
		flex-wrap: wrap;
		gap: 0.35rem 1.4rem;
		margin: 0;
		padding: 0;
		list-style: none;
		font-size: var(--fs-sm);
		color: var(--chart-ink);
	}
	.cv-key li {
		display: inline-flex;
		align-items: center;
		gap: 0.4rem;
	}
</style>
