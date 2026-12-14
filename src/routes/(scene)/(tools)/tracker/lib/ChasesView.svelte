<!-- Chases (docs/design/wish-history-plan.md §6): one column for each featured
	 5★ chased. A lost 50/50 and the guarantee it gave are one chase, stacked:
	 the loss a dim block under the guarantee. Neutral bars, color for the
	 moments, and the Intertwined Fate's gradient for a likely Radiance. The
	 featured 5★'s full bust stands on top of its bar; a loss's standard
	 character is cut into the top of its block, with a sliver of night
	 around it. No avatar has a ring: the bars say how each run ended
	 (⚓ Nate 2026-12-14). Under
	 each column, its wish count, and under those the Radiance counter as
	 stacked strips, one per point, so its level reads at a glance: level
	 through a column at the counter its 50/50 was rolled on, stepping between
	 columns (⚓ Nate). 4★s show only when a character is
	 highlighted. No time axis: that is the Timeline's job. It scrolls
	 sideways and opens at the newest column. -->
<script lang="ts">
	import { m } from '$lib/paraglide/messages';
	import { siteSettings } from '$lib/stores';
	import { getAvatar, hasAvatar } from '$lib/utils/getAvatar';
	import BandMenu from '$lib/components/BandMenu.svelte';
	import Mark from '$lib/components/Mark.svelte';
	import RingAvatar from './RingAvatar.svelte';
	import FateGradient from './FateGradient.svelte';
	import { CHASE_AVATAR } from './marks';
	import { characterIdOf } from './portraits';
	import { characterBannerOf, versionLabel } from './banners';
	import { fourStarCharacters, type CharacterHistory, type Chase, type Five } from './history';
	import type { RadianceCounter } from './wish';

	let { history }: { history: CharacterHistory } = $props();

	const uid = $props.id();
	const gradient = `${uid}-fate`;

	// ── Geometry (🎛️ Nate's by eye) ───────────────────────────────────────
	/** A column's width, and its bar's. */
	const CW = CHASE_AVATAR.column;
	/** The gap between a loss and the guarantee above it. */
	const STACK_GAP = 2;
	/** Between a bar's top and the avatar standing on it. 🎛️ */
	const STAND = 3;
	/** Room above the tallest column, for the avatar standing on it. */
	const TOP = CHASE_AVATAR.full + STAND + 8;
	/** The night between an avatar and the bar it's cut out of, and the bar above it. 🎛️ */
	const CUT = 1;
	const RIM = 2;
	/** How far the bust reaches past each side of its bar. 🎛️ */
	const OVERHANG = 1;
	/** The y axis's width (it stays put while the columns scroll). */
	const AXIS_W = 40;
	/** The plot's height: what the view has, held between these. */
	const PLOT_MIN = 200;
	const PLOT_MAX = 640;
	/** The wish counts' baseline, under the plot's floor. */
	const TOTAL_Y = 17;
	/** The counter's strips: their gap under the counts, each one's height, and the gap between. 🎛️ */
	const METER_GAP = 12;
	const STRIP_H = 6;
	const STRIP_GAP = 2;
	const METER_H = 3 * STRIP_H + 2 * STRIP_GAP;
	const BOTTOM = 10;

	let boxH = $state(0);
	/** The featured 5★'s bust, and the standard character's circle at the same face size. */
	const FULL = CHASE_AVATAR.full;
	const faceR = (FULL * CHASE_AVATAR.circle) / 2;
	/** The bar sits just inside the bust standing on it (⚓ Nate 2026-12-14). */
	const BW = FULL - 2 * OVERHANG;
	const below = TOTAL_Y + METER_GAP + METER_H + BOTTOM;
	/** The scrollbar's room under the row. */
	const SCROLLBAR = 14;
	const plotH = $derived(Math.max(PLOT_MIN, Math.min(PLOT_MAX, boxH - TOP - below - SCROLLBAR)));

	type Col = { chase: Chase | null; open: boolean; lost?: Five; top?: Five; total: number };
	const cols = $derived<Col[]>([
		...history.chases.map((c) => ({
			chase: c,
			open: false,
			lost: c.lost,
			top: c.top,
			total: c.total
		})),
		...(history.open
			? [
					{
						chase: null,
						open: true,
						lost: history.open.lost,
						total: (history.open.lost?.pity ?? 0) + history.open.wishes
					}
				]
			: [])
	]);
	const max = $derived(Math.max(90, Math.ceil(Math.max(0, ...cols.map((c) => c.total)) / 30) * 30));
	const y = (w: number) => TOP + plotH - (w / max) * plotH;
	const width = $derived(cols.length * CW + 8);
	const height = $derived(TOP + plotH + below);
	const meterY0 = $derived(TOP + plotH + TOTAL_Y + METER_GAP);
	/** The top of the strip for counter point `j` (1 at the bottom). */
	const stripY = (j: number) => meterY0 + METER_H - j * STRIP_H - (j - 1) * STRIP_GAP;
	/**
	 * A standard character's centre inside a loss's block: at its top, a few
	 * pixels in; or, on a block too short to hold it, resting on its floor.
	 */
	const faceY = (top: number, floor: number) =>
		Math.min(top + RIM + CUT + faceR, floor - RIM - CUT - faceR);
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
	 * The strips: for each point of the counter, the runs of columns that had
	 * at least that many, so a column at 3 has all three and a column at 1
	 * has one.
	 */
	const strips = $derived.by(() => {
		const out: { j: number; a: number; b: number }[] = [];
		for (let j = 1; j <= 3; j++) {
			let a = -1;
			cols.forEach((c, ci) => {
				const on = (counterIn(c) ?? 0) >= j;
				if (on && a < 0) a = ci;
				if (!on && a >= 0) {
					out.push({ j, a, b: ci });
					a = -1;
				}
			});
			if (a >= 0) out.push({ j, a, b: cols.length });
		}
		return out;
	});

	let sel = $state(-1);
	/** The chosen column: the newest finished chase until one is picked. */
	const at = $derived(
		sel >= 0 && sel < cols.length
			? sel
			: cols.length - (cols[cols.length - 1]?.open && cols.length > 1 ? 2 : 1)
	);

	// ── 4★ highlight ──────────────────────────────────────────────────────
	const fours = $derived(fourStarCharacters(history));
	let pick = $state<string | null>(null);
	/** The picked character's copies, each at its column and its place in it. */
	const ticks = $derived.by(() => {
		if (!pick) return [];
		const out: { col: number; at: number }[] = [];
		cols.forEach((c, ci) => {
			const from = c.chase ? c.chase.from : history.open!.from;
			const to = c.chase ? c.chase.to : history.wishes.length - 1;
			for (let i = from; i <= to; i++) {
				const w = history.wishes[i];
				if (w.star === 4 && w.character && w.name === pick) out.push({ col: ci, at: i - from + 1 });
			}
		});
		return out;
	});
	const copies = $derived(fours.find((f) => f.name === pick)?.copies ?? 0);

	const avatar = (name: string, size: 'circle' | 'full' = 'circle') => {
		const id = characterIdOf(name);
		return id && hasAvatar(id) ? getAvatar(id, $siteSettings.useNewOutfits, size) : null;
	};

	// ── The readout ───────────────────────────────────────────────────────
	const head = $derived.by(() => {
		const c = cols[at];
		if (!c) return '';
		if (c.open) {
			const n = history.open!.wishes;
			return c.lost
				? m.tr_chase_open_held({ count: n, lost: c.lost.name })
				: m.tr_chase_open({ count: n });
		}
		const top = c.top!;
		const b = characterBannerOf(top.time, top.name);
		return b
			? m.tr_chase_head({
					name: top.name,
					count: c.total,
					version: versionLabel(b.version),
					banner: b.banner
				})
			: m.tr_chase_head_bare({ name: top.name, count: c.total });
	});
	const line = $derived.by(() => {
		const c = cols[at];
		if (!c || c.open) return '';
		const top = c.top!;
		if (c.lost)
			return m.tr_chase_lost({ lost: c.lost.name, lostPity: c.lost.pity, pity: top.pity });
		if (top.kind === 'radiance') return m.tr_chase_radiance({ pity: top.pity });
		if (top.kind === 'won') return m.tr_chase_won({ pity: top.pity });
		return m.tr_chase_guarantee({ pity: top.pity });
	});
	const extra = $derived(
		pick
			? copies > 7
				? m.tr_copies_past_c6({ name: pick, count: copies })
				: m.tr_copies({ name: pick, count: copies })
			: ''
	);

	// ── Keys and scrolling ────────────────────────────────────────────────
	let scroller = $state<HTMLDivElement>();
	let plot = $state<SVGSVGElement>();
	function choose(i: number, focus = false) {
		sel = Math.max(0, Math.min(cols.length - 1, i));
		if (focus) plot?.querySelector<SVGGElement>(`[data-col="${sel}"]`)?.focus();
		const s = scroller;
		if (!s) return;
		const x = sel * CW;
		const view = s.clientWidth;
		if (x < s.scrollLeft || x + CW > s.scrollLeft + view) s.scrollLeft = x - view / 2;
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
	// Open at the newest column, and again when the history changes.
	$effect(() => {
		void cols.length;
		const s = scroller;
		if (s) requestAnimationFrame(() => (s.scrollLeft = s.scrollWidth));
	});
</script>

<div class="cv">
	<div class="cv-bar">
		<div class="setup-bar" role="group" aria-label={m.tr_highlight()}>
			<BandMenu align="start" ariaLabel="{m.tr_highlight()}: {pick ?? m.tr_highlight_none()}">
				{#snippet face()}
					<span class="setup-key">{m.tr_highlight()}</span>
					<span class="setup-val">{pick ?? m.tr_highlight_none()}</span>
				{/snippet}
				{#snippet items(close)}
					{#each [null, ...fours.map((f) => f.name)] as name (name ?? '')}
						<button
							class="band-menu-item cv-pick"
							role="menuitemradio"
							aria-checked={pick === name}
							onclick={() => {
								pick = name;
								close();
							}}
							><span class="cv-check"
								>{#if pick === name}<Mark name="check" size={13} />{/if}</span
							>
							{name ?? m.tr_highlight_none()}
							{#if name}<span class="cv-count">{fours.find((f) => f.name === name)?.copies}</span
								>{/if}</button
						>
					{/each}
				{/snippet}
			</BandMenu>
		</div>
	</div>

	<p class="cv-read" aria-live="polite">
		<span class="cv-head">{head}</span>
		<span class="cv-line">{[line, extra].filter(Boolean).join(' · ')}</span>
	</p>

	<!-- Measured, then drawn to fit: `contain: size` with a floor, so a redraw
	     never ratchets the row taller (.claude/rules/visualizers.md). -->
	<div class="cv-frame">
		<svg class="cv-axis" width={AXIS_W} {height} aria-hidden="true">
			{#each Array.from({ length: max / 90 + 1 }, (_, k) => k * 90) as v (v)}
				<text x={AXIS_W - 6} y={y(v) + 4} text-anchor="end">{v}</text>
			{/each}
		</svg>
		<div class="cv-scroll" bind:this={scroller} bind:clientHeight={boxH}>
			<div class="cv-row">
				<svg
					bind:this={plot}
					class="cv-plot"
					{width}
					{height}
					role="group"
					aria-label={m.tr_chases_aria()}
				>
					<defs><FateGradient id={gradient} /></defs>
					{#each Array.from({ length: max / 90 }, (_, k) => (k + 1) * 90) as v (v)}
						<line class="cv-grid" x1="0" x2={width} y1={y(v)} y2={y(v)} />
					{/each}
					<line class="cv-base" x1="0" x2={width} y1={y(0)} y2={y(0)} />

					{#each strips as st (st.j + ':' + st.a)}
						<rect
							class="cv-strip"
							x={CW * st.a + 2}
							y={stripY(st.j)}
							width={CW * (st.b - st.a) - 4}
							height={STRIP_H}
							rx="1"
						/>
					{/each}

					{#each cols as c, ci (ci)}
						{@const cx = CW * (ci + 0.5)}
						{@const x0 = cx - BW / 2}
						{@const base = c.lost?.pity ?? 0}
						{@const topFloor = y(base) - (c.lost ? STACK_GAP : 0)}
						{@const dim = pick ? 0.5 : 1}
						{@const lossY = c.lost ? faceY(y(c.lost.pity), y(0)) : null}
						{@const cut = lossY === null ? undefined : `url(#${uid}-cut${ci})`}
						<g
							class="cv-col"
							class:is-sel={ci === at}
							data-col={ci}
							role="button"
							tabindex={ci === at ? 0 : -1}
							aria-label={c.open
								? m.tr_chase_open({ count: history.open!.wishes })
								: `${c.top!.name}, ${c.total}`}
							aria-pressed={ci === at}
							onclick={() => choose(ci)}
							onkeydown={onKey}
						>
							<rect
								class="cv-hit"
								x={CW * ci + 2}
								y={4}
								width={CW - 4}
								height={TOP - 4 + plotH + TOTAL_Y + 6}
								rx="6"
							/>
							{#if lossY !== null}
								<!-- The loss's avatar is cut out of the bars, with a sliver of
								     night around it. -->
								<mask id="{uid}-cut{ci}" maskUnits="userSpaceOnUse">
									<rect x={CW * ci} y="0" width={CW} {height} fill="#fff" />
									<circle {cx} cy={lossY} r={faceR + CUT} fill="#000" />
								</mask>
							{/if}
							{#if c.lost}
								<rect
									class="cv-lost"
									x={x0}
									y={y(c.lost.pity)}
									width={BW}
									height={y(0) - y(c.lost.pity)}
									fill-opacity={dim}
									mask={cut}
								/>
							{/if}
							{#if c.open}
								<rect
									class="cv-open"
									x={x0 + 0.5}
									y={y(c.total)}
									width={BW - 1}
									height={Math.max(0, topFloor - y(c.total))}
									mask={cut}
								/>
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
									mask={cut}
								/>
							{/if}

							<!-- Who each run ended on, with no rings: the bars say how. A
							     loss's standard character is cut into its block; the
							     featured 5★ stands on the bar. -->
							{#if c.lost && lossY !== null}
								<RingAvatar
									x={cx}
									y={lossY}
									r={faceR}
									kind={null}
									src={avatar(c.lost.name)}
									name={c.lost.name}
									{gradient}
								/>
							{/if}
							{#if c.top}
								{@const bust = avatar(c.top.name, 'full')}
								{@const bustY = standY(c, lossY)}
								{#if bust}
									<image
										href={bust}
										x={cx - FULL / 2}
										y={bustY}
										width={FULL}
										height={FULL}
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

							<text class="cv-n" x={cx} y={y(0) + TOTAL_Y} text-anchor="middle">{c.total}</text>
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
			>{m.tr_legend_won()}
		</li>
		<li>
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
		</li>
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
	.cv-pick {
		gap: 0.4rem;
	}
	.cv-check {
		display: inline-flex;
		width: 14px;
	}
	.cv-count {
		margin-left: auto;
		padding-left: 1rem;
		color: var(--muted);
		font-variant-numeric: tabular-nums;
	}
	.cv-read {
		display: flex;
		flex-direction: column;
		min-height: 2.9em;
		margin: 0;
		font-size: var(--fs-md);
		line-height: var(--lh-snug);
	}
	.cv-head {
		font-weight: var(--fw-semibold);
		color: var(--text);
	}
	.cv-line {
		color: var(--muted);
	}
	.cv-scroll {
		flex: 1;
		min-width: 0;
		mask-image: linear-gradient(to right, transparent, #000 var(--cv-fade, 12px));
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
	   slab behind it; the scroller fades its first few pixels instead. */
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
	.cv-hit {
		fill: transparent;
	}
	.cv-col.is-sel .cv-hit {
		fill: color-mix(in srgb, var(--text) 6%, transparent);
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
	.cv-open {
		fill: none;
		stroke: var(--chart-rule);
		stroke-dasharray: 3 3;
	}
	.cv-n {
		fill: var(--chart-ink);
		font-size: 12px;
		font-variant-numeric: tabular-nums;
	}
	.cv-col.is-sel .cv-n {
		fill: var(--text);
		font-weight: var(--fw-semibold);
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
