<!-- A pull's avatar inside an SVG chart: the character's circle portrait, and
	 a ring around it, 1px off the face, that says what the pull was (⚓ Nate's
	 idea, wish history plan §6). A likely Radiance's ring is the Intertwined
	 Fate's gradient, one ring like the rest (⚓ Nate 2026-12-14: the tilted
	 second ring went). A highlighted character's ring turns gold. Sizes are in
	 `marks.ts`; colors are app.css roles. -->
<script lang="ts">
	import { RING, RING_COLOR, type RingKind } from './marks';

	let {
		x,
		y,
		r,
		kind,
		src,
		name,
		gradient,
		gold = false
	}: {
		x: number;
		y: number;
		/** The face's radius. */
		r: number;
		/** What the ring says; null draws the face alone. */
		kind: RingKind | null;
		/** The portrait, or null for a plain disc with the name's initial. */
		src: string | null;
		name: string;
		/** The chart's Intertwined Fate gradient (its `<defs>` id). */
		gradient: string;
		/** The highlighted character: the ring turns gold, whatever it said. */
		gold?: boolean;
	} = $props();

	const uid = $props.id();
	const stroke = $derived(kind === 'four' ? RING.four : RING.width);
	const ringR = $derived(r + RING.gap + stroke / 2);
</script>

<g transform="translate({x} {y})">
	<title>{name}</title>
	<clipPath id="{uid}-face"><circle {r} /></clipPath>
	{#if src}
		<image
			href={src}
			x={-r}
			y={-r}
			width={r * 2}
			height={r * 2}
			clip-path="url(#{uid}-face)"
			preserveAspectRatio="xMidYMid slice"
		/>
	{:else}
		<circle {r} class="ra-blank" />
		<text class="ra-initial" text-anchor="middle" dy="0.35em" font-size={r}>{name.slice(0, 1)}</text
		>
	{/if}
	{#if kind && gold}
		<circle r={ringR} fill="none" class="ra-gold" stroke-width={stroke} />
	{:else if kind === 'radiance'}
		<circle r={ringR} fill="none" stroke="url(#{gradient})" stroke-width={stroke} />
	{:else if kind}
		<circle r={ringR} fill="none" stroke={RING_COLOR[kind]} stroke-width={stroke} />
	{/if}
</g>

<style>
	.ra-gold {
		stroke: var(--accent);
	}
	.ra-blank {
		fill: var(--wish-lost);
	}
	.ra-initial {
		fill: var(--text);
		font-weight: var(--fw-semibold);
	}
</style>
