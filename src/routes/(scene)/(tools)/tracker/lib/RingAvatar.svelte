<!-- A pull's avatar inside an SVG chart: the character's circle portrait, and
	 a ring around it, 1px off the face, that says what the pull was (⚓ Nate's
	 idea, wish history plan §6). A likely Radiance's ring is the Intertwined
	 Fate's: the gradient circle, and a slightly oval ring that shows past it on
	 two diagonal sides. Sizes are in `marks.ts`; colors are app.css roles. -->
<script lang="ts">
	import { FATE_BAND, RING, RING_COLOR, type RingKind } from './marks';

	let {
		x,
		y,
		r,
		kind,
		src,
		name,
		gradient,
		well = false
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
		/** Sit in a dark disc, for an avatar drawn over a bar. */
		well?: boolean;
	} = $props();

	const uid = $props.id();
	const stroke = $derived(kind === 'four' ? RING.four : RING.width);
	const ringR = $derived(r + RING.gap + stroke / 2);
	const outer = $derived(ringR * FATE_BAND.reach);
</script>

<g transform="translate({x} {y})">
	<title>{name}</title>
	{#if well}<circle r={ringR + stroke / 2 + 1} class="ra-well" />{/if}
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
	{#if kind === 'radiance'}
		<!-- The oval: an ellipse at a tilt, clipped to outside the ring's inner edge. -->
		<clipPath id="{uid}-out">
			<path
				clip-rule="evenodd"
				d="M{-outer * 2} {-outer * 2}h{outer * 4}v{outer * 4}h{-outer *
					4}z M{ringR} 0a{ringR} {ringR} 0 1 0 {-ringR * 2} 0a{ringR} {ringR} 0 1 0 {ringR * 2} 0z"
			/>
		</clipPath>
		<ellipse
			rx={outer}
			ry={outer * FATE_BAND.squash}
			transform="rotate({FATE_BAND.tilt})"
			fill="none"
			stroke="url(#{gradient})"
			stroke-width={FATE_BAND.width}
			clip-path="url(#{uid}-out)"
		/>
		<circle r={ringR} fill="none" stroke="url(#{gradient})" stroke-width={stroke} />
	{:else if kind}
		<circle r={ringR} fill="none" stroke={RING_COLOR[kind]} stroke-width={stroke} />
	{/if}
</g>

<style>
	.ra-well {
		fill: var(--wish-well);
	}
	.ra-blank {
		fill: var(--wish-lost);
	}
	.ra-initial {
		fill: var(--text);
		font-weight: var(--fw-semibold);
	}
</style>
