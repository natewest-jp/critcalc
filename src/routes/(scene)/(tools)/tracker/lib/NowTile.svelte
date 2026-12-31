<!-- When the next featured 5★ is likely, on the Overview's one sheet of glass
	 (docs/design/wish-history-plan.md §6): pity, the chance the next 5★ is the
	 featured character, and the curve, with each spike's pulls and chance
	 written beside it. The whole tile is the door to Odds.

	 With no history it stands under the invitation and reads Odds' own
	 settings instead, so it already works for a player who doesn't track
	 their wishes. `intro` says so, and gives the door a button's face.

	 The type sizes (`--ov-t1` to `--ov-t4`), the inset, and the glass are the
	 Tracker page's. -->
<script lang="ts">
	import { m } from '$lib/paraglide/messages';
	import { htmlLang } from '$lib/i18n/locale';
	import FateGradient from './FateGradient.svelte';
	import { counterText } from './counterText';
	import { BANNERS, RADIANCE_RESET, type CounterReading } from './wish';
	import { landings, nextFeatured, nextFeaturedPmf, nextFive, type Standing } from './readouts';

	let {
		standing,
		assumed = RADIANCE_RESET,
		intro,
		onOpen
	}: {
		standing: Standing;
		/** What a counter that isn't known is read as (`readouts.ts` Standing). */
		assumed?: CounterReading | null;
		/** With no history: what Odds does without one. */
		intro?: { title: string; body: string };
		onOpen: () => void;
	} = $props();

	const uid = $props.id();
	const gradient = `${uid}-fate`;
	const HARD = BANNERS.character.hard;

	const next = $derived(nextFive(standing));
	const chance = $derived(nextFeatured(standing, assumed));
	const spikes = $derived(landings(standing, assumed));
	const count = (n: number) => n.toLocaleString(htmlLang());
	const range = (a: number, b: number) => (a === b ? count(a) : `${count(a)}–${count(b)}`);
	/** A chance in whole percent: 100 only when it is certain. */
	const percent = (p: number) => (p > 1 - 1e-9 ? 100 : Math.min(99, Math.round(p * 100)));

	let boxW = $state(0);
	let boxH = $state(0);
	/** Room under the curve for its numbers. */
	const FOOT = 18;

	/**
	 * The curve: the chance each pull from now brings the next featured 5★. Each
	 * spike is painted as the Chases would paint that outcome: the 50/50 won,
	 * a likely Radiance, or the guarantee.
	 */
	const odds = $derived.by(() => {
		const w = boxW;
		const h = boxH;
		if (!w || !h) return null;
		const pmf = nextFeaturedPmf(standing, assumed);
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
			const end = odds.spikes[k + 1]?.x1 ?? boxW;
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
</script>

<button
	class="nt ctx-glass"
	class:has-intro={intro}
	onclick={onOpen}
	aria-describedby={intro && `${uid}-title ${uid}-body`}
	aria-label={m.tr_ov_open({ view: m.tr_view_odds() })}
>
	{#if intro}
		<span class="nt-intro">
			<span class="nt-words">
				<span class="nt-title" id="{uid}-title">{intro.title}</span>
				<span class="nt-body" id="{uid}-body">{intro.body}</span>
			</span>
			<span class="btn btn--primary nt-go">{m.tr_ov_open_odds()}</span>
		</span>
	{/if}
	<span class="nt-thirds">
		<span class="nt-stat">
			<span class="nt-fig">{standing.pity}</span>
			<span class="nt-label">{m.tr_ov_pity()}</span>
			<span class="nt-sub">{m.tr_ov_to_hard({ count: HARD - standing.pity })}</span>
		</span>
		<span class="nt-stat nt-stat--next">
			<span class="nt-fig">{m.tr_ov_percent({ chance: percent(chance) })}</span>
			<span class="nt-label">{m.tr_ov_next_featured()}</span>
			<span class="nt-state">
				<strong class:is-held={next !== 'fifty'}
					>{next === 'guaranteed'
						? m.tr_next_guaranteed()
						: next === 'radiance'
							? m.tr_next_radiance()
							: m.tr_next_fifty()}</strong
				>
				{#if standing.counter !== null}
					<span class="nt-counter">
						<svg class="nt-strips" width="12" height="13" aria-hidden="true">
							<!-- A strip for each 50/50 lost, which is three points: a
							     pixel each, filling from the foot. -->
							{#each [0, 1, 2] as j (j)}
								{@const foot = 13 - j * 5}
								{@const on = Math.max(0, Math.min(3, standing.counter - j * 3))}
								<rect class="nt-strip" x="0" y={foot - 3} width="12" height="3" rx="1" />
								<rect
									class="nt-strip is-on"
									x="0"
									y={foot - on}
									width="12"
									height={on}
									rx={on === 3 ? 1 : 0}
								/>
							{/each}
						</svg>
						{m.vz_wish_radiance_counter_counter({
							counter: counterText(standing.counter, standing.spread)
						})}
					</span>
				{/if}
			</span>
		</span>
	</span>
	<span class="nt-cap"><strong>{m.tr_view_odds()}</strong> {m.tr_ov_odds_q()}</span>
	<span class="nt-curve">
		<span class="nt-whens" class:is-placed={labelX}>
			{#each spikes as s, k (k)}
				<span class="nt-when" bind:offsetWidth={labelW[k]} style:left="{labelX?.[k] ?? 0}px">
					<span class="nt-fig is-second"
						>{m.tr_ov_landing({ count: s.to, range: range(s.from, s.to) })}</span
					>
					<span class="nt-sub">{m.tr_ov_by_then({ chance: percent(s.chance) })}</span>
				</span>
			{/each}
		</span>
		<span class="nt-plot" bind:clientWidth={boxW} bind:clientHeight={boxH}>
			{#if odds}
				<svg width={boxW} height={boxH} aria-hidden="true">
					<defs><FateGradient id={gradient} /></defs>
					<path class="nt-pmf" d={odds.d} />
					{#each odds.spikes as s, k (k)}
						<path
							class="nt-spike is-{s.paint}"
							style:fill={s.paint === 'radiance' ? `url(#${gradient})` : undefined}
							d={s.d}
						/>
					{/each}
					<line class="nt-base" x1="0" x2={boxW} y1={odds.base} y2={odds.base} />
					<text class="nt-ax" x="0" y={boxH - 4}>{m.tr_ov_now()}</text>
					<text class="nt-ax" x={boxW} y={boxH - 4} text-anchor="end">{odds.max}</text>
				</svg>
			{/if}
		</span>
	</span>
</button>

<style>
	.nt {
		display: flex;
		flex-direction: column;
		width: 100%;
		min-width: 0;
		box-sizing: border-box;
		margin: 0;
		padding: var(--ov-inset);
		border: 0;
		border-radius: var(--r-sm);
		background: var(--ov-glass);
		color: var(--text);
		font: inherit;
		text-align: start;
		cursor: pointer;
		transition: background-color var(--t-snap);
	}
	@media (hover: hover) {
		.nt:hover {
			background: var(--glass-panel);
		}
		.nt:hover .nt-go {
			background: var(--control-face-hover);
		}
	}
	.nt:focus-visible {
		outline: 1.5px solid var(--accent);
		outline-offset: 2px;
	}
	.nt-intro {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		justify-content: space-between;
		gap: 0.75rem 1.5rem;
		margin-bottom: 1.25rem;
	}
	/* The invitation's own title and text, so Odds reads as the second way in
	   (⚓ Nate 2026-12-15). */
	.nt-words {
		display: flex;
		flex-direction: column;
		gap: 0.5rem;
	}
	.nt-title {
		font-family: var(--font-display);
		font-size: var(--ov-title);
		font-weight: var(--fw-semibold);
		line-height: 1.1;
	}
	.nt-body {
		font-size: var(--fs-xl);
		text-wrap: pretty;
	}
	.nt-go {
		min-height: var(--ui-ctl-h);
		padding-inline: 1rem;
	}

	/* ── Type ── As the Overview's: two figures, a label, a line of detail. */
	.nt-fig {
		font-size: var(--ov-t1);
		font-weight: var(--fw-bold);
		line-height: 1;
		font-variant-numeric: tabular-nums;
		white-space: nowrap;
	}
	.nt-fig.is-second {
		font-size: var(--ov-t2);
	}
	.nt-label {
		font-size: var(--ov-t3);
		font-weight: var(--fw-semibold);
		line-height: var(--lh-snug);
	}
	.nt-sub {
		font-size: var(--ov-t4);
		line-height: var(--lh-snug);
		color: var(--chart-ink);
	}

	/* ── The figures ── On the same thirds as the other banners under them. */
	.nt-thirds {
		display: grid;
		grid-template-columns: repeat(3, minmax(0, 1fr));
		column-gap: 1.75rem;
	}
	.nt-stat {
		display: flex;
		flex-direction: column;
		gap: 0.2rem;
	}
	.nt-stat .nt-label {
		margin-top: 0.25rem;
	}
	.nt-stat--next {
		grid-column: span 2;
	}
	.nt-state {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 0.1rem 1rem;
		font-size: var(--ov-t4);
		line-height: var(--lh-snug);
		color: var(--chart-ink);
	}
	.nt-state strong {
		font-weight: var(--fw-semibold);
		color: var(--text);
	}
	.nt-state strong.is-held {
		color: var(--accent);
	}
	.nt-counter {
		display: inline-flex;
		align-items: center;
		gap: 0.4rem;
	}
	.nt-strip {
		fill: color-mix(in srgb, var(--wish-guarantee) 22%, transparent);
	}
	.nt-strip.is-on {
		fill: var(--wish-guarantee);
	}

	/* Under the invitation the tile has the view's whole width and about half
	   its height, so on a desk the figures stand beside the curve. */
	@container (min-width: 60rem) {
		.nt.has-intro {
			display: grid;
			grid-template-columns: minmax(0, 2fr) minmax(0, 3fr);
			grid-template-rows: auto auto minmax(0, 1fr);
			column-gap: 3rem;
		}
		.has-intro .nt-intro {
			grid-column: 1 / -1;
		}
		.has-intro .nt-thirds {
			grid-row: 2 / 4;
			grid-template-columns: repeat(2, minmax(0, 1fr));
			align-content: center;
		}
		.has-intro .nt-stat--next {
			grid-column: auto;
		}
		.has-intro .nt-cap {
			grid-area: 2 / 2;
			margin-top: 0;
		}
		.has-intro .nt-curve {
			grid-area: 3 / 2;
		}
	}

	/* ── The curve ── Each spike's numbers beside it, or above on a phone. */
	.nt-curve {
		flex: 1;
		position: relative;
		display: flex;
		flex-direction: column;
		min-height: 9rem;
		margin-top: 0.5rem;
	}
	.nt-whens {
		display: flex;
		flex-wrap: wrap;
		gap: 0.5rem 1.75rem;
	}
	.nt-whens:not(.is-placed) {
		margin-block: 0.25rem 0.5rem;
	}
	.nt-when {
		display: flex;
		flex-direction: column;
		gap: 0.15rem;
	}
	.nt-whens.is-placed .nt-when {
		position: absolute;
		bottom: calc(18px + 1.25rem);
	}

	.nt-cap {
		margin-top: 1.1rem;
		font-size: var(--ov-t4);
		color: var(--chart-ink);
	}
	.nt-cap strong {
		margin-right: 0.4rem;
		font-size: var(--ov-t3);
		font-weight: var(--fw-semibold);
		color: var(--text);
	}
	/* Measured, then drawn to fit: `contain: size` with a floor, so a redraw
	   never ratchets the tile taller (.claude/rules/visualizers.md). */
	.nt-plot {
		display: block;
		flex: 1;
		min-width: 0;
		min-height: 5rem;
		contain: size;
	}
	.nt-plot svg {
		display: block;
	}
	.nt-pmf {
		fill: color-mix(in srgb, var(--wish-guarantee) 35%, transparent);
	}
	.nt-spike {
		fill: var(--wish-guarantee);
	}
	.nt-spike.is-won {
		fill: var(--wish-won);
	}
	.nt-base {
		stroke: var(--chart-rule);
	}
	.nt-ax {
		fill: var(--chart-dim);
		font-size: 11px;
		font-variant-numeric: tabular-nums;
	}
</style>
