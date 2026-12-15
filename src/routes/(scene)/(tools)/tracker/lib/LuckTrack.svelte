<!-- A luck figure's track on the Overview: the player's figure as a fill from
	 zero, and what the model expects as a tick with its number and one word
	 under it, so the comparison is seen rather than read in a sentence, and
	 the tick says what it is where it stands (⚓ Nate 2026-12-15: a line under
	 the tracks went unnoticed). A fill can be split (the 50/50s won: by
	 Radiance, then plain), and is one rounded bar either way. `ends` stand
	 faces over the track at their figures (the shortest and longest chases).
	 Drawn to its measured width. -->
<script lang="ts">
	import { m } from '$lib/paraglide/messages';
	import FateGradient from './FateGradient.svelte';
	import { placeEnds } from './captions';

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

	// 🎛️ The bar's thickness, how far the tick reaches past it, and a face's
	// radius to the outside of its 1px border.
	const BAR = 8;
	const REACH = 5;
	const FACE_R = 12;
	// A caption's size and line.
	const CAP = 12;
	const CAP_LINE = 14;

	let box = $state<HTMLDivElement>();
	let pen: CanvasRenderingContext2D | null = null;
	/** A caption's width in the page's own face, its number bold. */
	function widthOf(text: string, bold = false) {
		pen ??= document.createElement('canvas').getContext('2d');
		if (!pen || !box) return text.length * 7;
		pen.font = `${bold ? 700 : 400} ${CAP}px ${getComputedStyle(box).fontFamily}`;
		return pen.measureText(text).width;
	}
	const placed = $derived(
		w
			? placeEnds(
					ends.map((e) => {
						const number = widthOf(String(e.n), true);
						const words = widthOf(e.label);
						return { at: x(e.at), number, words, line: number + widthOf(' ') + words };
					}),
					w,
					FACE_R
				)
			: null
	);
	/** The faces' top edge, under one line of caption or two. */
	const faceY = $derived(CAP_LINE + 4 + (placed?.mode === 'stacked' ? CAP_LINE : 0));
	const top = $derived(ends.length ? faceY + FACE_R * 2 + 5 : REACH + 1);
	const height = $derived(top + BAR + REACH + 15);
	const x = (v: number) => 1 + Math.max(0, Math.min(1, v / max)) * Math.max(0, w - 2);
	/**
	 * Drawn last segment first, each from zero, so the next one lies under it
	 * and no seam of night shows where two meet.
	 */
	const segs = $derived(
		fill.map((f) => ({ w: Math.max(0, x(f.to) - x(0)), paint: f.paint })).reverse()
	);
	/** The whole fill's width, whose ends are the rounded ones. */
	const filled = $derived(Math.max(0, ...segs.map((s) => s.w)));
	/** The tick's label, measured, so it stays inside the track's ends. */
	let tickW = $state(0);
	const tickX = $derived(Math.max(tickW / 2, Math.min(w - tickW / 2, x(tick))));
</script>

<div class="lt" bind:this={box} bind:clientWidth={w}>
	{#if w}
		<svg width={w} {height} aria-hidden="true">
			<defs><FateGradient id="{uid}-fate" /></defs>
			<rect class="lt-bed" x="0" y={top} width={w} height={BAR} rx={BAR / 2} />
			<clipPath id="{uid}-fill"
				><rect x={x(0)} y={top} width={filled} height={BAR} rx={BAR / 2} /></clipPath
			>
			<g clip-path="url(#{uid}-fill)">
				{#each segs as s, k (k)}
					<rect
						class="lt-fill is-{s.paint}"
						x={x(0)}
						y={top}
						width={s.w}
						height={BAR}
						style:fill={s.paint === 'radiance' ? `url(#${uid}-fate)` : undefined}
					/>
				{/each}
			</g>
			{#each ends as e, k (e.label)}
				{@const ex = x(e.at)}
				{@const spot = placed!.ends[k]}
				{@const cx = spot.face}
				{@const stacked = placed!.mode === 'stacked'}
				{@const wide = stacked ? Math.max(widthOf(String(e.n), true), widthOf(e.label)) : 0}
				{@const capX = stacked && spot.align === 'end' ? spot.x + wide : spot.x}
				<g>
					<title>{e.name}</title>
					<text class="lt-cap" x={capX} y="11" text-anchor={stacked ? spot.align : 'start'}
						>{#if stacked}{e.label}<tspan class="lt-n" x={capX} dy={CAP_LINE}>{e.n}</tspan
							>{:else}<tspan class="lt-n">{e.n}</tspan>{placed!.mode === 'line'
								? ` ${e.label}`
								: ''}{/if}</text
					>
					<clipPath id="{uid}-{e.label}"
						><circle {cx} cy={faceY + FACE_R} r={FACE_R - 1} /></clipPath
					>
					{#if e.src}
						<image
							href={e.src}
							x={cx - FACE_R}
							y={faceY}
							width={FACE_R * 2}
							height={FACE_R * 2}
							clip-path="url(#{uid}-{e.label})"
						/>
					{:else}
						<circle class="lt-blank" {cx} cy={faceY + FACE_R} r={FACE_R - 1} />
					{/if}
					<circle class="lt-border" {cx} cy={faceY + FACE_R} r={FACE_R - 0.5} />
					<line class="lt-stem" x1={ex} x2={ex} y1={faceY + FACE_R * 2 + 1} y2={top} />
				</g>
			{/each}
			<line class="lt-tick" x1={x(tick)} x2={x(tick)} y1={top - REACH} y2={top + BAR + REACH} />
			<text
				class="lt-cap"
				x={tickX}
				y={top + BAR + REACH + 13}
				text-anchor="middle"
				{@attach (el: SVGTextElement) => {
					void tickLabel;
					tickW = el.getComputedTextLength();
				}}><tspan class="lt-n">{tickLabel}</tspan> {m.tr_ov_expected()}</text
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
	.lt-cap {
		fill: var(--muted);
		font-size: 12px;
	}
	.lt-n {
		fill: var(--text);
		font-weight: var(--fw-bold);
		font-variant-numeric: tabular-nums;
	}
	.lt-stem,
	.lt-border {
		fill: none;
		stroke: var(--muted);
		stroke-width: 1;
	}
	.lt-blank {
		fill: var(--wish-lost);
	}
</style>
