<!-- A luck figure's track on the Overview: the player's figure as a fill from
	 zero, and what the model expects as a tick with its number under it, so
	 the comparison is seen rather than read in a sentence (⚓ Nate
	 2026-12-15: not "The model expects" three times). A fill can be split
	 (the 50/50s won: by Radiance, then plain). `ends` stand faces over the
	 track at their figures (the shortest and longest chases). Drawn to its
	 measured width. -->
<script lang="ts">
	import FateGradient from './FateGradient.svelte';

	type Paint = 'you' | 'won' | 'radiance';
	type End = { at: number; src: string | null; name: string; n: number; label: string };
	let {
		max,
		fill,
		tick,
		tickLabel,
		ends = []
	}: {
		max: number;
		/** Segments from zero, in order: each runs from the last one's end to `to`. */
		fill: { to: number; paint: Paint }[];
		tick: number;
		tickLabel: string;
		ends?: End[];
	} = $props();

	const uid = $props.id();
	let w = $state(0);

	// 🎛️ The bar's thickness, how far the tick reaches past it, and a face's radius.
	const BAR = 8;
	const REACH = 5;
	const FACE_R = 13;
	// 🎛️ The least width that holds both faces' captions; under it, their numbers alone.
	const CAPTIONS = 195;

	const top = $derived(ends.length ? 14 + 4 + FACE_R * 2 + 5 : REACH + 1);
	const height = $derived(top + BAR + REACH + 15);
	const x = (v: number) => 1 + Math.max(0, Math.min(1, v / max)) * Math.max(0, w - 2);
	const segs = $derived.by(() => {
		let from = 0;
		return fill.map((f) => {
			const s = { x: x(from), w: Math.max(0, x(f.to) - x(from)), paint: f.paint };
			from = f.to;
			return s;
		});
	});
</script>

<div class="lt" bind:clientWidth={w}>
	{#if w}
		<svg width={w} {height} aria-hidden="true">
			<defs><FateGradient id="{uid}-fate" /></defs>
			<rect class="lt-bed" x="0" y={top} width={w} height={BAR} rx={BAR / 2} />
			{#each segs as s, k (k)}
				<rect
					class="lt-fill is-{s.paint}"
					x={s.x}
					y={top}
					width={s.w}
					height={BAR}
					rx={k === 0 ? BAR / 2 : 0}
					style:fill={s.paint === 'radiance' ? `url(#${uid}-fate)` : undefined}
				/>
			{/each}
			{#each ends as e (e.label)}
				{@const ex = x(e.at)}
				{@const left = ex < w / 2}
				{@const cx = Math.max(FACE_R, Math.min(w - FACE_R, ex))}
				<g>
					<title>{e.name}</title>
					<text
						class="lt-cap"
						x={left ? cx - FACE_R : cx + FACE_R}
						y="11"
						text-anchor={left ? 'start' : 'end'}
						><tspan class="lt-n">{e.n}</tspan>{w >= CAPTIONS ? ` ${e.label}` : ''}</text
					>
					<clipPath id="{uid}-{e.label}"><circle {cx} cy={18 + FACE_R} r={FACE_R} /></clipPath>
					{#if e.src}
						<image
							href={e.src}
							x={cx - FACE_R}
							y="18"
							width={FACE_R * 2}
							height={FACE_R * 2}
							clip-path="url(#{uid}-{e.label})"
						/>
					{:else}
						<circle class="lt-blank" {cx} cy={18 + FACE_R} r={FACE_R} />
					{/if}
					<line class="lt-stem" x1={ex} x2={ex} y1={18 + FACE_R * 2 + 1} y2={top} />
				</g>
			{/each}
			<line class="lt-tick" x1={x(tick)} x2={x(tick)} y1={top - REACH} y2={top + BAR + REACH} />
			<text
				class="lt-tick-n"
				x={x(tick)}
				y={top + BAR + REACH + 13}
				text-anchor={x(tick) < 24 ? 'start' : x(tick) > w - 24 ? 'end' : 'middle'}>{tickLabel}</text
			>
		</svg>
	{/if}
</div>

<style>
	.lt {
		min-width: 0;
	}
	.lt svg {
		display: block;
	}
	.lt-bed {
		fill: color-mix(in srgb, var(--wish-guarantee) 16%, transparent);
	}
	.lt-fill.is-you {
		fill: var(--wish-guarantee);
	}
	.lt-fill.is-won {
		fill: var(--wish-won);
	}
	.lt-tick {
		stroke: var(--text);
		stroke-width: 2;
	}
	.lt-tick-n {
		fill: var(--text);
		font-size: 12px;
		font-weight: var(--fw-semibold);
		font-variant-numeric: tabular-nums;
	}
	.lt-cap {
		fill: var(--muted);
		font-size: 12px;
	}
	.lt-n {
		fill: var(--text);
		font-weight: var(--fw-bold);
	}
	.lt-stem {
		stroke: var(--muted);
		stroke-width: 1;
	}
	.lt-blank {
		fill: var(--wish-lost);
	}
</style>
