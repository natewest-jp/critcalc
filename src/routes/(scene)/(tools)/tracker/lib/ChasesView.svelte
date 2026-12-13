<!-- Chases (docs/design/wish-history-plan.md §6): one column for each featured
	 5★ chased. A lost 50/50 and the guarantee it gave are one chase, stacked:
	 the loss a dim block under the guarantee. Neutral bars, color for the
	 moments. Under each column, the 5★'s ringed avatar and the Radiance counter
	 after it; above it, the loss's avatar, a Radiance's star, or a short
	 chase's count. 4★s show only when a character is highlighted. No time
	 axis: that is the Timeline's job. It scrolls sideways and opens at the
	 newest column. -->
<script lang="ts">
	import { m } from '$lib/paraglide/messages';
	import { siteSettings } from '$lib/stores';
	import { getAvatar, hasAvatar } from '$lib/utils/getAvatar';
	import BandMenu from '$lib/components/BandMenu.svelte';
	import Mark from '$lib/components/Mark.svelte';
	import RingAvatar from './RingAvatar.svelte';
	import FateGradient from './FateGradient.svelte';
	import { AVATAR_R } from './marks';
	import { characterIdOf } from './portraits';
	import { characterBannerOf, versionLabel } from './banners';
	import { fourStarCharacters, type CharacterHistory, type Chase, type Five } from './history';

	let { history }: { history: CharacterHistory } = $props();

	const uid = $props.id();
	const gradient = `${uid}-fate`;

	// ── Geometry (🎛️ Nate's by eye) ───────────────────────────────────────
	/** A column's width, and its bar's. */
	const CW = 56;
	const BW = 26;
	/** The gap between a loss and the guarantee above it. */
	const STACK_GAP = 2;
	/** Room above the tallest column, for the top slot. */
	const TOP = 40;
	/** A chase at or under this many wishes shows its count on top. */
	const SHORT = 50;
	/** The y axis's width (it stays put while the columns scroll). */
	const AXIS_W = 40;
	/** The plot's height: what the view has, held between these. */
	const PLOT_MIN = 200;
	const PLOT_MAX = 640;
	const PORTRAIT_GAP = 12;
	const METER_GAP = 8;
	const BOTTOM = 10;

	let boxH = $state(0);
	const portraitR = AVATAR_R.chases;
	const portraitRow = portraitR * 2 + 8;
	const below = PORTRAIT_GAP + portraitRow + METER_GAP + 6 + BOTTOM;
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
	const portraitY = $derived(TOP + plotH + PORTRAIT_GAP + portraitR + 4);
	const meterY = $derived(portraitY + portraitR + 4 + METER_GAP);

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

	const avatar = (name: string) => {
		const id = characterIdOf(name);
		return id && hasAvatar(id) ? getAvatar(id, $siteSettings.useNewOutfits, 'circle') : null;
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

	/** A five-pointed star, as geometry (never a glyph: the sub-pixel laws). */
	const star = (x: number, yy: number, r: number) => {
		const p: string[] = [];
		for (let k = 0; k < 10; k++) {
			const a = (Math.PI / 5) * k - Math.PI / 2;
			const rr = k % 2 ? r * 0.45 : r;
			p.push(`${(x + rr * Math.cos(a)).toFixed(2)},${(yy + rr * Math.sin(a)).toFixed(2)}`);
		}
		return `M${p.join('L')}Z`;
	};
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

					{#each cols as c, ci (ci)}
						{@const cx = CW * (ci + 0.5)}
						{@const x0 = cx - BW / 2}
						{@const base = c.lost?.pity ?? 0}
						{@const dim = pick ? 0.5 : 1}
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
								y={TOP - 30}
								width={CW - 4}
								height={plotH + 30 + below - BOTTOM}
								rx="6"
							/>
							{#if c.lost}
								<rect
									class="cv-lost"
									x={x0}
									y={y(c.lost.pity)}
									width={BW}
									height={y(0) - y(c.lost.pity)}
									fill-opacity={dim}
								/>
							{/if}
							{#if c.open}
								<rect
									class="cv-open"
									x={x0 + 0.5}
									y={y(c.total)}
									width={BW - 1}
									height={Math.max(0, y(base) - y(c.total) - (c.lost ? STACK_GAP : 0))}
								/>
							{:else}
								{@const top = c.top!}
								<rect
									class="cv-top"
									class:is-gold={top.kind === 'won' || top.kind === 'radiance'}
									x={x0}
									y={y(c.total)}
									width={BW}
									height={Math.max(1, y(base) - y(c.total) - (c.lost ? STACK_GAP : 0))}
									rx="2"
									fill-opacity={dim}
								/>
							{/if}

							<!-- The top slot: how the chase ended. -->
							{#if c.lost}
								<RingAvatar
									x={cx}
									y={y(c.total) - AVATAR_R.chasesLost - 6}
									r={AVATAR_R.chasesLost}
									kind="lost"
									src={avatar(c.lost.name)}
									name={c.lost.name}
									{gradient}
								/>
							{:else if c.top?.kind === 'radiance'}
								<path class="cv-star" d={star(cx, y(c.total) - 12, 8)} />
							{:else if !c.open && c.total <= SHORT}
								<text class="cv-n" x={cx} y={y(c.total) - 6} text-anchor="middle">{c.total}</text>
							{/if}

							<!-- The 5★, and the counter after it. -->
							{#if c.top}
								<RingAvatar
									x={cx}
									y={portraitY}
									r={portraitR}
									kind={c.top.kind}
									src={avatar(c.top.name)}
									name={c.top.name}
									{gradient}
								/>
								{#if c.top.counter !== null}
									{#each [0, 1, 2] as k (k)}
										<rect
											class="cv-pip"
											class:is-on={k < c.top.counter}
											x={cx - 15 + k * 11}
											y={meterY}
											width="8"
											height="5"
											rx="1"
										/>
									{/each}
								{/if}
							{/if}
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
			<svg width="14" height="14" aria-hidden="true"
				><path class="cv-star" d={star(7, 7.5, 6)} /></svg
			>{m.tr_legend_radiance()}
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
	.cv-star {
		fill: var(--wish-won);
	}
	.cv-n {
		fill: var(--text);
		font-size: 12px;
	}
	.cv-pip {
		fill: var(--chart-grid);
	}
	.cv-pip.is-on {
		fill: var(--wish-won);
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
